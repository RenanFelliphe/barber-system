import { useSyncExternalStore } from 'react';

/**
 * Cliente HTTP único do front:
 * - envia o x-empresa-id da empresa em operação;
 * - desiste depois de 10 s (D12);
 * - transforma qualquer falha num ApiError com mensagem pronta para o atendente;
 * - mantém o estado da conexão para o banner "Sem conexão com o servidor".
 */

export const API_URL = (
  import.meta.env.VITE_API_URL ?? 'http://localhost:3000'
).replace(/\/$/, '');

const TIMEOUT_MS = 10_000;

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// --- Estado da conexão -------------------------------------------------------

let online = true;
const ouvintes = new Set<() => void>();

function marcarConexao(valor: boolean) {
  if (online === valor) return;
  online = valor;
  ouvintes.forEach((ouvinte) => ouvinte());
}

export function useApiOnline() {
  return useSyncExternalStore(
    (ouvinte) => {
      ouvintes.add(ouvinte);
      return () => ouvintes.delete(ouvinte);
    },
    () => online,
  );
}

/** Usado pelo banner enquanto está offline: só testa se a API responde. */
export async function verificarConexao() {
  try {
    await fetch(API_URL, { signal: AbortSignal.timeout(5_000) });
    marcarConexao(true);
  } catch {
    marcarConexao(false);
  }
}

// --- Requisições ------------------------------------------------------------

type Opcoes = { empresaId?: number; body?: unknown };

function mensagemDoCorpo(corpo: unknown, status: number) {
  if (corpo && typeof corpo === 'object' && 'message' in corpo) {
    const { message } = corpo as { message: unknown };
    if (Array.isArray(message)) return message.join('; ');
    if (typeof message === 'string') return message;
  }
  return status >= 500
    ? 'Erro inesperado no servidor. Tente novamente em instantes'
    : `A operação foi recusada (erro ${status})`;
}

async function requisitar<T>(
  metodo: string,
  caminho: string,
  { empresaId, body }: Opcoes = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (empresaId) headers['x-empresa-id'] = String(empresaId);
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let resposta: Response;
  try {
    resposta = await fetch(`${API_URL}${caminho}`, {
      method: metodo,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (erro) {
    if (erro instanceof DOMException && erro.name === 'TimeoutError') {
      throw new ApiError(
        0,
        metodo === 'GET'
          ? 'O servidor demorou mais de 10 segundos para responder. Tente novamente'
          : 'O servidor não respondeu em 10 segundos. Confira na lista se a operação foi registrada antes de tentar de novo',
      );
    }
    marcarConexao(false);
    throw new ApiError(
      0,
      'Sem conexão com o servidor. Verifique se a API está no ar',
    );
  }

  marcarConexao(true);

  const ehJson = resposta.headers
    .get('content-type')
    ?.includes('application/json');
  const corpo: unknown = ehJson ? await resposta.json() : undefined;

  if (!resposta.ok) {
    throw new ApiError(resposta.status, mensagemDoCorpo(corpo, resposta.status));
  }

  return corpo as T;
}

export const api = {
  get: <T>(caminho: string, opcoes?: Opcoes) =>
    requisitar<T>('GET', caminho, opcoes),
  post: <T>(caminho: string, opcoes?: Opcoes) =>
    requisitar<T>('POST', caminho, opcoes),
  patch: <T>(caminho: string, opcoes?: Opcoes) =>
    requisitar<T>('PATCH', caminho, opcoes),
  delete: <T>(caminho: string, opcoes?: Opcoes) =>
    requisitar<T>('DELETE', caminho, opcoes),
};

/** Monta a query string ignorando valores vazios. */
export function qs(params: Record<string, unknown>) {
  const busca = new URLSearchParams();
  for (const [chave, valor] of Object.entries(params)) {
    if (valor === undefined || valor === null || valor === '') continue;
    if (Array.isArray(valor)) {
      if (valor.length) busca.set(chave, valor.join(','));
    } else {
      busca.set(chave, String(valor));
    }
  }
  const texto = busca.toString();
  return texto ? `?${texto}` : '';
}
