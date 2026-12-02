import { useState } from 'react';
import {
  ActionIcon,
  Badge,
  Button,
  Card,
  Group,
  Modal,
  SegmentedControl,
  Stack,
  Table,
  Text,
  Title,
  Tooltip,
} from '@mantine/core';
import {
  IconPencil,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlus,
  IconTrash,
} from '@tabler/icons-react';
import { useSearchParams } from 'react-router';
import { ApiError } from '../api/client';
import { useExcluirServico, useSalvarServico, useServicos } from '../api/hooks';
import type { Servico } from '../api/types';
import { useConfirmar } from '../components/confirmar';
import { Carregando, Erro, Vazio } from '../components/Estados';
import { ServicoForm } from '../components/formularios';
import { dinheiro, duracao } from '../lib/format';

export function Servicos() {
  const [params, setParams] = useSearchParams();
  const [filtro, setFiltro] = useState<'ativos' | 'todos'>('todos');
  const servicos = useServicos(filtro === 'ativos');
  const salvar = useSalvarServico();
  const excluir = useExcluirServico();
  const confirmar = useConfirmar();

  const [editando, setEditando] = useState<Servico | null>(null);
  const criando = params.get('novo') === '1';

  const fechar = () => {
    setEditando(null);
    if (criando) setParams({}, { replace: true });
  };

  const desativar = async (s: Servico) => {
    const ok = await confirmar({
      titulo: `Desativar ${s.nome}?`,
      mensagem:
        'O serviço deixa de ser oferecido em novos agendamentos. Os já marcados e o histórico continuam com ele. Dá para reativar depois.',
      confirmar: 'Desativar',
      cor: 'orange',
      irreversivel: false,
    });
    if (ok) salvar.mutate({ id: s.id, ativo: false });
  };

  const pedirExclusao = async (s: Servico) => {
    const ok = await confirmar({
      titulo: `Excluir ${s.nome}?`,
      mensagem: 'Só é possível excluir serviços que nunca foram usados em agendamentos.',
      confirmar: 'Excluir',
    });
    if (!ok) return;
    excluir.mutate(s, {
      onError: (erro) => {
        if (erro instanceof ApiError && erro.status === 409 && s.ativo) desativar(s);
      },
    });
  };

  return (
    <Stack gap="lg">
      <Group justify="space-between">
        <Title order={2}>Serviços</Title>
        <Button leftSection={<IconPlus size={18} />} onClick={() => setParams({ novo: '1' })}>
          Novo serviço
        </Button>
      </Group>

      <SegmentedControl
        w="fit-content"
        value={filtro}
        onChange={(v) => setFiltro(v as 'ativos' | 'todos')}
        data={[
          { value: 'todos', label: 'Todos' },
          { value: 'ativos', label: 'Só ativos' },
        ]}
      />

      <Card withBorder padding={0}>
        {servicos.isPending ? (
          <Carregando />
        ) : servicos.isError ? (
          <Erro erro={servicos.error} tentarNovamente={servicos.refetch} />
        ) : !servicos.data.length ? (
          <Vazio texto="Nenhum serviço cadastrado." />
        ) : (
          <Table highlightOnHover verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Serviço</Table.Th>
                <Table.Th ta="right">Preço</Table.Th>
                <Table.Th>Duração</Table.Th>
                <Table.Th>Situação</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {servicos.data.map((s) => (
                <Table.Tr key={s.id} c={s.ativo ? undefined : 'dimmed'}>
                  <Table.Td fw={500}>{s.nome}</Table.Td>
                  <Table.Td ta="right">{dinheiro(s.preco)}</Table.Td>
                  <Table.Td>{duracao(s.duracaoMin)}</Table.Td>
                  <Table.Td>
                    <Badge color={s.ativo ? 'green' : 'gray'} variant="light">
                      {s.ativo ? 'Ativo' : 'Desativado'}
                    </Badge>
                  </Table.Td>
                  <Table.Td>
                    <Group gap={4} justify="flex-end" wrap="nowrap">
                      {s.ativo ? (
                        <Button
                          size="xs"
                          variant="subtle"
                          color="orange"
                          leftSection={<IconPlayerPause size={14} />}
                          loading={salvar.isPending && salvar.variables?.id === s.id}
                          onClick={() => desativar(s)}
                        >
                          Desativar
                        </Button>
                      ) : (
                        <Button
                          size="xs"
                          variant="subtle"
                          color="green"
                          leftSection={<IconPlayerPlay size={14} />}
                          loading={salvar.isPending && salvar.variables?.id === s.id}
                          onClick={() => salvar.mutate({ id: s.id, ativo: true })}
                        >
                          Reativar
                        </Button>
                      )}
                      <Tooltip label="Editar">
                        <ActionIcon variant="subtle" onClick={() => setEditando(s)} aria-label="Editar">
                          <IconPencil size={18} />
                        </ActionIcon>
                      </Tooltip>
                      <Tooltip label="Excluir">
                        <ActionIcon
                          variant="subtle"
                          color="red"
                          onClick={() => pedirExclusao(s)}
                          loading={excluir.isPending && excluir.variables?.id === s.id}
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
        )}
      </Card>

      <Text size="xs" c="dimmed">
        Mudar o preço não altera agendamentos já marcados: cada um guarda o valor
        combinado com o cliente.
      </Text>

      <Modal
        opened={criando || !!editando}
        onClose={fechar}
        title={editando ? 'Editar serviço' : 'Novo serviço'}
        centered
      >
        <ServicoForm
          key={editando?.id ?? 'novo'}
          servico={editando ?? undefined}
          onCancelar={fechar}
          onSalvo={fechar}
        />
      </Modal>
    </Stack>
  );
}
