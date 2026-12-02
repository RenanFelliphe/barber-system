/**
 * Dados de exemplo para testar o sistema sem cadastrar tudo à mão.
 *
 *   pnpm db:seed
 *
 * ATENÇÃO: apaga TODOS os dados do banco antes de inserir.
 *
 * As datas são relativas ao dia em que o seed roda (fuso America/Sao_Paulo):
 * - dias anteriores: concluídos, faltas, cancelados e, ontem, pendentes de finalização;
 * - hoje: atendimentos que já passaram (alguns pendentes) e os que ainda vão acontecer;
 * - próximos 3 dias: agenda marcada.
 */
import 'dotenv/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import {
  PrismaClient,
  type Cliente,
  type Profissional,
  type Servico,
} from '../src/generated/prisma/client.js';
import type { StatusAgendamento } from '../src/generated/prisma/enums.js';
import { dataLocal, naData, somarMinutos } from '../src/common/fuso.js';

const prisma = new PrismaClient({
  adapter: new PrismaMariaDb(process.env.DATABASE_URL!),
});

const SERVICOS = [
  { nome: 'Corte', preco: 40, duracaoMin: 30 },
  { nome: 'Barba', preco: 25, duracaoMin: 20 },
  { nome: 'Sobrancelha', preco: 15, duracaoMin: 15 },
  { nome: 'Pigmentação', preco: 50, duracaoMin: 45 },
  { nome: 'Hidratação', preco: 35, duracaoMin: 30 },
  // Desativado: aparece no histórico, mas não pode ser agendado nem excluído.
  { nome: 'Relaxamento', preco: 60, duracaoMin: 60, ativo: false },
];

/** Preço que o Corte tinha antes do reajuste: agendamentos antigos guardam o valor antigo (D6). */
const PRECO_ANTIGO_CORTE = 35;

/** Combinações de serviços (índices de SERVICOS), todas com até 60 min. */
const COMBOS = [[0], [0, 1], [1], [0, 2], [3], [4], [0], [1, 2]];

/** Horários de início. O intervalo entre eles (≥ 60 min) garante que não há sobreposição. */
const HORARIOS = [
  '09:00',
  '10:00',
  '11:00',
  '13:00',
  '14:00',
  '15:30',
  '17:00',
];

const NOMES_CLIENTES = [
  'Ana Beatriz Souza',
  'Bruno Lima',
  'Carlos Eduardo Pereira',
  'Daniel Rocha',
  'Eduardo Martins',
  'Felipe Andrade',
  'Gabriel Costa',
  'Henrique Alves',
  'Igor Nascimento',
  'João Pedro Ribeiro',
  'Lucas Ferreira',
  'Marcos Vinícius Dias',
  'Matheus Oliveira',
  'Nicolas Barbosa',
  'Otávio Cardoso',
  'Paulo Henrique Gomes',
  'Rafael Teixeira',
  'Rodrigo Mendes',
  'Thiago Araújo',
  'Vinícius Moreira',
];

const EMPRESAS = [
  {
    nome: 'Barbearia Navalha de Ouro',
    cnpj: '12ABC34500019',
    telefone: '1133334444',
    horaAbertura: '09:00',
    horaFechamento: '19:00',
    profissionais: ['Renan', 'Daniel', 'Hugo', 'Marcelo (saiu)'],
    clientes: 20,
    prefixoTelefone: '119',
  },
  {
    nome: 'Barba & Cia',
    cnpj: '98XYZ76500012',
    telefone: '1144445555',
    horaAbertura: '08:00',
    horaFechamento: '18:00',
    profissionais: ['Alex', 'Bruno', 'Caio', 'Diego (saiu)'],
    clientes: 12,
    prefixoTelefone: '219',
  },
];

const DIAS = [-2, -1, 0, 1, 2, 3];

const somarDias = (data: string, dias: number) =>
  dataLocal(new Date(naData(data, '12:00').getTime() + dias * 86_400_000));

/** Status de um agendamento conforme quando ele acontece. `k` deixa a distribuição variada, mas previsível. */
function statusPara(
  dia: number,
  fim: Date,
  agora: Date,
  k: number,
): StatusAgendamento {
  const jaAcabou = fim < agora;

  if (!jaAcabou) {
    return k % 9 === 0 ? 'CANCELADO' : 'AGENDADO';
  }

  if (k % 11 === 0) return 'CANCELADO';
  if (k % 7 === 0) return 'FALTOU';
  // Pendentes de finalização (D2): ontem e hoje alguns ficaram sem desfecho.
  if (dia === -1 && k % 4 === 1) return 'AGENDADO';
  if (dia === 0 && k % 2 === 0) return 'AGENDADO';
  return 'CONCLUIDO';
}

async function limpar() {
  await prisma.agendamentoServico.deleteMany();
  await prisma.agendamento.deleteMany();
  await prisma.cliente.deleteMany();
  await prisma.profissional.deleteMany();
  await prisma.servico.deleteMany();
  await prisma.empresa.deleteMany();

  // Ids previsíveis (empresa 1, cliente 1...) para o routes.http e a apresentação.
  for (const tabela of [
    'agendamentos',
    'clientes',
    'profissionais',
    'servicos',
    'empresas',
  ]) {
    await prisma.$executeRawUnsafe(
      `ALTER TABLE \`${tabela}\` AUTO_INCREMENT = 1`,
    );
  }
}

async function criarEmpresa(
  dados: (typeof EMPRESAS)[number],
  hoje: string,
  agora: Date,
) {
  const {
    profissionais: nomesProfissionais,
    clientes: totalClientes,
    prefixoTelefone,
    ...empresaData
  } = dados;
  const empresa = await prisma.empresa.create({ data: empresaData });

  const profissionais: Profissional[] = [];
  for (const [i, nome] of nomesProfissionais.entries()) {
    const ultimo = i === nomesProfissionais.length - 1;
    profissionais.push(
      await prisma.profissional.create({
        data: { nome, empresaId: empresa.id, ativo: !ultimo },
      }),
    );
  }

  const servicos: Servico[] = [];
  for (const s of SERVICOS) {
    servicos.push(
      await prisma.servico.create({ data: { ...s, empresaId: empresa.id } }),
    );
  }

  const clientes: Cliente[] = [];
  for (let i = 0; i < totalClientes; i++) {
    clientes.push(
      await prisma.cliente.create({
        data: {
          nome: NOMES_CLIENTES[i],
          telefone: `${prefixoTelefone}${String(87650000 + i * 37).padStart(8, '0')}`,
          empresaId: empresa.id,
        },
      }),
    );
  }

  let k = 0;
  for (const dia of DIAS) {
    const data = somarDias(hoje, dia);

    for (const [p, profissional] of profissionais.entries()) {
      // Quem saiu só tem histórico.
      if (!profissional.ativo && dia >= 0) continue;

      for (const [h, horario] of HORARIOS.entries()) {
        k++;
        // Deixa buracos na agenda para existirem horários livres.
        if ((h + p + dia + 6) % 3 === 0) continue;

        const inicio = naData(data, horario);
        if (inicio < naData(data, empresa.horaAbertura)) continue;

        // Relaxamento (desativado) só aparece no histórico.
        const combo =
          !profissional.ativo && h === 0 ? [5] : COMBOS[k % COMBOS.length];
        const itens = combo.map((i) => servicos[i]);
        const duracao = itens.reduce((soma, s) => soma + s.duracaoMin, 0);
        const fim = somarMinutos(inicio, duracao);
        if (fim > naData(data, empresa.horaFechamento)) continue;

        // Clientes diferentes no mesmo horário para profissionais diferentes.
        const cliente = clientes[(p * 5 + h + (dia + 2) * 3) % clientes.length];

        await prisma.agendamento.create({
          data: {
            inicio,
            fim,
            status: statusPara(dia, fim, agora, k),
            empresaId: empresa.id,
            clienteId: cliente.id,
            profissionalId: profissional.id,
            criadoEm: dia < 0 ? somarMinutos(inicio, -3 * 24 * 60) : undefined,
            servicos: {
              create: itens.map((s) => ({
                servicoId: s.id,
                precoCobrado:
                  dia < 0 && s.nome === 'Corte' ? PRECO_ANTIGO_CORTE : s.preco,
              })),
            },
          },
        });
      }
    }
  }

  return empresa;
}

async function main() {
  const agora = new Date();
  const hoje = dataLocal(agora);

  await limpar();

  for (const dados of EMPRESAS) {
    await criarEmpresa(dados, hoje, agora);
  }

  // Empresa inativa: não aparece na escolha de empresa (GET /empresas?ativas=true).
  await prisma.empresa.create({
    data: { nome: 'Corte Fino (fechada)', cnpj: '55QWE11100018', ativa: false },
  });

  const porStatus = await prisma.agendamento.groupBy({
    by: ['status'],
    _count: true,
  });
  const pendentes = await prisma.agendamento.count({
    where: { status: 'AGENDADO', fim: { lt: agora } },
  });

  console.log(`Seed concluído para ${hoje}.`);
  console.log(
    `Empresas: ${await prisma.empresa.count()} | Clientes: ${await prisma.cliente.count()} | Profissionais: ${await prisma.profissional.count()} | Serviços: ${await prisma.servico.count()}`,
  );
  console.log(
    'Agendamentos:',
    Object.fromEntries(porStatus.map((s) => [s.status, s._count])),
  );
  console.log(`Pendentes de finalização: ${pendentes}`);
}

main()
  .catch((erro) => {
    console.error(erro);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
