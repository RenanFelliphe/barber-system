import { Badge } from '@mantine/core';
import type { Agendamento } from '../api/types';
import { STATUS_INFO, emAndamento, ehPendente } from '../lib/status';

/** Mostra "Pendente" e "Em andamento" além dos status gravados na API. */
export function StatusBadge({
  agendamento,
}: {
  agendamento: Pick<Agendamento, 'status' | 'inicio' | 'fim'>;
}) {
  if (ehPendente(agendamento)) {
    return (
      <Badge color="red" variant="filled">
        Pendente
      </Badge>
    );
  }
  if (emAndamento(agendamento)) {
    return (
      <Badge color="violet" variant="light">
        Em andamento
      </Badge>
    );
  }
  const info = STATUS_INFO[agendamento.status];
  return (
    <Badge color={info.cor} variant="light">
      {info.rotulo}
    </Badge>
  );
}
