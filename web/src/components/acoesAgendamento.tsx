import { useFinalizarAgendamento } from '../api/hooks';
import type { Agendamento, StatusFinal } from '../api/types';
import { ResumoAgendamento, useConfirmar } from './confirmar';

const TEXTOS: Record<
  StatusFinal,
  { titulo: string; mensagem: string; botao: string; cor: string }
> = {
  CONCLUIDO: {
    titulo: 'Marcar como concluído?',
    mensagem: 'Confirme que o atendimento aconteceu.',
    botao: 'Concluído',
    cor: 'green',
  },
  FALTOU: {
    titulo: 'Registrar falta?',
    mensagem: 'O cliente não compareceu ao horário marcado.',
    botao: 'Registrar falta',
    cor: 'orange',
  },
  CANCELADO: {
    titulo: 'Cancelar agendamento?',
    mensagem:
      'O horário volta a ficar livre para outros clientes. Para trocar de horário, use "Remarcar".',
    botao: 'Cancelar agendamento',
    cor: 'red',
  },
};

/** Finaliza um agendamento depois de confirmar com o atendente (D4 e D10). */
export function useFinalizarComConfirmacao() {
  const confirmar = useConfirmar();
  const mutacao = useFinalizarAgendamento();

  const finalizar = async (agendamento: Agendamento, status: StatusFinal) => {
    const textos = TEXTOS[status];
    const ok = await confirmar({
      titulo: textos.titulo,
      mensagem: textos.mensagem,
      confirmar: textos.botao,
      cor: textos.cor,
      detalhes: <ResumoAgendamento agendamento={agendamento} />,
    });
    if (ok) mutacao.mutate({ id: agendamento.id, status });
  };

  /** Indica qual agendamento está sendo gravado, para mostrar o carregando no botão certo. */
  const gravando = (id: number, status: StatusFinal) =>
    mutacao.isPending &&
    mutacao.variables?.id === id &&
    mutacao.variables.status === status;

  return { finalizar, gravando, ocupado: mutacao.isPending };
}
