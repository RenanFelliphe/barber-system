/**
 * Testes e2e das regras críticas da API.
 *
 * Rodam contra o banco do DATABASE_URL (.env). Cada execução cria duas
 * empresas próprias, com CNPJ aleatório, e apaga tudo o que criou no final:
 * os dados do seed não são tocados.
 */
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configurarApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { dataLocal, naData, somarMinutos } from '../src/common/fuso.js';

let app: INestApplication;
let prisma: PrismaService;

const empresas: number[] = [];
let empresaA: number;
let empresaB: number;

// Amanhã, no fuso da barbearia: sempre no futuro e dentro do funcionamento.
const amanha = dataLocal(new Date(Date.now() + 24 * 60 * 60 * 1000));
const as = (hhmm: string) => naData(amanha, hhmm).toISOString();

const api = (empresaId?: number) => {
  const http = request(app.getHttpServer());
  const comEmpresa = <T extends request.Test>(req: T) =>
    empresaId ? req.set('x-empresa-id', String(empresaId)) : req;
  return {
    get: (url: string) => comEmpresa(http.get(url)),
    post: (url: string, body?: object) => comEmpresa(http.post(url)).send(body),
    patch: (url: string, body?: object) =>
      comEmpresa(http.patch(url)).send(body),
    delete: (url: string) => comEmpresa(http.delete(url)),
  };
};

const cnpjAleatorio = () =>
  `T${Math.random().toString(36).slice(2, 13).toUpperCase().padEnd(11, '0')}01`;

async function criarEmpresa(nome: string) {
  const res = await api()
    .post('/empresas', { nome, cnpj: cnpjAleatorio() })
    .expect(201);
  empresas.push(res.body.id);
  return res.body.id as number;
}

/** Monta o básico de uma empresa: cliente, profissional e dois serviços. */
async function cenario(empresaId: number, telefone: string) {
  const e = api(empresaId);
  const cliente = (
    await e.post('/clientes', { nome: 'Cliente Teste', telefone }).expect(201)
  ).body;
  const profissional = (
    await e.post('/profissionais', { nome: 'Barbeiro Teste' }).expect(201)
  ).body;
  const corte = (
    await e
      .post('/servicos', { nome: 'Corte', preco: 40, duracaoMin: 30 })
      .expect(201)
  ).body;
  const barba = (
    await e
      .post('/servicos', { nome: 'Barba', preco: 25, duracaoMin: 20 })
      .expect(201)
  ).body;
  return { cliente, profissional, corte, barba };
}

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  app = configurarApp(moduleRef.createNestApplication());
  await app.init();
  prisma = app.get(PrismaService);

  empresaA = await criarEmpresa('Empresa A (teste e2e)');
  empresaB = await criarEmpresa('Empresa B (teste e2e)');
});

afterAll(async () => {
  if (prisma && empresas.length) {
    const empresaId = { in: empresas };
    await prisma.agendamentoServico.deleteMany({
      where: { agendamento: { empresaId } },
    });
    await prisma.agendamento.deleteMany({ where: { empresaId } });
    await prisma.cliente.deleteMany({ where: { empresaId } });
    await prisma.profissional.deleteMany({ where: { empresaId } });
    await prisma.servico.deleteMany({ where: { empresaId } });
    await prisma.empresa.deleteMany({ where: { id: empresaId } });
  }
  await app?.close();
});

describe('Header x-empresa-id', () => {
  it('é obrigatório nas rotas de uma empresa', async () => {
    const res = await api().get('/clientes').expect(400);
    expect(res.body.message).toBe('Header x-empresa-id é obrigatório');
  });

  it('recusa empresa inativa', async () => {
    const inativa = await criarEmpresa('Empresa inativa (teste e2e)');
    await api().patch(`/empresas/${inativa}`, { ativa: false }).expect(200);

    const res = await api(inativa).get('/clientes').expect(400);
    expect(res.body.message).toMatch(/Empresa inativa/);

    const ativas = await api().get('/empresas?ativas=true').expect(200);
    expect(ativas.body.map((e: { id: number }) => e.id)).not.toContain(inativa);
  });
});

describe('Isolamento entre empresas', () => {
  it('uma empresa não enxerga nem altera dados de outra', async () => {
    const a = await cenario(empresaA, '11900000001');
    const agendamento = (
      await api(empresaA)
        .post('/agendamentos', {
          clienteId: a.cliente.id,
          profissionalId: a.profissional.id,
          servicoIds: [a.corte.id],
          inicio: as('09:00'),
        })
        .expect(201)
    ).body;

    const b = api(empresaB);
    await b.get(`/clientes/${a.cliente.id}`).expect(404);
    await b.get(`/clientes/${a.cliente.id}/agendamentos`).expect(404);
    await b.patch(`/clientes/${a.cliente.id}`, { nome: 'Invasor' }).expect(404);
    await b.delete(`/clientes/${a.cliente.id}`).expect(404);
    await b.get(`/profissionais/${a.profissional.id}`).expect(404);
    await b.get(`/servicos/${a.corte.id}`).expect(404);
    await b.get(`/agendamentos/${agendamento.id}`).expect(404);
    await b
      .patch(`/agendamentos/${agendamento.id}/status`, { status: 'CANCELADO' })
      .expect(404);
    await b
      .patch(`/agendamentos/${agendamento.id}`, { inicio: as('15:00') })
      .expect(404);

    const lista = await b.get('/agendamentos').expect(200);
    expect(lista.body).toEqual([]);
    const clientes = await b.get('/clientes').expect(200);
    expect(clientes.body).toEqual([]);

    // Usar ids da empresa A ao agendar pela empresa B também é recusado.
    await b
      .post('/agendamentos', {
        clienteId: a.cliente.id,
        profissionalId: a.profissional.id,
        servicoIds: [a.corte.id],
        inicio: as('10:00'),
      })
      .expect(404);

    // Nada mudou na empresa A.
    const original = await api(empresaA)
      .get(`/agendamentos/${agendamento.id}`)
      .expect(200);
    expect(original.body.status).toBe('AGENDADO');
  });
});

describe('Clientes: telefone duplicado e busca', () => {
  it('não permite o mesmo telefone duas vezes na empresa', async () => {
    const e = api(empresaA);
    await e
      .post('/clientes', { nome: 'Pedro', telefone: '(11) 91234-0001' })
      .expect(201);
    const maria = (
      await e
        .post('/clientes', { nome: 'Maria', telefone: '11912340002' })
        .expect(201)
    ).body;

    const criar = await e
      .post('/clientes', { nome: 'Outro', telefone: '11912340001' })
      .expect(409);
    expect(criar.body.message).toMatch(/Telefone já cadastrado/);

    await e
      .patch(`/clientes/${maria.id}`, { telefone: '11912340001' })
      .expect(409);
    // Manter o próprio telefone não é conflito.
    await e
      .patch(`/clientes/${maria.id}`, { telefone: '11912340002' })
      .expect(200);

    // Outra empresa pode ter o mesmo telefone.
    await api(empresaB)
      .post('/clientes', { nome: 'Pedro', telefone: '11912340001' })
      .expect(201);
  });

  it('encontra cliente por parte do nome ou do telefone', async () => {
    const e = api(empresaA);
    const porNome = await e.get('/clientes?busca=edr').expect(200);
    expect(porNome.body.map((c: { nome: string }) => c.nome)).toContain(
      'Pedro',
    );

    const porTelefone = await e.get('/clientes?busca=340002').expect(200);
    expect(porTelefone.body).toHaveLength(1);
    expect(porTelefone.body[0].nome).toBe('Maria');
  });

  it('devolve mensagens de validação legíveis', async () => {
    const res = await api(empresaA)
      .post('/clientes', { nome: '', telefone: '123' })
      .expect(400);
    expect(typeof res.body.message).toBe('string');
    expect(res.body.message).toMatch(/nome é obrigatório/);
    expect(res.body.message).toMatch(/Telefone deve ter DDD/);
  });
});

describe('Agendamento: conflitos e horário', () => {
  let c: Awaited<ReturnType<typeof cenario>>;
  let outroCliente: { id: number };
  let outroProfissional: { id: number };
  let primeiroId: number;

  beforeAll(async () => {
    c = await cenario(empresaB, '21900000001');
    outroCliente = (
      await api(empresaB)
        .post('/clientes', { nome: 'Segundo', telefone: '21900000002' })
        .expect(201)
    ).body;
    outroProfissional = (
      await api(empresaB).post('/profissionais', { nome: 'Outro' }).expect(201)
    ).body;
  });

  it('calcula fim e total a partir dos serviços', async () => {
    const res = await api(empresaB)
      .post('/agendamentos', {
        clienteId: c.cliente.id,
        profissionalId: c.profissional.id,
        servicoIds: [c.corte.id, c.barba.id],
        inicio: as('10:00'),
      })
      .expect(201);

    expect(res.body.fim).toBe(as('10:50'));
    expect(res.body.total).toBe(65);
    primeiroId = res.body.id;
  });

  it('recusa horário ocupado do profissional', async () => {
    const res = await api(empresaB)
      .post('/agendamentos', {
        clienteId: outroCliente.id,
        profissionalId: c.profissional.id,
        servicoIds: [c.barba.id],
        inicio: as('10:30'),
      })
      .expect(409);
    expect(res.body.message).toBe(
      'Barbeiro Teste já tem atendimento das 10:00 às 10:50',
    );
  });

  it('recusa o mesmo cliente em dois lugares ao mesmo tempo', async () => {
    const res = await api(empresaB)
      .post('/agendamentos', {
        clienteId: c.cliente.id,
        profissionalId: outroProfissional.id,
        servicoIds: [c.barba.id],
        inicio: as('10:15'),
      })
      .expect(409);
    expect(res.body.message).toMatch(/Este cliente já tem atendimento/);
  });

  it('aceita um horário que começa exatamente quando o outro termina', async () => {
    await api(empresaB)
      .post('/agendamentos', {
        clienteId: outroCliente.id,
        profissionalId: c.profissional.id,
        servicoIds: [c.barba.id],
        inicio: as('10:50'),
      })
      .expect(201);
  });

  it('horários livres não oferecem o que está ocupado', async () => {
    const res = await api(empresaB)
      .get(
        `/agendamentos/horarios-livres?data=${amanha}&servicoIds=${c.corte.id}&profissionalId=${c.profissional.id}`,
      )
      .expect(200);

    const inicios: string[] = res.body.slots.map(
      (s: { inicio: string }) => s.inicio,
    );
    expect(res.body.duracaoMin).toBe(30);
    expect(inicios).toContain(as('09:00'));
    expect(inicios).not.toContain(as('10:00'));
    expect(inicios).not.toContain(as('10:45'));
    expect(inicios).toContain(as('11:15'));
    // O último horário ainda termina dentro do funcionamento (19:00).
    expect(inicios.at(-1)).toBe(as('18:30'));
  });

  it('horários livres respeitam o cliente e ignoram o próprio agendamento na remarcação', async () => {
    const livres = async (extra: string) => {
      const res = await api(empresaB)
        .get(
          `/agendamentos/horarios-livres?data=${amanha}&servicoIds=${c.barba.id}&profissionalId=${outroProfissional.id}${extra}`,
        )
        .expect(200);
      return res.body.slots.map(
        (s: { inicio: string }) => s.inicio,
      ) as string[];
    };

    // O outro profissional está livre às 10:00...
    expect(await livres('')).toContain(as('10:00'));
    // ...mas o cliente já está em atendimento das 10:00 às 10:50.
    const doCliente = await livres(`&clienteId=${c.cliente.id}`);
    expect(doCliente).not.toContain(as('10:00'));
    expect(doCliente).toContain(as('11:00'));
    // Remarcando esse mesmo agendamento, o horário dele não conta como ocupado.
    expect(
      await livres(`&clienteId=${c.cliente.id}&ignorarId=${primeiroId}`),
    ).toContain(as('10:00'));
  });

  it('recusa horário passado, fora do funcionamento e profissional inativo', async () => {
    const e = api(empresaB);
    const base = {
      clienteId: outroCliente.id,
      profissionalId: c.profissional.id,
      servicoIds: [c.corte.id],
    };

    await e
      .post('/agendamentos', { ...base, inicio: '2020-01-01T10:00:00-03:00' })
      .expect(400);

    const fora = await e
      .post('/agendamentos', { ...base, inicio: as('18:45') })
      .expect(400);
    expect(fora.body.message).toMatch(/Fora do horário de funcionamento/);

    await e
      .patch(`/profissionais/${outroProfissional.id}`, { ativo: false })
      .expect(200);
    const inativo = await e
      .post('/agendamentos', {
        ...base,
        profissionalId: outroProfissional.id,
        inicio: as('16:00'),
      })
      .expect(400);
    expect(inativo.body.message).toMatch(/inativo/);
    await e
      .patch(`/profissionais/${outroProfissional.id}`, { ativo: true })
      .expect(200);
  });

  it('aceita apenas uma reserva quando dois atendentes confirmam o mesmo horário', async () => {
    const e = api(empresaB);
    const dados = {
      profissionalId: outroProfissional.id,
      servicoIds: [c.barba.id],
      inicio: as('16:00'),
    };

    const respostas = await Promise.all(
      [c.cliente.id, outroCliente.id].map((clienteId) =>
        e.post('/agendamentos', { ...dados, clienteId }),
      ),
    );
    expect(respostas.map((res) => res.status).sort()).toEqual([201, 409]);
  });

  it('remarcação mantém o preço combinado dos serviços que já estavam', async () => {
    const e = api(empresaB);
    const agendamento = (
      await e
        .post('/agendamentos', {
          clienteId: outroCliente.id,
          profissionalId: outroProfissional.id,
          servicoIds: [c.corte.id],
          inicio: as('14:00'),
        })
        .expect(201)
    ).body;

    await e.patch(`/servicos/${c.corte.id}`, { preco: 50 }).expect(200);

    const res = await e
      .patch(`/agendamentos/${agendamento.id}`, {
        inicio: as('15:00'),
        servicoIds: [c.corte.id, c.barba.id],
      })
      .expect(200);

    const precos = Object.fromEntries(
      res.body.servicos.map(
        (s: { servicoId: number; precoCobrado: number }) => [
          s.servicoId,
          s.precoCobrado,
        ],
      ),
    );
    expect(precos[c.corte.id]).toBe(40);
    expect(precos[c.barba.id]).toBe(25);
    expect(res.body.total).toBe(65);
    expect(res.body.fim).toBe(as('15:50'));
  });
  it('remarca com o serviço original desativado e preserva a duração reservada', async () => {
    const e = api(empresaB);
    const marcado = (
      await e
        .post('/agendamentos', {
          clienteId: outroCliente.id,
          profissionalId: outroProfissional.id,
          servicoIds: [c.corte.id],
          inicio: as('17:00'),
        })
        .expect(201)
    ).body;

    await e
      .patch(`/servicos/${c.corte.id}`, { ativo: false, duracaoMin: 60 })
      .expect(200);
    const consulta = `/agendamentos/horarios-livres?data=${amanha}&servicoIds=${c.corte.id}&profissionalId=${outroProfissional.id}`;
    await e.get(consulta).expect(400);

    const horarios = (
      await e.get(`${consulta}&ignorarId=${marcado.id}`).expect(200)
    ).body;
    expect(horarios.duracaoMin).toBe(30);
    expect(horarios.slots).toContainEqual(
      expect.objectContaining({
        inicio: as('18:30'),
        fim: as('19:00'),
      }),
    );

    const remarcado = await e
      .patch(`/agendamentos/${marcado.id}`, { inicio: as('18:30') })
      .expect(200);
    expect(remarcado.body.fim).toBe(as('19:00'));
    expect(remarcado.body.total).toBe(marcado.total);
  });
});

describe('Agendamento: transições de status', () => {
  let c: Awaited<ReturnType<typeof cenario>>;

  /** Agendamento que já começou: inserido direto no banco, pois a API não aceita datas passadas. */
  const criarNoPassado = async (minutosAtras: number) => {
    const inicio = somarMinutos(new Date(), -minutosAtras);
    return prisma.agendamento.create({
      data: {
        inicio,
        fim: somarMinutos(inicio, 30),
        empresaId: empresaA,
        clienteId: c.cliente.id,
        profissionalId: c.profissional.id,
        servicos: { create: [{ servicoId: c.corte.id, precoCobrado: 40 }] },
      },
    });
  };

  beforeAll(async () => {
    c = await cenario(empresaA, '11900000099');
  });

  it('antes do início: só cancela, e o status final não volta atrás', async () => {
    const e = api(empresaA);
    const agendamento = (
      await e
        .post('/agendamentos', {
          clienteId: c.cliente.id,
          profissionalId: c.profissional.id,
          servicoIds: [c.corte.id],
          inicio: as('16:00'),
        })
        .expect(201)
    ).body;
    const url = `/agendamentos/${agendamento.id}/status`;

    await e.patch(url, { status: 'CONCLUIDO' }).expect(400);
    await e.patch(url, { status: 'FALTOU' }).expect(400);
    await e.patch(url, { status: 'AGENDADO' }).expect(400);

    const cancelado = await e.patch(url, { status: 'CANCELADO' }).expect(200);
    expect(cancelado.body.status).toBe('CANCELADO');

    await e.patch(url, { status: 'CANCELADO' }).expect(409);
    await e
      .patch(`/agendamentos/${agendamento.id}`, { inicio: as('17:00') })
      .expect(409);

    // O horário cancelado volta a ficar livre.
    await e
      .post('/agendamentos', {
        clienteId: c.cliente.id,
        profissionalId: c.profissional.id,
        servicoIds: [c.corte.id],
        inicio: as('16:00'),
      })
      .expect(201);
  });

  it('pendente de finalização: aparece no dashboard e só termina como concluído ou falta', async () => {
    const e = api(empresaA);
    const pendente = await criarNoPassado(60);
    const emAndamento = await criarNoPassado(10);

    const remarcacao = await e
      .patch(`/agendamentos/${emAndamento.id}`, { inicio: as('17:00') })
      .expect(400);
    expect(remarcacao.body.message).toMatch(/já começou/);

    const pendentes = await e.get('/agendamentos?pendentes=true').expect(200);
    const ids = pendentes.body.map((a: { id: number }) => a.id);
    expect(ids).toContain(pendente.id);
    expect(ids).not.toContain(emAndamento.id);

    const resumo = await e.get('/dashboard/resumo').expect(200);
    expect(resumo.body.pendentesFinalizacao).toBeGreaterThanOrEqual(1);

    const url = `/agendamentos/${pendente.id}/status`;
    const cancelar = await e.patch(url, { status: 'CANCELADO' }).expect(400);
    expect(cancelar.body.message).toMatch(/já começou/);

    await e.patch(url, { status: 'FALTOU' }).expect(200);
    await e.patch(url, { status: 'CONCLUIDO' }).expect(409);

    await e
      .patch(`/agendamentos/${emAndamento.id}/status`, { status: 'CONCLUIDO' })
      .expect(200);

    const depois = await e.get('/agendamentos?pendentes=true').expect(200);
    expect(depois.body.map((a: { id: number }) => a.id)).not.toContain(
      pendente.id,
    );
  });

  it('não existe exclusão de agendamento', async () => {
    const pendente = await criarNoPassado(120);
    await api(empresaA).delete(`/agendamentos/${pendente.id}`).expect(404);
  });
});

describe('Exclusão bloqueada por histórico', () => {
  it('cliente, profissional e serviço com agendamentos não podem ser excluídos', async () => {
    const e = api(empresaB);
    const c = await cenario(empresaB, '21900000077');
    await e
      .post('/agendamentos', {
        clienteId: c.cliente.id,
        profissionalId: c.profissional.id,
        servicoIds: [c.corte.id],
        inicio: as('17:00'),
      })
      .expect(201);

    const cliente = await e.delete(`/clientes/${c.cliente.id}`).expect(409);
    expect(cliente.body.message).toMatch(/histórico/);

    const profissional = await e
      .delete(`/profissionais/${c.profissional.id}`)
      .expect(409);
    expect(profissional.body.message).toMatch(/Desative/);

    const servico = await e.delete(`/servicos/${c.corte.id}`).expect(409);
    expect(servico.body.message).toMatch(/Desative/);

    // Sem histórico, pode excluir.
    await e.delete(`/servicos/${c.barba.id}`).expect(200);
    await e.delete(`/servicos/${c.barba.id}`).expect(404);
  });

  it('serviço desativado some das opções e não pode ser agendado', async () => {
    const e = api(empresaB);
    const c = await cenario(empresaB, '21900000088');
    await e.patch(`/servicos/${c.barba.id}`, { ativo: false }).expect(200);

    const ativos = await e.get('/servicos?ativos=true').expect(200);
    expect(ativos.body.map((s: { id: number }) => s.id)).not.toContain(
      c.barba.id,
    );

    const res = await e
      .post('/agendamentos', {
        clienteId: c.cliente.id,
        profissionalId: c.profissional.id,
        servicoIds: [c.barba.id],
        inicio: as('18:00'),
      })
      .expect(400);
    expect(res.body.message).toMatch(/desativado/);
  });
});
