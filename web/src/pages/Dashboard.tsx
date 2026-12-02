import { useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Group,
  Paper,
  ScrollArea,
  SimpleGrid,
  Stack,
  Text,
  ThemeIcon,
  Timeline,
  Title,
  UnstyledButton,
} from '@mantine/core';
import {
  IconAlertTriangle,
  IconCalendarPlus,
  IconCheck,
  IconCircleCheck,
  IconUserX,
} from '@tabler/icons-react';
import { Link } from 'react-router';
import { useAgendamentos, useResumo } from '../api/hooks';
import type { Agendamento } from '../api/types';
import { useFinalizarComConfirmacao } from '../components/acoesAgendamento';
import { AgendamentoDrawer } from '../components/AgendamentoDrawer';
import { Carregando, Erro, Vazio } from '../components/Estados';
import { StatusBadge } from '../components/StatusBadge';
import { useEmpresaAtual } from '../empresa/EmpresaContext';
import {
  dataISO,
  diaPorExtenso,
  dinheiro,
  hojeISO,
  hora,
  jaPassou,
  rotuloDia,
  saudacao,
  telefone,
} from '../lib/format';
import { nomesServicos } from '../lib/status';

/**
 * Tela inicial (D3): primeiro o que precisa de ação (pendentes de finalização),
 * depois a agenda de hoje e os números do dia. Atualiza sozinha a cada minuto.
 */
export function Dashboard() {
  const { empresa } = useEmpresaAtual();
  const [aberto, setAberto] = useState<number | null>(null);
  const hoje = hojeISO();

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end">
        <Stack gap={0}>
          <Title order={2}>{saudacao()}!</Title>
          <Text c="dimmed">
            {diaPorExtenso(hoje)} · {empresa.nome}
          </Text>
        </Stack>
        <Button
          size="md"
          component={Link}
          to="/app/agendamentos/novo"
          leftSection={<IconCalendarPlus size={20} />}
        >
          Novo agendamento
        </Button>
      </Group>

      <Contadores />
      <PrecisaDeAcao onAbrir={setAberto} />
      <AgendaDeHoje data={hoje} onAbrir={setAberto} />

      <AgendamentoDrawer id={aberto} onClose={() => setAberto(null)} />
    </Stack>
  );
}

function Contadores() {
  const resumo = useResumo();
  if (resumo.isError) return <Erro erro={resumo.error} tentarNovamente={resumo.refetch} />;

  const r = resumo.data;
  const cartoes = [
    {
      rotulo: 'Pendentes de finalização',
      valor: r?.pendentesFinalizacao,
      cor: r?.pendentesFinalizacao ? 'red' : undefined,
    },
    { rotulo: 'Atendimentos hoje', valor: r?.hojeTotal },
    { rotulo: 'Ainda vão acontecer hoje', valor: r?.hojeRestantes },
    { rotulo: 'Concluídos hoje', valor: r?.concluidosHoje },
    {
      rotulo: 'Previsto para hoje',
      valor: r ? dinheiro(r.faturamentoPrevistoHoje) : undefined,
    },
  ];

  return (
    <SimpleGrid cols={{ base: 2, sm: 3, lg: 5 }}>
      {cartoes.map((c) => (
        <Paper key={c.rotulo} withBorder p="md">
          <Text size="xs" c="dimmed">
            {c.rotulo}
          </Text>
          <Text size="xl" fw={700} c={c.cor}>
            {c.valor ?? '—'}
          </Text>
        </Paper>
      ))}
    </SimpleGrid>
  );
}

function PrecisaDeAcao({ onAbrir }: { onAbrir: (id: number) => void }) {
  const pendentes = useAgendamentos({ pendentes: true }, { atualizar: true });
  const { finalizar, gravando, ocupado } = useFinalizarComConfirmacao();

  if (pendentes.isPending) return <Carregando />;
  if (pendentes.isError) {
    return <Erro erro={pendentes.error} tentarNovamente={pendentes.refetch} />;
  }

  if (!pendentes.data.length) {
    return (
      <Paper withBorder p="md" bg="green.0">
        <Group gap="sm">
          <ThemeIcon color="green" variant="light" radius="xl">
            <IconCircleCheck size={18} />
          </ThemeIcon>
          <Text fw={500}>Tudo em dia: nenhum atendimento esperando finalização.</Text>
        </Group>
      </Paper>
    );
  }

  return (
    <Card withBorder padding="md" style={{ borderColor: 'var(--mantine-color-red-5)', borderWidth: 2 }}>
      <Stack gap="sm">
        <Group gap="sm">
          <ThemeIcon color="red" radius="xl">
            <IconAlertTriangle size={18} />
          </ThemeIcon>
          <Stack gap={0}>
            <Title order={4}>
              Precisa de ação: {pendentes.data.length}{' '}
              {pendentes.data.length === 1 ? 'atendimento' : 'atendimentos'} sem desfecho
            </Title>
            <Text size="sm" c="dimmed">
              O horário já terminou. Registre se o cliente foi atendido ou faltou.
            </Text>
          </Stack>
        </Group>

        <ScrollArea.Autosize mah={360}>
          <Stack gap="xs">
            {pendentes.data.map((a) => (
              <Paper key={a.id} withBorder p="sm" bg="red.0">
                <Group justify="space-between" wrap="nowrap">
                  <UnstyledButton onClick={() => onAbrir(a.id)} style={{ flex: 1 }}>
                    <Group gap="md" wrap="nowrap">
                      <Stack gap={0} w={70}>
                        <Text fw={700}>{hora(a.inicio)}</Text>
                        <Text size="xs" c="dimmed">
                          {rotuloDia(dataISO(a.inicio))}
                        </Text>
                      </Stack>
                      <Stack gap={0}>
                        <Text fw={600}>{a.cliente?.nome}</Text>
                        <Text size="sm" c="dimmed">
                          {a.profissional?.nome} · {nomesServicos(a)}
                          {a.cliente && ` · ${telefone(a.cliente.telefone)}`}
                        </Text>
                      </Stack>
                    </Group>
                  </UnstyledButton>
                  <Group gap="xs" wrap="nowrap">
                    <Button
                      size="xs"
                      color="green"
                      leftSection={<IconCheck size={14} />}
                      loading={gravando(a.id, 'CONCLUIDO')}
                      disabled={ocupado}
                      onClick={() => finalizar(a, 'CONCLUIDO')}
                    >
                      Concluído
                    </Button>
                    <Button
                      size="xs"
                      color="orange"
                      variant="light"
                      leftSection={<IconUserX size={14} />}
                      loading={gravando(a.id, 'FALTOU')}
                      disabled={ocupado}
                      onClick={() => finalizar(a, 'FALTOU')}
                    >
                      Faltou
                    </Button>
                  </Group>
                </Group>
              </Paper>
            ))}
          </Stack>
        </ScrollArea.Autosize>
      </Stack>
    </Card>
  );
}


function AgendaDeHoje({
  data,
  onAbrir,
}: {
  data: string;
  onAbrir: (id: number) => void;
}) {
  const agenda = useAgendamentos({ data }, { atualizar: true });

  if (agenda.isPending) return <Carregando />;
  if (agenda.isError) return <Erro erro={agenda.error} tentarNovamente={agenda.refetch} />;

  const ativos = agenda.data.filter((a) => a.status !== 'CANCELADO');
  const proximo = ativos.find((a) => a.status === 'AGENDADO' && !jaPassou(a.inicio));

  // Uma coluna por profissional, em ordem alfabética.
  const porProfissional = new Map<string, Agendamento[]>();
  for (const a of ativos) {
    const nome = a.profissional?.nome ?? 'Sem profissional';
    porProfissional.set(nome, [...(porProfissional.get(nome) ?? []), a]);
  }
  const colunas = [...porProfissional.entries()].sort(([a], [b]) => a.localeCompare(b));

  return (
    <Card withBorder padding="md">
      <Stack gap="md">
        <Group justify="space-between">
          <Title order={4}>Agenda de hoje</Title>
          <Button variant="subtle" size="xs" component={Link} to="/app/agendamentos">
            Ver agenda completa
          </Button>
        </Group>

        {proximo && (
          <Paper p="sm" bg="indigo.0" withBorder>
            <UnstyledButton onClick={() => onAbrir(proximo.id)}>
              <Text size="sm">
                <b>Próximo:</b> {hora(proximo.inicio)} · {proximo.cliente?.nome} com{' '}
                {proximo.profissional?.nome} ({nomesServicos(proximo)})
              </Text>
            </UnstyledButton>
          </Paper>
        )}

        {!colunas.length ? (
          <Vazio texto="Nenhum atendimento marcado para hoje." />
        ) : (
          <SimpleGrid cols={{ base: 1, sm: 2, lg: Math.min(colunas.length, 4) }}>
            {colunas.map(([nome, lista]) => (
              <Stack key={nome} gap="xs">
                <Group gap="xs">
                  <Text fw={600}>{nome}</Text>
                  <Badge variant="light" color="gray">
                    {lista.length}
                  </Badge>
                </Group>
                <Timeline bulletSize={14} lineWidth={2}>
                  {lista.map((a) => (
                    <Timeline.Item
                      key={a.id}
                      color={a.id === proximo?.id ? 'indigo' : jaPassou(a.fim) ? 'gray' : 'blue'}
                      title={
                        <UnstyledButton onClick={() => onAbrir(a.id)}>
                          <Text size="sm" fw={600} c={jaPassou(a.fim) ? 'dimmed' : undefined}>
                            {hora(a.inicio)} · {a.cliente?.nome}
                          </Text>
                        </UnstyledButton>
                      }
                    >
                      <Group gap="xs">
                        <Text size="xs" c="dimmed">
                          {nomesServicos(a)}
                        </Text>
                        <StatusBadge agendamento={a} />
                      </Group>
                    </Timeline.Item>
                  ))}
                </Timeline>
              </Stack>
            ))}
          </SimpleGrid>
        )}
      </Stack>
    </Card>
  );
}
