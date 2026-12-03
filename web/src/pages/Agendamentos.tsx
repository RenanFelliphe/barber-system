import {
  ActionIcon,
  Button,
  Card,
  Group,
  MultiSelect,
  Select,
  Stack,
  Switch,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import {
  IconCalendarPlus,
  IconChevronLeft,
  IconChevronRight,
} from '@tabler/icons-react';
import { Link, useSearchParams } from 'react-router';
import { useAgendamentos, useProfissionais } from '../api/hooks';
import { STATUS, type Status } from '../api/types';
import { AgendamentoDrawer } from '../components/AgendamentoDrawer';
import { Carregando, Erro, Vazio } from '../components/Estados';
import { StatusBadge } from '../components/StatusBadge';
import {
  dataCurta,
  diaPorExtenso,
  dinheiro,
  hojeISO,
  hora,
  rotuloDia,
  somarDias,
  telefone,
} from '../lib/format';
import { STATUS_INFO, ehPendente, nomesServicos } from '../lib/status';

/** Agenda por dia. Filtros e agendamento aberto ficam na URL (dá para voltar e compartilhar). */
export function Agendamentos() {
  const [params, setParams] = useSearchParams();
  const data = params.get('data') ?? hojeISO();
  const pendentes = params.get('pendentes') === '1';
  const status = (params.get('status')?.split(',').filter(Boolean) ?? []) as Status[];
  const profissionalId = params.get('profissional') ? Number(params.get('profissional')) : null;
  const aberto = params.get('id') ? Number(params.get('id')) : null;

  const alterar = (mudancas: Record<string, string | null>) =>
    setParams(
      (atual) => {
        const novo = new URLSearchParams(atual);
        for (const [chave, valor] of Object.entries(mudancas)) {
          if (valor) novo.set(chave, valor);
          else novo.delete(chave);
        }
        return novo;
      },
      { replace: true },
    );

  const profissionais = useProfissionais(false);
  const agendamentos = useAgendamentos({
    ...(pendentes ? { pendentes: true } : { data, status }),
    profissionalId,
  });

  return (
    <Stack gap="lg">
      <Group justify="space-between">
        <Title order={2}>Agendamentos</Title>
        <Button component={Link} to="/app/agendamentos/novo" leftSection={<IconCalendarPlus size={18} />}>
          Novo agendamento
        </Button>
      </Group>

      <Card withBorder padding="md">
        <Group justify="space-between" align="flex-end" gap="md">
          <Group gap="xs" align="flex-end">
            <ActionIcon
              variant="default"
              size="lg"
              aria-label="Dia anterior"
              disabled={pendentes}
              onClick={() => alterar({ data: somarDias(data, -1) })}
            >
              <IconChevronLeft size={18} />
            </ActionIcon>
            <TextInput
              type="date"
              value={data}
              disabled={pendentes}
              onChange={(e) => alterar({ data: e.currentTarget.value || null })}
            />
            <ActionIcon
              variant="default"
              size="lg"
              aria-label="Próximo dia"
              disabled={pendentes}
              onClick={() => alterar({ data: somarDias(data, 1) })}
            >
              <IconChevronRight size={18} />
            </ActionIcon>
            <Button
              variant="default"
              disabled={pendentes || data === hojeISO()}
              onClick={() => alterar({ data: null })}
            >
              Hoje
            </Button>
          </Group>

          <Group gap="sm" align="flex-end">
            <MultiSelect
              placeholder="Todos os status"
              w={240}
              clearable
              disabled={pendentes}
              data={STATUS.map((s) => ({ value: s, label: STATUS_INFO[s].rotulo }))}
              value={status}
              onChange={(v) => alterar({ status: v.join(',') || null })}
            />
            <Select
              placeholder="Todos os profissionais"
              w={210}
              clearable
              data={(profissionais.data ?? []).map((p) => ({
                value: String(p.id),
                label: p.ativo ? p.nome : `${p.nome} (inativo)`,
              }))}
              value={profissionalId ? String(profissionalId) : null}
              onChange={(v) => alterar({ profissional: v })}
            />
            <Switch
              label="Só pendentes de finalização"
              color="red"
              checked={pendentes}
              onChange={(e) => alterar({ pendentes: e.currentTarget.checked ? '1' : null })}
              mb={8}
            />
          </Group>
        </Group>
      </Card>

      <Card withBorder padding={0}>
        <Group px="md" py="sm" justify="space-between">
          <Text fw={600}>
            {pendentes
              ? 'Pendentes de finalização (todos os dias)'
              : `${rotuloDia(data)} · ${diaPorExtenso(data)}`}
          </Text>
          {agendamentos.data && (
            <Text size="sm" c="dimmed">
              {agendamentos.data.length} agendamento(s)
            </Text>
          )}
        </Group>

        {agendamentos.isPending ? (
          <Carregando />
        ) : agendamentos.isError ? (
          <Erro erro={agendamentos.error} tentarNovamente={agendamentos.refetch} />
        ) : !agendamentos.data.length ? (
          <Vazio
            texto={
              pendentes
                ? 'Nenhum atendimento esperando finalização.'
                : 'Nenhum agendamento neste dia com esses filtros.'
            }
          />
        ) : (
          <Table.ScrollContainer minWidth={760}>
            <Table highlightOnHover verticalSpacing="sm">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Horário</Table.Th>
                  <Table.Th>Cliente</Table.Th>
                  <Table.Th>Profissional</Table.Th>
                  <Table.Th>Serviços</Table.Th>
                  <Table.Th ta="right">Total</Table.Th>
                  <Table.Th>Status</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {agendamentos.data.map((a) => (
                  <Table.Tr
                    key={a.id}
                    style={{ cursor: 'pointer' }}
                    bg={ehPendente(a) ? 'red.0' : undefined}
                    c={a.status === 'CANCELADO' ? 'dimmed' : undefined}
                    onClick={() => alterar({ id: String(a.id) })}
                  >
                    <Table.Td>
                      <Text fw={600} size="sm">
                        {hora(a.inicio)} – {hora(a.fim)}
                      </Text>
                      {pendentes && (
                        <Text size="xs" c="dimmed">
                          {dataCurta(a.inicio)}
                        </Text>
                      )}
                    </Table.Td>
                    <Table.Td>
                      <Button
                        size="compact-sm"
                        variant="subtle"
                        px={0}
                        aria-label={`Abrir agendamento de ${a.cliente?.nome ?? 'cliente'} às ${hora(a.inicio)}`}
                        onClick={(evento) => {
                          evento.stopPropagation();
                          alterar({ id: String(a.id) });
                        }}
                      >
                        {a.cliente?.nome ?? 'Cliente'}
                      </Button>
                      {a.cliente && (
                        <Text size="xs" c="dimmed">
                          {telefone(a.cliente.telefone)}
                        </Text>
                      )}
                    </Table.Td>
                    <Table.Td>{a.profissional?.nome}</Table.Td>
                    <Table.Td>{nomesServicos(a)}</Table.Td>
                    <Table.Td ta="right">{dinheiro(a.total)}</Table.Td>
                    <Table.Td>
                      <StatusBadge agendamento={a} />
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
      </Card>

      <AgendamentoDrawer id={aberto} onClose={() => alterar({ id: null })} />
    </Stack>
  );
}
