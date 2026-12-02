import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateClienteDto } from './dto/create-cliente.dto.js';
import { UpdateClienteDto } from './dto/update-cliente.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { EmpresasService } from '../empresas/empresas.service.js';
import { comTotal, DETALHES } from '../agendamentos/agendamento-detalhes.js';

const LIMITE_BUSCA = 20;
const LIMITE_HISTORICO = 20;

@Injectable()
export class ClientesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly empresas: EmpresasService,
  ) {}

  async create(empresaId: number, dto: CreateClienteDto) {
    await this.empresas.validarEmpresaAtiva(empresaId);
    await this.validaTelefoneDisponivel(empresaId, dto.telefone);

    return this.prisma.cliente.create({
      data: { ...dto, empresaId },
    });
  }

  /**
   * Sem `busca`, lista todos em ordem alfabética.
   * Com `busca`, procura por parte do nome ou do telefone (só os dígitos contam)
   * e devolve os 20 primeiros: é o que o atendente usa com o cliente na linha.
   */
  async findAll(empresaId: number, busca?: string) {
    await this.empresas.validarEmpresaAtiva(empresaId);

    const termo = busca?.trim();
    const digitos = termo?.replace(/\D/g, '');

    return this.prisma.cliente.findMany({
      where: {
        empresaId,
        ...(termo && {
          OR: [
            { nome: { contains: termo } },
            ...(digitos ? [{ telefone: { contains: digitos } }] : []),
          ],
        }),
      },
      orderBy: { nome: 'asc' },
      take: termo ? LIMITE_BUSCA : undefined,
    });
  }

  async findOne(data: { id: number; empresaId: number }) {
    const { id, empresaId } = data;

    await this.empresas.validarEmpresaAtiva(empresaId);

    return this.validaCliente(empresaId, id);
  }

  async historico(data: { id: number; empresaId: number }) {
    const { id, empresaId } = data;
    await this.findOne({ id, empresaId });

    const agendamentos = await this.prisma.agendamento.findMany({
      where: { empresaId, clienteId: id },
      include: DETALHES,
      orderBy: { inicio: 'desc' },
      take: LIMITE_HISTORICO,
    });

    return agendamentos.map(comTotal);
  }

  async update(data: {
    id: number;
    clienteData: UpdateClienteDto;
    empresaId: number;
  }) {
    const { clienteData, empresaId, id } = data;
    await this.empresas.validarEmpresaAtiva(empresaId);

    await this.validaCliente(empresaId, id);

    if (clienteData.telefone) {
      await this.validaTelefoneDisponivel(empresaId, clienteData.telefone, id);
    }

    return this.prisma.cliente.update({
      data: clienteData,
      where: { id, empresaId },
    });
  }

  async remove(data: { id: number; empresaId: number }) {
    const { id, empresaId } = data;

    await this.empresas.validarEmpresaAtiva(empresaId);
    await this.validaCliente(empresaId, id);

    const totalAgendamentos = await this.prisma.agendamento.count({
      where: { empresaId, clienteId: id },
    });

    if (totalAgendamentos > 0) {
      throw new ConflictException(
        'Cliente possui histórico de agendamentos e não pode ser excluído',
      );
    }

    return this.prisma.cliente.delete({
      where: { empresaId, id },
    });
  }

  private async validaCliente(empresaId: number, id: number) {
    const cliente = await this.prisma.cliente.findFirst({
      where: { id, empresaId },
    });

    if (!cliente) {
      throw new NotFoundException('Cliente não encontrado');
    }

    return cliente;
  }

  private async validaTelefoneDisponivel(
    empresaId: number,
    telefone: string,
    ignorarId?: number,
  ) {
    const existe = await this.prisma.cliente.findUnique({
      where: { empresaId_telefone: { empresaId, telefone } },
    });

    if (existe && existe.id !== ignorarId) {
      throw new ConflictException(
        `Telefone já cadastrado nesta empresa para ${existe.nome}`,
      );
    }
  }
}
