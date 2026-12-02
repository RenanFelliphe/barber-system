import { somarPrecos } from '../common/dinheiro.js';
import { Prisma } from '../generated/prisma/client.js';

/** Dados que acompanham um agendamento em todas as respostas da API. */
export const DETALHES = {
  cliente: { select: { id: true, nome: true, telefone: true } },
  profissional: { select: { id: true, nome: true } },
  servicos: {
    include: {
      servico: { select: { id: true, nome: true, duracaoMin: true } },
    },
  },
} satisfies Prisma.AgendamentoInclude;

export type AgendamentoDetalhado = Prisma.AgendamentoGetPayload<{
  include: typeof DETALHES;
}>;

/** Acrescenta o total cobrado (soma dos precoCobrado, em 2 casas). */
export const comTotal = (agendamento: AgendamentoDetalhado) => ({
  ...agendamento,
  total: somarPrecos(agendamento.servicos),
});
