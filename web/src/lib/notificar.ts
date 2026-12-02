import { notifications } from '@mantine/notifications';
import { ApiError } from '../api/client';

function tituloDoErro(erro: unknown) {
  if (!(erro instanceof ApiError)) return 'Algo deu errado';
  if (erro.status === 0) return 'Sem resposta do servidor';
  if (erro.status === 409) return 'Não foi possível concluir';
  if (erro.status === 404) return 'Não encontrado';
  if (erro.status === 400) return 'Verifique os dados';
  return 'Erro no servidor';
}

/** Mostra a mensagem da API como ela veio (por isso a API devolve textos legíveis). */
export function notificarErro(erro: unknown) {
  notifications.show({
    color: 'red',
    title: tituloDoErro(erro),
    message: erro instanceof Error ? erro.message : 'Tente novamente',
    autoClose: 8000,
  });
}

export function notificarSucesso(mensagem: string) {
  notifications.show({ color: 'green', message: mensagem });
}
