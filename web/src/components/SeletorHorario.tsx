import { useEffect } from 'react';
import {
  Button,
  Chip,
  Group,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
} from '@mantine/core';
import { useHorariosLivres } from '../api/hooks';
import type { Slot } from '../api/types';
import { duracao, hora, noFuso } from '../lib/format';
import { Erro, Vazio } from './Estados';

export type HorarioEscolhido = { inicio: string; profissionalId: number };

const PERIODOS = [
  { nome: 'Manhã', ate: 12 },
  { nome: 'Tarde', ate: 18 },
  { nome: 'Noite', ate: 24 },
];

/**
 * Mostra só horários em que os serviços cabem inteiros, sem conflito e dentro
 * do funcionamento (a API calcula). Assim o atendente oferece ao cliente
 * apenas o que dá para marcar.
 */
export function SeletorHorario({
  data,
  servicoIds,
  profissionalId,
  clienteId,
  ignorarId,
  valor,
  onChange,
}: {
  data: string;
  servicoIds: number[];
  profissionalId: number | null;
  /** Esconde horários em que o cliente já tem atendimento. */
  clienteId?: number | null;
  /** Na remarcação: o próprio agendamento não conta como ocupado. */
  ignorarId?: number;
  valor: HorarioEscolhido | null;
  onChange: (valor: HorarioEscolhido | null) => void;
}) {
  const consulta = useHorariosLivres({
    data,
    servicoIds,
    profissionalId,
    clienteId,
    ignorarId,
  });
  const slots = consulta.data?.slots ?? [];
  const escolhido = valor
    ? slots.find((s) => s.inicio === valor.inicio)
    : undefined;

  // Se o horário escolhido deixou de estar livre (outro atendente marcou), limpa a escolha.
  useEffect(() => {
    if (!valor || consulta.isFetching || !consulta.data) return;
    const aindaLivre = escolhido?.profissionais.some(
      (p) => p.id === valor.profissionalId,
    );
    if (!aindaLivre) onChange(null);
  }, [valor, escolhido, consulta.isFetching, consulta.data, onChange]);

  if (!servicoIds.length) {
    return <Vazio texto="Escolha os serviços para ver os horários livres." />;
  }
  if (consulta.isPending) {
    return (
      <SimpleGrid cols={{ base: 4, sm: 6 }} spacing="xs">
        {Array.from({ length: 12 }, (_, i) => (
          <Skeleton key={i} h={34} />
        ))}
      </SimpleGrid>
    );
  }
  if (consulta.isError) {
    return <Erro erro={consulta.error} tentarNovamente={consulta.refetch} />;
  }
  if (!slots.length) {
    return (
      <Vazio texto="Nenhum horário livre neste dia para esses serviços. Tente outro dia ou outro profissional." />
    );
  }

  const escolher = (slot: Slot) =>
    onChange({
      inicio: slot.inicio,
      profissionalId:
        profissionalId ??
        // Mantém o profissional escolhido antes, se ele estiver livre no novo horário.
        slot.profissionais.find((p) => p.id === valor?.profissionalId)?.id ??
        slot.profissionais[0].id,
    });

  return (
    <Stack gap="sm">
      <Text size="xs" c="dimmed">
        Atendimento de {duracao(consulta.data.duracaoMin)} · {slots.length}{' '}
        horários livres
      </Text>

      {PERIODOS.map((periodo, i) => {
        const doPeriodo = slots.filter((s) => {
          const h = noFuso(s.inicio).hour();
          return h < periodo.ate && h >= (PERIODOS[i - 1]?.ate ?? 0);
        });
        if (!doPeriodo.length) return null;
        return (
          <Stack key={periodo.nome} gap={6}>
            <Text size="xs" fw={600} c="dimmed" tt="uppercase">
              {periodo.nome}
            </Text>
            <SimpleGrid cols={{ base: 4, sm: 6, lg: 8 }} spacing="xs">
              {doPeriodo.map((slot) => (
                <Button
                  key={slot.inicio}
                  size="sm"
                  px={4}
                  variant={slot.inicio === valor?.inicio ? 'filled' : 'default'}
                  onClick={() => escolher(slot)}
                  title={slot.profissionais.map((p) => p.nome).join(', ')}
                >
                  {hora(slot.inicio)}
                </Button>
              ))}
            </SimpleGrid>
          </Stack>
        );
      })}

      {escolhido && valor && profissionalId === null && (
        <Stack gap={6}>
          <Text size="sm" fw={500}>
            Livres às {hora(escolhido.inicio)}:
          </Text>
          <Chip.Group
            value={String(valor.profissionalId)}
            onChange={(id) =>
              onChange({ inicio: valor.inicio, profissionalId: Number(id) })
            }
          >
            <Group gap="xs">
              {escolhido.profissionais.map((p) => (
                <Chip key={p.id} value={String(p.id)}>
                  {p.nome}
                </Chip>
              ))}
            </Group>
          </Chip.Group>
        </Stack>
      )}
    </Stack>
  );
}
