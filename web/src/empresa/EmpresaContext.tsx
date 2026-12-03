import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { notifications } from '@mantine/notifications';
import { api, ApiError } from '../api/client';
import type { Empresa } from '../api/types';

/**
 * Empresa em operação (D1). Fica salva no navegador para o atendente não
 * precisar escolher de novo a cada vez que abre o sistema, e cada empresa tem
 * uma cor para ele perceber de relance em qual está trabalhando.
 */

export type EmpresaAtual = Pick<
  Empresa,
  'id' | 'nome' | 'cnpj' | 'telefone' | 'horaAbertura' | 'horaFechamento'
>;

const CHAVE = 'barbearia.empresa';
const CHAVE_ULTIMA = 'barbearia.empresa.ultima';
const CORES = ['teal', 'grape', 'orange', 'indigo', 'pink', 'cyan', 'lime', 'red'];

export const corDaEmpresa = (id: number) => CORES[(id - 1) % CORES.length];

type Contexto = {
  empresa: EmpresaAtual | null;
  ultimaEmpresaId: number | null;
  cor: string;
  selecionar: (empresa: EmpresaAtual) => void;
  sair: () => void;
};

const EmpresaContext = createContext<Contexto | null>(null);

function lerSalva(): EmpresaAtual | null {
  try {
    const texto = localStorage.getItem(CHAVE);
    return texto ? (JSON.parse(texto) as EmpresaAtual) : null;
  } catch {
    return null;
  }
}

const resumir = (e: EmpresaAtual): EmpresaAtual => ({
  id: e.id,
  nome: e.nome,
  cnpj: e.cnpj,
  telefone: e.telefone,
  horaAbertura: e.horaAbertura,
  horaFechamento: e.horaFechamento,
});

export function EmpresaProvider({ children }: { children: ReactNode }) {
  const [empresa, setEmpresa] = useState<EmpresaAtual | null>(lerSalva);
  const [ultimaEmpresaId, setUltimaEmpresaId] = useState(() => {
    try {
      return Number(localStorage.getItem(CHAVE_ULTIMA)) || empresa?.id || null;
    } catch {
      return empresa?.id ?? null;
    }
  });
  const queryClient = useQueryClient();

  const selecionar = useCallback((nova: EmpresaAtual) => {
    const dados = resumir(nova);
    localStorage.setItem(CHAVE, JSON.stringify(dados));
    localStorage.setItem(CHAVE_ULTIMA, String(dados.id));
    setEmpresa(dados);
    setUltimaEmpresaId(dados.id);
  }, []);

  const sair = useCallback(() => {
    if (ultimaEmpresaId !== null) {
      localStorage.setItem(CHAVE_ULTIMA, String(ultimaEmpresaId));
    }
    localStorage.removeItem(CHAVE);
    setEmpresa(null);
    // Nada da empresa anterior pode aparecer na próxima.
    queryClient.removeQueries({
      predicate: (q) => q.queryKey[0] !== 'empresas',
    });
  }, [queryClient, ultimaEmpresaId]);

  // Confere na API se a empresa salva ainda existe e está ativa.
  const confirmacao = useQuery({
    queryKey: ['empresas', 'atual', empresa?.id],
    queryFn: () => api.get<Empresa>(`/empresas/${empresa!.id}`),
    enabled: !!empresa,
    staleTime: 5 * 60_000,
  });

  useEffect(() => {
    const atual = confirmacao.data;
    const erro = confirmacao.error;
    if (!empresa) return;

    if ((erro instanceof ApiError && erro.status === 404) || atual?.ativa === false) {
      notifications.show({
        color: 'orange',
        title: 'Escolha a empresa novamente',
        message: `${empresa.nome} não está mais disponível.`,
      });
      sair();
    } else if (atual && (
      atual.nome !== empresa.nome ||
      atual.horaAbertura !== empresa.horaAbertura ||
      atual.horaFechamento !== empresa.horaFechamento
    )) {
      selecionar(atual);
    }
  }, [confirmacao.data, confirmacao.error, empresa, sair, selecionar]);

  const valor = useMemo(
    () => ({
      empresa,
      ultimaEmpresaId,
      cor: empresa ? corDaEmpresa(empresa.id) : 'gray',
      selecionar,
      sair,
    }),
    [empresa, ultimaEmpresaId, selecionar, sair],
  );

  return (
    <EmpresaContext.Provider value={valor}>{children}</EmpresaContext.Provider>
  );
}

export function useEmpresa() {
  const contexto = useContext(EmpresaContext);
  if (!contexto) throw new Error('useEmpresa fora do EmpresaProvider');
  return contexto;
}

/** Para telas dentro de /app, onde sempre existe empresa escolhida. */
export function useEmpresaAtual() {
  const { empresa, cor } = useEmpresa();
  if (!empresa) throw new Error('Nenhuma empresa selecionada');
  return { empresa, cor };
}
