import { useState } from 'react';
import {
  ActionIcon,
  Button,
  Card,
  Drawer,
  Group,
  Loader,
  Modal,
  Paper,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
  Tooltip,
} from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import {
  IconCalendarPlus,
  IconHistory,
  IconPencil,
  IconSearch,
  IconTrash,
  IconUserPlus,
} from '@tabler/icons-react';
import { Link, useSearchParams } from 'react-router';
import { useClientes, useExcluirCliente, useHistoricoCliente } from '../api/hooks';
import type { Cliente } from '../api/types';
import { useConfirmar } from '../components/confirmar';
import { Carregando, Erro, Vazio } from '../components/Estados';
import { ClienteForm } from '../components/formularios';
import { StatusBadge } from '../components/StatusBadge';
import { dataCompleta, dataHora, dinheiro, telefone } from '../lib/format';
import { nomesServicos } from '../lib/status';

export function Clientes() {
  const [params, setParams] = useSearchParams();
  const [busca, setBusca] = useState('');
  const [termo] = useDebouncedValue(busca.trim(), 300);
  const aguardandoTermo = busca.trim() !== termo;
  const clientes = useClientes(termo, !aguardandoTermo);
  const excluir = useExcluirCliente();
  const confirmar = useConfirmar();

  const [editando, setEditando] = useState<Cliente | null>(null);
  const [historico, setHistorico] = useState<Cliente | null>(null);
  const criando = params.get('novo') === '1';

  const fecharFormulario = () => {
    setEditando(null);
    if (criando) setParams({}, { replace: true });
  };

  const pedirExclusao = async (cliente: Cliente) => {
    const ok = await confirmar({
      titulo: 'Excluir cliente?',
      mensagem:
        'Só é possível excluir clientes que nunca tiveram agendamentos. Quem já tem histórico fica guardado.',
      confirmar: 'Excluir cliente',
      detalhes: (
        <Text size="sm">
          <b>{cliente.nome}</b> · {telefone(cliente.telefone)}
        </Text>
      ),
    });
    if (ok) excluir.mutate(cliente);
  };

  return (
    <Stack gap="lg">
      <Group justify="space-between">
        <Title order={2}>Clientes</Title>
        <Button
          leftSection={<IconUserPlus size={18} />}
          onClick={() => setParams({ novo: '1' })}
        >
          Novo cliente
        </Button>
      </Group>

      <TextInput
        size="md"
        autoFocus
        placeholder="Buscar por parte do nome ou do telefone"
        leftSection={<IconSearch size={18} />}
        rightSection={aguardandoTermo || clientes.isFetching ? <Loader size="xs" /> : null}
        value={busca}
        onChange={(e) => setBusca(e.currentTarget.value)}
      />

      <Card withBorder padding={0}>
        {aguardandoTermo || clientes.isPending ? (
          <Carregando />
        ) : clientes.isError ? (
          <Erro erro={clientes.error} tentarNovamente={clientes.refetch} />
        ) : !clientes.data.length ? (
          <Vazio texto={termo ? `Nenhum cliente encontrado para "${termo}".` : 'Nenhum cliente cadastrado.'}>
            <Button variant="light" onClick={() => setParams({ novo: '1' })}>
              Cadastrar cliente
            </Button>
          </Vazio>
        ) : (
          <Table.ScrollContainer minWidth={640}>
            <Table highlightOnHover verticalSpacing="sm">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Nome</Table.Th>
                  <Table.Th>Telefone</Table.Th>
                  <Table.Th>Cliente desde</Table.Th>
                  <Table.Th />
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {clientes.data.map((c) => (
                  <Table.Tr key={c.id}>
                    <Table.Td fw={500}>{c.nome}</Table.Td>
                    <Table.Td>{telefone(c.telefone)}</Table.Td>
                    <Table.Td>{dataCompleta(c.criadoEm)}</Table.Td>
                    <Table.Td>
                      <Group gap={4} justify="flex-end" wrap="nowrap">
                        <Button
                          size="xs"
                          variant="light"
                          component={Link}
                          to={`/app/agendamentos/novo?clienteId=${c.id}`}
                          leftSection={<IconCalendarPlus size={14} />}
                        >
                          Agendar
                        </Button>
                        <Tooltip label="Histórico">
                          <ActionIcon variant="subtle" onClick={() => setHistorico(c)} aria-label="Histórico">
                            <IconHistory size={18} />
                          </ActionIcon>
                        </Tooltip>
                        <Tooltip label="Editar">
                          <ActionIcon variant="subtle" onClick={() => setEditando(c)} aria-label="Editar">
                            <IconPencil size={18} />
                          </ActionIcon>
                        </Tooltip>
                        <Tooltip label="Excluir">
                          <ActionIcon
                            variant="subtle"
                            color="red"
                            onClick={() => pedirExclusao(c)}
                            loading={excluir.isPending && excluir.variables?.id === c.id}
                            aria-label="Excluir"
                          >
                            <IconTrash size={18} />
                          </ActionIcon>
                        </Tooltip>
                      </Group>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
        {termo && clientes.data?.length === 20 && (
          <Text size="xs" c="dimmed" p="sm">
            Mostrando os 20 primeiros. Digite mais para refinar a busca.
          </Text>
        )}
      </Card>

      <Modal
        opened={criando || !!editando}
        onClose={fecharFormulario}
        title={editando ? 'Editar cliente' : 'Novo cliente'}
        centered
      >
        <ClienteForm
          key={editando?.id ?? 'novo'}
          cliente={editando ?? undefined}
          onCancelar={fecharFormulario}
          onSalvo={fecharFormulario}
        />
      </Modal>

      <Drawer
        opened={!!historico}
        onClose={() => setHistorico(null)}
        position="right"
        size="md"
        title={<Text component="span" fw={600}>Histórico de {historico?.nome}</Text>}
      >
        {historico && <Historico cliente={historico} />}
      </Drawer>
    </Stack>
  );
}

function Historico({ cliente }: { cliente: Cliente }) {
  const historico = useHistoricoCliente(cliente.id);

  if (historico.isPending) return <Carregando />;
  if (historico.isError) return <Erro erro={historico.error} tentarNovamente={historico.refetch} />;

  return (
    <Stack gap="sm">
      <Button
        component={Link}
        to={`/app/agendamentos/novo?clienteId=${cliente.id}`}
        leftSection={<IconCalendarPlus size={16} />}
      >
        Agendar para {cliente.nome.split(' ')[0]}
      </Button>
      {!historico.data.length ? (
        <Vazio texto="Nenhum agendamento ainda." />
      ) : (
        historico.data.map((a) => (
          <Paper key={a.id} withBorder p="sm">
            <Group justify="space-between" align="flex-start">
              <Stack gap={0}>
                <Text fw={600} size="sm">
                  {dataHora(a.inicio)}
                </Text>
                <Text size="sm">{nomesServicos(a)}</Text>
                <Text size="xs" c="dimmed">
                  com {a.profissional?.nome} · {dinheiro(a.total)}
                </Text>
              </Stack>
              <StatusBadge agendamento={a} />
            </Group>
          </Paper>
        ))
      )}
      {historico.data.length === 20 && (
        <Text size="xs" c="dimmed">
          Mostrando os 20 mais recentes.
        </Text>
      )}
    </Stack>
  );
}
