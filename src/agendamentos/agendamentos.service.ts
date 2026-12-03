import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateAgendamentoDto } from './dto/create-agendamento.dto.js';
import { RemarcarAgendamentoDto } from './dto/remarcar-agendamento.dto.js';
import { UpdateStatusDto } from './dto/update-status.dto.js';
import { ListarAgendamentosDto } from './dto/listar-agendamentos.dto.js';
import { HorariosLivresQueryDto } from './dto/horarios-livres-query.dto.js';
import { AgendaQueryDto } from './dto/agenda-query.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { EmpresasService } from '../empresas/empresas.service.js';
import { comTotal, DETALHES } from './agendamento-detalhes.js';
import { arredondar } from '../common/dinheiro.js';
import {
  dataHora,
  dataLocal,
  hora,
  intervaloDoDia,
  naData,
  somarMinutos,
} from '../common/fuso.js';
import {
  Empresa,
  Prisma,
  Profissional,
  Servico,
} from '../generated/prisma/client.js';

/** Intervalo entre os horários oferecidos ao atendente (D11). */
const INTERVALO_SLOT_MIN = 15;

const ROTULO_STATUS = {
  AGENDADO: 'agendado',
  CONCLUIDO: 'concluído',
  CANCELADO: 'cancelado',
  FALTOU: 'falta',
} as const;

type Conflitos = {
  empresaId: number;
  profissional: Profissional;
  clienteId: number | null;
  inicio: Date;
  fim: Date;
  ignorarId?: number;
};

const duracaoTotal = (servicos: Servico[]) =>
  servicos.reduce((soma, s) => soma + s.duracaoMin, 0);

@Injectable()
export class AgendamentosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly empresas: EmpresasService,
  ) {}

  async create(empresaId: number, dto: CreateAgendamentoDto) {
    const agendamento = await this.prisma.$transaction(async (tx) => {
      const empresa = await this.bloquearAgenda(tx, empresaId);
      const inicio = new Date(dto.inicio);
      this.validaFuturo(inicio);

      await this.validaCliente(empresaId, dto.clienteId, tx);
      const profissional = await this.validaProfissional(
        empresaId,
        dto.profissionalId,
        tx,
      );
      const servicos = await this.carregaServicos(
        empresaId,
        dto.servicoIds,
        [],
        tx,
      );
      const fim = somarMinutos(inicio, duracaoTotal(servicos));
      this.validaFuncionamento(empresa, inicio, fim);

      await this.validaConflitos(tx, {
        empresaId,
        profissional,
        clienteId: dto.clienteId,
        inicio,
        fim,
      });

      return tx.agendamento.create({
        data: {
          inicio,
          fim,
          empresaId,
          clienteId: dto.clienteId,
          profissionalId: profissional.id,
          servicos: {
            // O preço fica congelado no agendamento (D6).
            create: servicos.map((s) => ({
              servicoId: s.id,
              precoCobrado: s.preco,
            })),
          },
        },
        include: DETALHES,
      });
    });

    return comTotal(agendamento);
  }

  async findAll(empresaId: number, filtros: ListarAgendamentosDto) {
    await this.empresas.validarEmpresaAtiva(empresaId);

    const where: Prisma.AgendamentoWhereInput = {
      empresaId,
      profissionalId: filtros.profissionalId,
      clienteId: filtros.clienteId,
    };

    const periodo: Prisma.DateTimeFilter = {};
    if (filtros.data) {
      const dia = intervaloDoDia(filtros.data);
      periodo.gte = dia.inicio;
      periodo.lt = dia.fim;
    }
    if (filtros.de) periodo.gte = intervaloDoDia(filtros.de).inicio;
    if (filtros.ate) periodo.lt = intervaloDoDia(filtros.ate).fim;
    if (Object.keys(periodo).length) where.inicio = periodo;

    if (filtros.pendentes) {
      // Pendente de finalização (D2): devia ter acabado e ninguém registrou o desfecho.
      where.status = 'AGENDADO';
      where.fim = { lt: new Date() };
    } else if (filtros.status?.length) {
      where.status = { in: filtros.status };
    }

    const agendamentos = await this.prisma.agendamento.findMany({
      where,
      include: DETALHES,
      orderBy: { inicio: 'asc' },
    });

    return agendamentos.map(comTotal);
  }

  async findOne(empresaId: number, id: number) {
    await this.empresas.validarEmpresaAtiva(empresaId);
    return comTotal(await this.buscaAgendamento(empresaId, id));
  }

  /**
   * Finaliza um agendamento (D4):
   * - só sai de AGENDADO, e o status final não volta atrás;
   * - CONCLUIDO e FALTOU só depois do início;
   * - CANCELADO só antes do início.
   */
  async atualizarStatus(empresaId: number, id: number, dto: UpdateStatusDto) {
    const atualizado = await this.prisma.$transaction(async (tx) => {
      await this.bloquearAgenda(tx, empresaId);
      const agendamento = await this.buscaAgendamento(empresaId, id, tx);
      this.validaAindaAgendado(agendamento);

      const jaComecou = new Date() >= agendamento.inicio;

      if (dto.status === 'CANCELADO' && jaComecou) {
        throw new BadRequestException(
          `O atendimento já começou (${dataHora(agendamento.inicio)}) e não pode ser cancelado. Registre como concluído ou falta`,
        );
      }

      if (dto.status !== 'CANCELADO' && !jaComecou) {
        throw new BadRequestException(
          `Só é possível registrar ${ROTULO_STATUS[dto.status]} depois do início do atendimento (${dataHora(agendamento.inicio)}). Para desmarcar, cancele o agendamento`,
        );
      }

      return tx.agendamento.update({
        where: { id, empresaId },
        data: { status: dto.status },
        include: DETALHES,
      });
    });

    return comTotal(atualizado);
  }

  /**
   * Remarca horário, profissional e/ou serviços de um agendamento AGENDADO.
   * Serviços que já estavam mantêm o precoCobrado original; os novos entram
   * com o preço atual.
   */
  async remarcar(empresaId: number, id: number, dto: RemarcarAgendamentoDto) {
    if (
      dto.inicio === undefined &&
      dto.profissionalId === undefined &&
      dto.servicoIds === undefined
    ) {
      throw new BadRequestException(
        'Informe o novo horário (inicio), profissional (profissionalId) ou serviços (servicoIds)',
      );
    }

    const agendamento = await this.prisma.$transaction(async (tx) => {
      const empresa = await this.bloquearAgenda(tx, empresaId);
      const atual = await this.buscaAgendamento(empresaId, id, tx);
      this.validaRemarcacao(atual);

      const inicio = dto.inicio ? new Date(dto.inicio) : atual.inicio;
      this.validaFuturo(inicio);

      const profissional = await this.validaProfissional(
        empresaId,
        dto.profissionalId ?? atual.profissionalId!,
        tx,
      );

      const precosAtuais = new Map(
        atual.servicos.map((s) => [s.servicoId, s.precoCobrado]),
      );
      const servicoIds = dto.servicoIds ?? [...precosAtuais.keys()];
      const { servicos, duracaoMin } = await this.servicosDaReserva(
        empresaId,
        servicoIds,
        atual,
        tx,
      );
      const fim = somarMinutos(inicio, duracaoMin);
      this.validaFuncionamento(empresa, inicio, fim);

      await this.validaConflitos(tx, {
        empresaId,
        profissional,
        clienteId: atual.clienteId,
        inicio,
        fim,
        ignorarId: id,
      });

      await tx.agendamentoServico.deleteMany({
        where: { agendamentoId: id, servicoId: { notIn: servicoIds } },
      });

      return tx.agendamento.update({
        where: { id, empresaId, status: 'AGENDADO' },
        data: {
          inicio,
          fim,
          profissionalId: profissional.id,
          servicos: {
            create: servicos
              .filter((s) => !precosAtuais.has(s.id))
              .map((s) => ({ servicoId: s.id, precoCobrado: s.preco })),
          },
        },
        include: DETALHES,
      });
    });

    return comTotal(agendamento);
  }

  /**
   * Horários em que dá para encaixar os serviços escolhidos no dia, a cada
   * 15 minutos, dentro do funcionamento e sem conflito, com quem está livre.
   */
  async horariosLivres(empresaId: number, query: HorariosLivresQueryDto) {
    const empresa = await this.empresas.validarEmpresaAtiva(empresaId);
    const { ignorarId } = query;
    const atual = ignorarId
      ? await this.buscaAgendamento(empresaId, ignorarId)
      : undefined;
    if (atual) this.validaRemarcacao(atual);

    const { duracaoMin } = await this.servicosDaReserva(
      empresaId,
      query.servicoIds,
      atual,
    );

    const profissionais = query.profissionalId
      ? [await this.validaProfissional(empresaId, query.profissionalId)]
      : await this.prisma.profissional.findMany({
          where: { empresaId, ativo: true },
          orderBy: { nome: 'asc' },
        });

    const abertura = naData(query.data, empresa.horaAbertura);
    const fechamento = naData(query.data, empresa.horaFechamento);

    const clienteId = atual ? atual.clienteId : query.clienteId;
    const ocupados = await this.prisma.agendamento.findMany({
      where: {
        empresaId,
        status: 'AGENDADO',
        inicio: { lt: fechamento },
        fim: { gt: abertura },
        id: ignorarId ? { not: ignorarId } : undefined,
        OR: [
          { profissionalId: { in: profissionais.map((p) => p.id) } },
          ...(clienteId ? [{ clienteId }] : []),
        ],
      },
      select: {
        profissionalId: true,
        clienteId: true,
        inicio: true,
        fim: true,
      },
    });

    const agora = new Date();
    const slots: {
      inicio: Date;
      fim: Date;
      profissionais: { id: number; nome: string }[];
    }[] = [];

    for (
      let inicio = abertura;
      somarMinutos(inicio, duracaoMin) <= fechamento;
      inicio = somarMinutos(inicio, INTERVALO_SLOT_MIN)
    ) {
      if (inicio <= agora) continue;
      const fim = somarMinutos(inicio, duracaoMin);
      const sobrepoe = (o: { inicio: Date; fim: Date }) =>
        o.inicio < fim && o.fim > inicio;

      // O cliente não pode estar em dois atendimentos ao mesmo tempo.
      if (
        clienteId &&
        ocupados.some((o) => o.clienteId === clienteId && sobrepoe(o))
      ) {
        continue;
      }

      const livres = profissionais
        .filter(
          (p) =>
            !ocupados.some((o) => o.profissionalId === p.id && sobrepoe(o)),
        )
        .map(({ id, nome }) => ({ id, nome }));

      if (livres.length) slots.push({ inicio, fim, profissionais: livres });
    }

    return { data: query.data, duracaoMin, slots };
  }

  /** Agenda do dia de um profissional (inclusive inativos, para consulta). */
  async agenda(empresaId: number, query: AgendaQueryDto) {
    await this.empresas.validarEmpresaAtiva(empresaId);

    const profissional = await this.prisma.profissional.findFirst({
      where: { id: query.profissionalId, empresaId },
    });
    if (!profissional) {
      throw new NotFoundException('Profissional não encontrado nesta empresa');
    }

    const dia = intervaloDoDia(query.data);
    const agendamentos = await this.prisma.agendamento.findMany({
      where: {
        empresaId,
        profissionalId: profissional.id,
        inicio: { gte: dia.inicio, lt: dia.fim },
      },
      include: DETALHES,
      orderBy: { inicio: 'asc' },
    });

    return {
      data: query.data,
      profissional: { id: profissional.id, nome: profissional.nome },
      agendamentos: agendamentos.map(comTotal),
    };
  }

  /** Números do dashboard (D3). */
  async resumo(empresaId: number) {
    await this.empresas.validarEmpresaAtiva(empresaId);

    const agora = new Date();
    const hoje = intervaloDoDia(dataLocal(agora));
    const doDia: Prisma.AgendamentoWhereInput = {
      empresaId,
      inicio: { gte: hoje.inicio, lt: hoje.fim },
    };

    const [
      pendentesFinalizacao,
      hojeTotal,
      hojeRestantes,
      concluidosHoje,
      faturamento,
    ] = await Promise.all([
      this.prisma.agendamento.count({
        where: { empresaId, status: 'AGENDADO', fim: { lt: agora } },
      }),
      this.prisma.agendamento.count({
        where: { ...doDia, status: { not: 'CANCELADO' } },
      }),
      this.prisma.agendamento.count({
        where: {
          empresaId,
          status: 'AGENDADO',
          inicio: { gte: agora, lt: hoje.fim },
        },
      }),
      this.prisma.agendamento.count({
        where: { ...doDia, status: 'CONCLUIDO' },
      }),
      this.prisma.agendamentoServico.aggregate({
        _sum: { precoCobrado: true },
        where: {
          agendamento: { ...doDia, status: { in: ['AGENDADO', 'CONCLUIDO'] } },
        },
      }),
    ]);

    return {
      data: dataLocal(agora),
      pendentesFinalizacao,
      hojeTotal,
      hojeRestantes,
      concluidosHoje,
      faturamentoPrevistoHoje: arredondar(faturamento._sum.precoCobrado ?? 0),
    };
  }

  // ---------------------------------------------------------------------------
  // Validações reaproveitadas por criação, remarcação e horários livres
  // ---------------------------------------------------------------------------

  private async bloquearAgenda(
    tx: Prisma.TransactionClient,
    empresaId: number,
  ) {
    // Serializa as gravações da mesma agenda antes de consultar os conflitos.
    await tx.$queryRaw`SELECT id FROM empresas WHERE id = ${empresaId} FOR UPDATE`;
    return this.empresas.validarEmpresaAtiva(empresaId, tx);
  }

  private async buscaAgendamento(
    empresaId: number,
    id: number,
    db: Prisma.TransactionClient = this.prisma,
  ) {
    const agendamento = await db.agendamento.findFirst({
      where: { id, empresaId },
      include: DETALHES,
    });

    if (!agendamento) {
      throw new NotFoundException('Agendamento não encontrado');
    }

    return agendamento;
  }

  private validaAindaAgendado(agendamento: { status: string }) {
    if (agendamento.status !== 'AGENDADO') {
      const rotulo =
        ROTULO_STATUS[agendamento.status as keyof typeof ROTULO_STATUS];
      throw new ConflictException(
        `Agendamento já finalizado como ${rotulo}. Um status final não pode ser alterado`,
      );
    }
  }

  private validaRemarcacao(agendamento: { status: string; inicio: Date }) {
    this.validaAindaAgendado(agendamento);
    if (agendamento.inicio <= new Date()) {
      throw new BadRequestException(
        'O atendimento já começou e não pode ser remarcado',
      );
    }
  }

  private validaFuturo(inicio: Date) {
    if (inicio <= new Date()) {
      throw new BadRequestException(
        'Não é possível agendar num horário que já passou',
      );
    }
  }

  private validaFuncionamento(empresa: Empresa, inicio: Date, fim: Date) {
    const dia = dataLocal(inicio);
    const abertura = naData(dia, empresa.horaAbertura);
    const fechamento = naData(dia, empresa.horaFechamento);

    if (inicio < abertura || fim > fechamento) {
      throw new BadRequestException(
        `Fora do horário de funcionamento (${empresa.horaAbertura} às ${empresa.horaFechamento}). ` +
          `O atendimento iria das ${hora(inicio)} às ${hora(fim)}`,
      );
    }
  }

  private async validaCliente(
    empresaId: number,
    id: number,
    db: Prisma.TransactionClient = this.prisma,
  ) {
    const cliente = await db.cliente.findFirst({
      where: { id, empresaId },
    });

    if (!cliente) {
      throw new NotFoundException('Cliente não encontrado nesta empresa');
    }

    return cliente;
  }

  private async validaProfissional(
    empresaId: number,
    id: number,
    db: Prisma.TransactionClient = this.prisma,
  ) {
    const profissional = await db.profissional.findFirst({
      where: { id, empresaId },
    });

    if (!profissional) {
      throw new NotFoundException('Profissional não encontrado nesta empresa');
    }

    if (!profissional.ativo) {
      throw new BadRequestException(
        `${profissional.nome} está inativo e não recebe agendamentos`,
      );
    }

    return profissional;
  }

  private async servicosDaReserva(
    empresaId: number,
    ids: number[],
    atual?: { inicio: Date; fim: Date; servicos: { servicoId: number }[] },
    db: Prisma.TransactionClient = this.prisma,
  ) {
    const anteriores = new Set(atual?.servicos.map((s) => s.servicoId));
    const servicos = await this.carregaServicos(
      empresaId,
      ids,
      [...anteriores],
      db,
    );
    const mesmosServicos =
      atual &&
      ids.length === anteriores.size &&
      ids.every((id) => anteriores.has(id));
    const duracaoMin = mesmosServicos
      ? (+atual.fim - +atual.inicio) / 60_000
      : duracaoTotal(servicos);
    return { servicos, duracaoMin };
  }

  /** `inativosPermitidos`: serviços que já estavam no agendamento sendo remarcado. */
  private async carregaServicos(
    empresaId: number,
    ids: number[],
    inativosPermitidos: number[] = [],
    db: Prisma.TransactionClient = this.prisma,
  ) {
    const servicos = await db.servico.findMany({
      where: { empresaId, id: { in: ids } },
    });

    if (servicos.length !== ids.length) {
      throw new NotFoundException('Serviço não encontrado nesta empresa');
    }

    const inativo = servicos.find(
      (s) => !s.ativo && !inativosPermitidos.includes(s.id),
    );
    if (inativo) {
      throw new BadRequestException(
        `O serviço ${inativo.nome} está desativado e não pode ser agendado`,
      );
    }

    return servicos;
  }

  private async validaConflitos(
    tx: Prisma.TransactionClient,
    { empresaId, profissional, clienteId, inicio, fim, ignorarId }: Conflitos,
  ) {
    const sobrepostos: Prisma.AgendamentoWhereInput = {
      empresaId,
      status: 'AGENDADO',
      inicio: { lt: fim },
      fim: { gt: inicio },
      id: ignorarId ? { not: ignorarId } : undefined,
    };

    const doProfissional = await tx.agendamento.findFirst({
      where: { ...sobrepostos, profissionalId: profissional.id },
    });

    if (doProfissional) {
      throw new ConflictException(
        `${profissional.nome} já tem atendimento das ${hora(doProfissional.inicio)} às ${hora(doProfissional.fim)}`,
      );
    }

    if (!clienteId) return;

    const doCliente = await tx.agendamento.findFirst({
      where: { ...sobrepostos, clienteId },
      include: { profissional: { select: { nome: true } } },
    });

    if (doCliente) {
      throw new ConflictException(
        `Este cliente já tem atendimento das ${hora(doCliente.inicio)} às ${hora(doCliente.fim)}` +
          (doCliente.profissional ? ` com ${doCliente.profissional.nome}` : ''),
      );
    }
  }
}
