import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Anchor,
  Button,
  Divider,
  Drawer,
  Group,
  MultiSelect,
  Paper,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import {
  IconCalendarEvent,
  IconCheck,
  IconLock,
  IconUserX,
  IconX,
} from '@tabler/icons-react';
import {
  useAgendamento,
  useProfissionais,
  useRemarcarAgendamento,
  useServicos,
} from '../api/hooks';
import type { Agendamento } from '../api/types';
import {
  dataHora,
  dataISO,
  diaPorExtenso,
  dinheiro,
  duracao,
  hojeISO,
  hora,
  noFuso,
  telefone,
} from '../lib/format';
import { acoesPermitidas, ehPendente } from '../lib/status';
import { useFinalizarComConfirmacao } from './acoesAgendamento';
import { Carregando, Erro } from './Estados';
import { SeletorHorario, type HorarioEscolhido } from './SeletorHorario';
import { StatusBadge } from './StatusBadge';

export function AgendamentoDrawer({
  id,
  onClose,
}: {
  id: number | null;
  onClose: () => void;
}) {
  const consulta = useAgendamento(id);

  return (
    <Drawer
      opened={id !== null}
      onClose={onClose}
      position="right"
      size="lg"
      title={<Text component="span" fw={700} size="lg">Agendamento #{id}</Text>}
    >
      {consulta.isPending ? (
        <Carregando />
      ) : consulta.isError ? (
        <Erro erro={consulta.error} tentarNovamente={consulta.refetch} />
      ) : (
        // A key reinicia o formulário de remarcação ao trocar de agendamento.
        <Detalhe key={consulta.data.id} agendamento={consulta.data} />
      )}
    </Drawer>
  );
}

function Detalhe({ agendamento: a }: { agendamento: Agendamento }) {
  const [remarcando, setRemarcando] = useState(false);
  const { finalizar, gravando, ocupado } = useFinalizarComConfirmacao();
  const acoes = acoesPermitidas(a);
  const duracaoReservada = (Date.parse(a.fim) - Date.parse(a.inicio)) / 60_000;

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-start">
        <Stack gap={2}>
          <Text size="xl" fw={700}>
            {hora(a.inicio)} – {hora(a.fim)}
          </Text>
          <Text c="dimmed">
            {diaPorExtenso(dataISO(a.inicio))}
          </Text>
        </Stack>
        <StatusBadge agendamento={a} />
      </Group>
      <Text size="sm" c="dimmed">
        Duração reservada: {duracao(duracaoReservada)}
      </Text>

      {ehPendente(a) && (
        <Alert color="red" variant="light" title="Pendente de finalização">
          O horário já terminou e ninguém registrou se o cliente foi atendido.
          Marque como concluído ou falta.
        </Alert>
      )}

      <Paper withBorder p="md">
        <Stack gap={4}>
          <Text size="xs" c="dimmed">
            Cliente
          </Text>
          <Text fw={600}>{a.cliente?.nome ?? 'Cliente removido'}</Text>
          {a.cliente && (
            <Anchor size="sm" href={`tel:${a.cliente.telefone}`}>
              {telefone(a.cliente.telefone)}
            </Anchor>
          )}
          <Text size="xs" c="dimmed" mt="sm">
            Profissional
          </Text>
          <Text fw={500}>{a.profissional?.nome ?? '—'}</Text>
        </Stack>
      </Paper>

      <Table>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Serviço</Table.Th>
            <Table.Th ta="right">Preço combinado</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {a.servicos.map((s) => (
            <Table.Tr key={s.servicoId}>
              <Table.Td>{s.servico?.nome ?? 'Serviço removido'}</Table.Td>
              <Table.Td ta="right">{dinheiro(s.precoCobrado)}</Table.Td>
            </Table.Tr>
          ))}
          <Table.Tr>
            <Table.Td fw={700}>Total</Table.Td>
            <Table.Td ta="right" fw={700}>
              {dinheiro(a.total)}
            </Table.Td>
          </Table.Tr>
        </Table.Tbody>
      </Table>

      <Divider />

      {a.status !== 'AGENDADO' ? (
        <Group gap="xs" c="dimmed">
          <IconLock size={16} />
          <Text size="sm">
            Status final: não pode mais ser alterado. Marcado em{' '}
            {dataHora(a.criadoEm)}.
          </Text>
        </Group>
      ) : remarcando ? (
        <Remarcar agendamento={a} onFechar={() => setRemarcando(false)} />
      ) : (
        <Stack gap="xs">
          {(acoes.concluir || acoes.faltou) && (
            <Group grow>
              <Button
                color="green"
                leftSection={<IconCheck size={18} />}
                loading={gravando(a.id, 'CONCLUIDO')}
                disabled={ocupado}
                onClick={() => finalizar(a, 'CONCLUIDO')}
              >
                Concluído
              </Button>
              <Button
                color="orange"
                variant="light"
                leftSection={<IconUserX size={18} />}
                loading={gravando(a.id, 'FALTOU')}
                disabled={ocupado}
                onClick={() => finalizar(a, 'FALTOU')}
              >
                Faltou
              </Button>
            </Group>
          )}
          {acoes.remarcar && (
            <Group grow>
              <Button
                variant="light"
                leftSection={<IconCalendarEvent size={18} />}
                onClick={() => setRemarcando(true)}
              >
                Remarcar
              </Button>
              <Button
                color="red"
                variant="subtle"
                leftSection={<IconX size={18} />}
                loading={gravando(a.id, 'CANCELADO')}
                disabled={ocupado}
                onClick={() => finalizar(a, 'CANCELADO')}
              >
                Cancelar agendamento
              </Button>
            </Group>
          )}
          {!acoes.cancelar && (
            <Text size="xs" c="dimmed">
              O atendimento já começou: não dá mais para cancelar ou remarcar.
            </Text>
          )}
        </Stack>
      )}
    </Stack>
  );
}

function Remarcar({
  agendamento: a,
  onFechar,
}: {
  agendamento: Agendamento;
  onFechar: () => void;
}) {
  const remarcar = useRemarcarAgendamento();
  const queryClient = useQueryClient();
  const profissionais = useProfissionais(true);
  const servicos = useServicos(false);

  const [data, setData] = useState(noFuso(a.inicio).format('YYYY-MM-DD'));
  const [profissionalId, setProfissionalId] = useState<number | null>(
    a.profissionalId,
  );
  const [servicoIds, setServicoIds] = useState(
    a.servicos.map((s) => s.servicoId),
  );
  const [horario, setHorario] = useState<HorarioEscolhido | null>(null);

  // Serviços ativos + os que já estão no agendamento (mesmo se desativados depois).
  const opcoesServicos = (servicos.data ?? [])
    .filter((s) => s.ativo || a.servicos.some((x) => x.servicoId === s.id))
    .map((s) => ({ value: String(s.id), label: s.nome }));

  const salvar = () => {
    if (!horario) return;
    remarcar.mutate(
      {
        id: a.id,
        inicio: horario.inicio,
        profissionalId: horario.profissionalId,
        servicoIds,
      },
      {
        onSuccess: onFechar,
        onError: () => {
          setHorario(null);
          queryClient.invalidateQueries({ queryKey: ['horarios'] });
        },
      },
    );
  };

  return (
    <Stack gap="sm">
      <Title order={5}>Remarcar</Title>
      <Text size="xs" c="dimmed">
        Horário atual: {hora(a.inicio)} com {a.profissional?.nome}. Serviços que
        já estavam mantêm o preço combinado. Com os mesmos serviços, a duração reservada é mantida.
      </Text>
      <Group grow align="flex-start">
        <TextInput
          type="date"
          label="Dia"
          min={hojeISO()}
          value={data}
          onChange={(e) => {
            setData(e.currentTarget.value);
            setHorario(null);
          }}
        />
        <Select
          label="Profissional"
          placeholder="Qualquer profissional"
          clearable
          data={(profissionais.data ?? []).map((p) => ({
            value: String(p.id),
            label: p.nome,
          }))}
          value={profissionalId ? String(profissionalId) : null}
          onChange={(v) => {
            setProfissionalId(v ? Number(v) : null);
            setHorario(null);
          }}
        />
      </Group>
      <MultiSelect
        label="Serviços"
        data={opcoesServicos}
        value={servicoIds.map(String)}
        onChange={(v) => {
          setServicoIds(v.map(Number));
          setHorario(null);
        }}
      />
      <SeletorHorario
        data={data}
        servicoIds={servicoIds}
        profissionalId={profissionalId}
        clienteId={a.clienteId}
        ignorarId={a.id}
        valor={horario}
        onChange={setHorario}
      />
      <Group justify="flex-end">
        <Button variant="default" onClick={onFechar} disabled={remarcar.isPending}>
          Voltar
        </Button>
        <Button
          onClick={salvar}
          disabled={!horario || !servicoIds.length}
          loading={remarcar.isPending}
        >
          {horario ? `Remarcar para ${hora(horario.inicio)}` : 'Escolha um horário'}
        </Button>
      </Group>
    </Stack>
  );
}
