import { useEffect } from 'react';
import {
  Badge,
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
import { useEmpresaAtual } from '../empresa/EmpresaContext';
import { duracao, hora, instante, noFuso } from '../lib/format';
import { Erro, Vazio } from './Estados';

export type HorarioEscolhido = { inicio: string; profissionalId: number };

const PERIODOS = [
  { nome: 'Manhã', ate: 12 },
  { nome: 'Tarde', ate: 18 },
  { nome: 'Noite', ate: 24 },
];

// Mesmo intervalo usado pela rota de horários livres.
const INTERVALO_MIN = 15;
const MINUTO_MS = 60_000;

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
  /** Considera conflitos na agenda do cliente. */
  clienteId?: number | null;
  /** Na remarcação: o próprio agendamento não conta como ocupado. */
  ignorarId?: number;
  valor: HorarioEscolhido | null;
  onChange: (valor: HorarioEscolhido | null) => void;
}) {
  const { empresa } = useEmpresaAtual();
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

  if (!data) {
    return <Vazio texto="Escolha o dia para ver os horários livres." />;
  }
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
  const abertura = Date.parse(instante(data, empresa.horaAbertura));
  const fechamento = Date.parse(instante(data, empresa.horaFechamento));
  const duracaoMin = consulta.data.duracaoMin;
  const agora = Date.now();
  // A grade vem do expediente. A API continua determinando o que pode ser marcado.
  const livresPorInicio = new Map(slots.map((slot) => [Date.parse(slot.inicio), slot]));
  const grade = Array.from(
    { length: Math.ceil((fechamento - abertura) / (INTERVALO_MIN * MINUTO_MS)) },
    (_, indice) => {
      const inicio = abertura + indice * INTERVALO_MIN * MINUTO_MS;
      const slot = inicio > agora ? livresPorInicio.get(inicio) : undefined;
      const motivo = inicio <= agora
        ? 'Horário passado'
        : inicio + duracaoMin * MINUTO_MS > fechamento
          ? 'Serviço termina após o expediente'
          : 'Indisponível na agenda';
      return { inicio: new Date(inicio).toISOString(), slot, motivo };
    },
  );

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
      <Group gap="xs">
        <Badge variant="light" color="teal">Disponível</Badge>
        <Badge variant="light" color="red">Indisponível na agenda</Badge>
        <Badge variant="light" color="gray">Passado ou fora do expediente</Badge>
      </Group>
      {slots.length === 0 && (
        <Text size="sm" c="dimmed">
          Nenhum horário livre. Tente outra data ou outro profissional.
        </Text>
      )}

      {PERIODOS.map((periodo, i) => {
        const doPeriodo = grade.filter((s) => {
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
              {doPeriodo.map(({ inicio, slot, motivo }) => {
                const horario = hora(inicio);
                if (!slot) {
                  const cor = motivo === 'Indisponível na agenda' ? 'red' : 'gray';
                  return (
                    <Button
                      key={inicio}
                      size="sm"
                      px={4}
                      disabled
                      aria-label={`${horario} — ${motivo}`}
                      title={motivo}
                      style={{
                        backgroundColor: `var(--mantine-color-${cor}-0)`,
                        borderColor: `var(--mantine-color-${cor}-2)`,
                        color: `var(--mantine-color-${cor}-8)`,
                        opacity: 1,
                      }}
                    >
                      {horario}
                    </Button>
                  );
                }

                const selecionado = slot.inicio === valor?.inicio;
                return (
                  <Button
                    key={inicio}
                    size="sm"
                    px={4}
                    color={selecionado ? undefined : 'teal'}
                    variant={selecionado ? 'filled' : 'light'}
                    aria-pressed={selecionado}
                    onClick={() => escolher(slot)}
                    title={slot.profissionais.map((p) => p.nome).join(', ')}
                  >
                    {horario}
                  </Button>
                );
              })}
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
