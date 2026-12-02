import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { api, qs } from './client';
import type {
  Agendamento,
  Cliente,
  Empresa,
  HorariosLivres,
  Profissional,
  Resumo,
  Servico,
  Status,
  StatusFinal,
} from './types';
import { useEmpresaAtual } from '../empresa/EmpresaContext';
import { notificarErro, notificarSucesso } from '../lib/notificar';

/** O dashboard se atualiza sozinho a cada minuto (F3). */
const ATUALIZAR_DASHBOARD_MS = 60_000;

const useEmpresaId = () => useEmpresaAtual().empresa.id;

// ---------------------------------------------------------------------------
// Empresas (sem x-empresa-id)
// ---------------------------------------------------------------------------

export const useEmpresasAtivas = () =>
  useQuery({
    queryKey: ['empresas', 'ativas'],
    queryFn: () => api.get<Empresa[]>('/empresas?ativas=true'),
  });

export function useCriarEmpresa() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Partial<Empresa>) =>
      api.post<Empresa>('/empresas', { body }),
    onSuccess: (empresa) => {
      queryClient.invalidateQueries({ queryKey: ['empresas'] });
      notificarSucesso(`${empresa.nome} cadastrada`);
    },
    onError: notificarErro,
  });
}

// ---------------------------------------------------------------------------
// Consultas da empresa em operação. A empresa entra na chave do cache.
// ---------------------------------------------------------------------------

export function useResumo() {
  const empresaId = useEmpresaId();
  return useQuery({
    queryKey: ['resumo', empresaId],
    queryFn: () => api.get<Resumo>('/dashboard/resumo', { empresaId }),
    refetchInterval: ATUALIZAR_DASHBOARD_MS,
  });
}

export type FiltrosAgendamento = {
  data?: string;
  de?: string;
  ate?: string;
  status?: Status[];
  profissionalId?: number | null;
  clienteId?: number;
  pendentes?: boolean;
};

export function useAgendamentos(
  filtros: FiltrosAgendamento,
  opcoes: { atualizar?: boolean } = {},
) {
  const empresaId = useEmpresaId();
  return useQuery({
    queryKey: ['agendamentos', empresaId, filtros],
    queryFn: () =>
      api.get<Agendamento[]>(`/agendamentos${qs(filtros)}`, { empresaId }),
    placeholderData: keepPreviousData,
    refetchInterval: opcoes.atualizar ? ATUALIZAR_DASHBOARD_MS : undefined,
  });
}

export function useAgendamento(id: number | null) {
  const empresaId = useEmpresaId();
  return useQuery({
    queryKey: ['agendamentos', empresaId, 'detalhe', id],
    queryFn: () => api.get<Agendamento>(`/agendamentos/${id}`, { empresaId }),
    enabled: id !== null,
  });
}

export function useHorariosLivres(params: {
  data: string;
  servicoIds: number[];
  profissionalId?: number | null;
  clienteId?: number | null;
  ignorarId?: number;
}) {
  const empresaId = useEmpresaId();
  return useQuery({
    queryKey: ['horarios', empresaId, params],
    queryFn: () =>
      api.get<HorariosLivres>(`/agendamentos/horarios-livres${qs(params)}`, {
        empresaId,
      }),
    enabled: !!params.data && params.servicoIds.length > 0,
    // Horário livre muda a todo momento: sempre busca de novo.
    staleTime: 0,
  });
}

export function useClientes(busca: string, habilitado = true) {
  const empresaId = useEmpresaId();
  return useQuery({
    queryKey: ['clientes', empresaId, busca],
    queryFn: () =>
      api.get<Cliente[]>(`/clientes${qs({ busca })}`, { empresaId }),
    placeholderData: keepPreviousData,
    enabled: habilitado,
  });
}

export function useCliente(id: number | null) {
  const empresaId = useEmpresaId();
  return useQuery({
    queryKey: ['clientes', empresaId, 'detalhe', id],
    queryFn: () => api.get<Cliente>(`/clientes/${id}`, { empresaId }),
    enabled: id !== null,
  });
}

export function useHistoricoCliente(id: number | null) {
  const empresaId = useEmpresaId();
  return useQuery({
    queryKey: ['agendamentos', empresaId, 'cliente', id],
    queryFn: () =>
      api.get<Agendamento[]>(`/clientes/${id}/agendamentos`, { empresaId }),
    enabled: id !== null,
  });
}

export function useProfissionais(somenteAtivos = false) {
  const empresaId = useEmpresaId();
  return useQuery({
    queryKey: ['profissionais', empresaId, somenteAtivos],
    queryFn: () =>
      api.get<Profissional[]>(
        `/profissionais${qs({ ativos: somenteAtivos || undefined })}`,
        { empresaId },
      ),
  });
}

export function useServicos(somenteAtivos = false) {
  const empresaId = useEmpresaId();
  return useQuery({
    queryKey: ['servicos', empresaId, somenteAtivos],
    queryFn: () =>
      api.get<Servico[]>(
        `/servicos${qs({ ativos: somenteAtivos || undefined })}`,
        { empresaId },
      ),
  });
}

// ---------------------------------------------------------------------------
// Ações. Toda ação invalida o que ela afeta e avisa o resultado (D12).
// ---------------------------------------------------------------------------

type Grupo =
  | 'agendamentos'
  | 'resumo'
  | 'horarios'
  | 'clientes'
  | 'profissionais'
  | 'servicos';

function useAcao<V, R>(
  executar: (vars: V, empresaId: number) => Promise<R>,
  {
    afeta,
    sucesso,
  }: { afeta: Grupo[]; sucesso?: (resultado: R, vars: V) => string },
) {
  const empresaId = useEmpresaId();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (vars: V) => executar(vars, empresaId),
    onSuccess: (resultado, vars) => {
      afeta.forEach((grupo) =>
        queryClient.invalidateQueries({ queryKey: [grupo] }),
      );
      if (sucesso) notificarSucesso(sucesso(resultado, vars));
    },
    onError: notificarErro,
  });
}

const AGENDA: Grupo[] = ['agendamentos', 'resumo', 'horarios'];

export const useCriarAgendamento = () =>
  useAcao(
    (
      body: {
        clienteId: number;
        profissionalId: number;
        inicio: string;
        servicoIds: number[];
      },
      empresaId,
    ) => api.post<Agendamento>('/agendamentos', { body, empresaId }),
    { afeta: [...AGENDA, 'clientes'] },
  );

export const useRemarcarAgendamento = () =>
  useAcao(
    (
      {
        id,
        ...body
      }: {
        id: number;
        inicio?: string;
        profissionalId?: number;
        servicoIds?: number[];
      },
      empresaId,
    ) => api.patch<Agendamento>(`/agendamentos/${id}`, { body, empresaId }),
    { afeta: AGENDA, sucesso: () => 'Agendamento remarcado' },
  );

const MENSAGEM_STATUS: Record<StatusFinal, string> = {
  CONCLUIDO: 'Atendimento concluído',
  FALTOU: 'Falta registrada',
  CANCELADO: 'Agendamento cancelado',
};

export const useFinalizarAgendamento = () =>
  useAcao(
    ({ id, status }: { id: number; status: StatusFinal }, empresaId) =>
      api.patch<Agendamento>(`/agendamentos/${id}/status`, {
        body: { status },
        empresaId,
      }),
    {
      afeta: AGENDA,
      sucesso: (a) =>
        `${MENSAGEM_STATUS[a.status as StatusFinal]}: ${a.cliente?.nome ?? 'cliente'}`,
    },
  );

type DadosCliente = { nome: string; telefone: string };

export const useSalvarCliente = () =>
  useAcao(
    ({ id, ...body }: DadosCliente & { id?: number }, empresaId) =>
      id
        ? api.patch<Cliente>(`/clientes/${id}`, { body, empresaId })
        : api.post<Cliente>('/clientes', { body, empresaId }),
    {
      afeta: ['clientes', 'agendamentos'],
      sucesso: (c, vars) =>
        vars.id ? `${c.nome} atualizado` : `${c.nome} cadastrado`,
    },
  );

export const useExcluirCliente = () =>
  useAcao(
    (cliente: Cliente, empresaId) =>
      api.delete<Cliente>(`/clientes/${cliente.id}`, { empresaId }),
    { afeta: ['clientes'], sucesso: (c) => `${c.nome} excluído` },
  );

export const useSalvarProfissional = () =>
  useAcao(
    (
      { id, ...body }: { id?: number; nome?: string; ativo?: boolean },
      empresaId,
    ) =>
      id
        ? api.patch<Profissional>(`/profissionais/${id}`, { body, empresaId })
        : api.post<Profissional>('/profissionais', { body, empresaId }),
    {
      afeta: ['profissionais', 'horarios'],
      sucesso: (p, vars) => {
        if (vars.ativo === false) return `${p.nome} desativado`;
        if (vars.ativo === true) return `${p.nome} reativado`;
        return vars.id ? `${p.nome} atualizado` : `${p.nome} cadastrado`;
      },
    },
  );

export const useExcluirProfissional = () =>
  useAcao(
    (p: Profissional, empresaId) =>
      api.delete<Profissional>(`/profissionais/${p.id}`, { empresaId }),
    { afeta: ['profissionais'], sucesso: (p) => `${p.nome} excluído` },
  );

export const useSalvarServico = () =>
  useAcao(
    (
      {
        id,
        ...body
      }: {
        id?: number;
        nome?: string;
        preco?: number;
        duracaoMin?: number;
        ativo?: boolean;
      },
      empresaId,
    ) =>
      id
        ? api.patch<Servico>(`/servicos/${id}`, { body, empresaId })
        : api.post<Servico>('/servicos', { body, empresaId }),
    {
      afeta: ['servicos', 'horarios'],
      sucesso: (s, vars) => {
        if (vars.ativo === false) return `${s.nome} desativado`;
        if (vars.ativo === true) return `${s.nome} reativado`;
        return vars.id ? `${s.nome} atualizado` : `${s.nome} cadastrado`;
      },
    },
  );

export const useExcluirServico = () =>
  useAcao(
    (s: Servico, empresaId) =>
      api.delete<Servico>(`/servicos/${s.id}`, { empresaId }),
    { afeta: ['servicos'], sucesso: (s) => `${s.nome} excluído` },
  );
