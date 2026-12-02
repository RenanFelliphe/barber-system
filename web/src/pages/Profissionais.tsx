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
  IconTrash,
  IconUserPlus,
} from '@tabler/icons-react';
import { useSearchParams } from 'react-router';
import { ApiError } from '../api/client';
import {
  useExcluirProfissional,
  useProfissionais,
  useSalvarProfissional,
} from '../api/hooks';
import type { Profissional } from '../api/types';
import { useConfirmar } from '../components/confirmar';
import { Carregando, Erro, Vazio } from '../components/Estados';
import { ProfissionalForm } from '../components/formularios';

/**
 * Quem sai da barbearia é desativado (D5): some das opções de novos
 * agendamentos e continua no histórico. Excluir só vale para quem nunca atendeu.
 */
export function Profissionais() {
  const [params, setParams] = useSearchParams();
  const [filtro, setFiltro] = useState<'ativos' | 'todos'>('ativos');
  const profissionais = useProfissionais(filtro === 'ativos');
  const salvar = useSalvarProfissional();
  const excluir = useExcluirProfissional();
  const confirmar = useConfirmar();

  const [editando, setEditando] = useState<Profissional | null>(null);
  const criando = params.get('novo') === '1';

  const fechar = () => {
    setEditando(null);
    if (criando) setParams({}, { replace: true });
  };

  const desativar = async (p: Profissional) => {
    const ok = await confirmar({
      titulo: `Desativar ${p.nome}?`,
      mensagem:
        'Ele deixa de aparecer para novos agendamentos e continua no histórico. Agendamentos já marcados com ele não mudam: remarque-os se necessário. Dá para reativar depois.',
      confirmar: 'Desativar',
      cor: 'orange',
      irreversivel: false,
    });
    if (ok) salvar.mutate({ id: p.id, ativo: false });
  };

  const pedirExclusao = async (p: Profissional) => {
    const ok = await confirmar({
      titulo: `Excluir ${p.nome}?`,
      mensagem: 'Só é possível excluir quem nunca teve agendamentos.',
      confirmar: 'Excluir',
    });
    if (!ok) return;
    excluir.mutate(p, {
      onError: (erro) => {
        // Tem histórico: o caminho certo é desativar.
        if (erro instanceof ApiError && erro.status === 409 && p.ativo) desativar(p);
      },
    });
  };

  return (
    <Stack gap="lg">
      <Group justify="space-between">
        <Title order={2}>Profissionais</Title>
        <Button leftSection={<IconUserPlus size={18} />} onClick={() => setParams({ novo: '1' })}>
          Novo profissional
        </Button>
      </Group>

      <SegmentedControl
        w="fit-content"
        value={filtro}
        onChange={(v) => setFiltro(v as 'ativos' | 'todos')}
        data={[
          { value: 'ativos', label: 'Ativos' },
          { value: 'todos', label: 'Todos (inclui inativos)' },
        ]}
      />

      <Card withBorder padding={0}>
        {profissionais.isPending ? (
          <Carregando />
        ) : profissionais.isError ? (
          <Erro erro={profissionais.error} tentarNovamente={profissionais.refetch} />
        ) : !profissionais.data.length ? (
          <Vazio texto="Nenhum profissional cadastrado." />
        ) : (
          <Table highlightOnHover verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Nome</Table.Th>
                <Table.Th>Situação</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {profissionais.data.map((p) => (
                <Table.Tr key={p.id} c={p.ativo ? undefined : 'dimmed'}>
                  <Table.Td fw={500}>{p.nome}</Table.Td>
                  <Table.Td>
                    <Badge color={p.ativo ? 'green' : 'gray'} variant="light">
                      {p.ativo ? 'Ativo' : 'Inativo'}
                    </Badge>
                  </Table.Td>
                  <Table.Td>
                    <Group gap={4} justify="flex-end" wrap="nowrap">
                      {p.ativo ? (
                        <Button
                          size="xs"
                          variant="subtle"
                          color="orange"
                          leftSection={<IconPlayerPause size={14} />}
                          loading={salvar.isPending && salvar.variables?.id === p.id}
                          onClick={() => desativar(p)}
                        >
                          Desativar
                        </Button>
                      ) : (
                        <Button
                          size="xs"
                          variant="subtle"
                          color="green"
                          leftSection={<IconPlayerPlay size={14} />}
                          loading={salvar.isPending && salvar.variables?.id === p.id}
                          onClick={() => salvar.mutate({ id: p.id, ativo: true })}
                        >
                          Reativar
                        </Button>
                      )}
                      <Tooltip label="Editar">
                        <ActionIcon variant="subtle" onClick={() => setEditando(p)} aria-label="Editar">
                          <IconPencil size={18} />
                        </ActionIcon>
                      </Tooltip>
                      <Tooltip label="Excluir">
                        <ActionIcon
                          variant="subtle"
                          color="red"
                          onClick={() => pedirExclusao(p)}
                          loading={excluir.isPending && excluir.variables?.id === p.id}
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
        Quem saiu da barbearia deve ser desativado, não excluído: o histórico de
        atendimentos continua disponível.
      </Text>

      <Modal
        opened={criando || !!editando}
        onClose={fechar}
        title={editando ? 'Editar profissional' : 'Novo profissional'}
        centered
      >
        <ProfissionalForm
          key={editando?.id ?? 'novo'}
          profissional={editando ?? undefined}
          onCancelar={fechar}
          onSalvo={fechar}
        />
      </Modal>
    </Stack>
  );
}
