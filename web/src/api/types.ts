/** Tipos das respostas da API (datas chegam como texto ISO). */

export type Empresa = {
  id: number;
  nome: string;
  cnpj: string;
  telefone: string | null;
  ativa: boolean;
  horaAbertura: string;
  horaFechamento: string;
  criadoEm: string;
};

export type Cliente = {
  id: number;
  nome: string;
  telefone: string;
  criadoEm: string;
  empresaId: number;
};

export type Profissional = {
  id: number;
  nome: string;
  ativo: boolean;
  empresaId: number;
};

export type Servico = {
  id: number;
  nome: string;
  preco: number;
  duracaoMin: number;
  ativo: boolean;
  empresaId: number;
};

export const STATUS = ['AGENDADO', 'CONCLUIDO', 'CANCELADO', 'FALTOU'] as const;
export type Status = (typeof STATUS)[number];
export type StatusFinal = Exclude<Status, 'AGENDADO'>;

export type Agendamento = {
  id: number;
  inicio: string;
  fim: string;
  status: Status;
  criadoEm: string;
  empresaId: number;
  clienteId: number | null;
  profissionalId: number | null;
  cliente: { id: number; nome: string; telefone: string } | null;
  profissional: { id: number; nome: string } | null;
  servicos: {
    servicoId: number;
    precoCobrado: number;
    servico: { id: number; nome: string; duracaoMin: number } | null;
  }[];
  total: number;
};

export type Slot = {
  inicio: string;
  fim: string;
  profissionais: { id: number; nome: string }[];
};

export type HorariosLivres = {
  data: string;
  duracaoMin: number;
  slots: Slot[];
};

export type Resumo = {
  data: string;
  pendentesFinalizacao: number;
  hojeTotal: number;
  hojeRestantes: number;
  concluidosHoje: number;
  faturamentoPrevistoHoje: number;
};
