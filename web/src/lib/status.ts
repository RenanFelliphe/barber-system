import type { Agendamento, Status } from '../api/types';
import { jaPassou } from './format';

export const STATUS_INFO: Record<Status, { rotulo: string; cor: string }> = {
  AGENDADO: { rotulo: 'Agendado', cor: 'blue' },
  CONCLUIDO: { rotulo: 'Concluído', cor: 'green' },
  CANCELADO: { rotulo: 'Cancelado', cor: 'gray' },
  FALTOU: { rotulo: 'Faltou', cor: 'orange' },
};

/** Pendente de finalização (D2): devia ter acabado e ninguém registrou o desfecho. */
export const ehPendente = (a: Pick<Agendamento, 'status' | 'fim'>) =>
  a.status === 'AGENDADO' && jaPassou(a.fim);

/** Em andamento: já começou e ainda não terminou. */
export const emAndamento = (a: Pick<Agendamento, 'status' | 'inicio' | 'fim'>) =>
  a.status === 'AGENDADO' && jaPassou(a.inicio) && !jaPassou(a.fim);

/**
 * O que o atendente pode fazer com um agendamento (mesmas regras da API, D4):
 * antes do início só cancelar ou remarcar; depois do início, concluir ou registrar falta.
 */
export function acoesPermitidas(a: Pick<Agendamento, 'status' | 'inicio'>) {
  const aberto = a.status === 'AGENDADO';
  const comecou = jaPassou(a.inicio);
  return {
    concluir: aberto && comecou,
    faltou: aberto && comecou,
    cancelar: aberto && !comecou,
    remarcar: aberto && !comecou,
  };
}

export const nomesServicos = (a: Agendamento) =>
  a.servicos.map((s) => s.servico?.nome ?? 'Serviço removido').join(' + ');
