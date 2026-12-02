import { useCallback, type ReactNode } from 'react';
import { Badge, Group, Paper, Stack, Text } from '@mantine/core';
import { modals } from '@mantine/modals';
import type { Agendamento } from '../api/types';
import { useEmpresaAtual } from '../empresa/EmpresaContext';
import { dataHora, dinheiro } from '../lib/format';
import { nomesServicos } from '../lib/status';

type Opcoes = {
  titulo: string;
  mensagem: ReactNode;
  confirmar: string;
  cor?: string;
  /** Resumo do que será afetado (cliente, horário...). */
  detalhes?: ReactNode;
  irreversivel?: boolean;
};

/**
 * Confirmação para ações que não têm volta (D10). Sempre mostra em qual
 * empresa a ação vai acontecer (D1). Resolve `true` se o atendente confirmar.
 */
export function useConfirmar() {
  const { empresa, cor: corEmpresa } = useEmpresaAtual();

  return useCallback(
    ({ titulo, mensagem, confirmar, cor = 'red', detalhes, irreversivel = true }: Opcoes) =>
      new Promise<boolean>((resolve) => {
        modals.openConfirmModal({
          title: <Text component="span" fw={600}>{titulo}</Text>,
          centered: true,
          children: (
            <Stack gap="sm">
              <Text size="sm">{mensagem}</Text>
              {detalhes && (
                <Paper withBorder p="sm" bg="gray.0">
                  {detalhes}
                </Paper>
              )}
              <Group gap={6}>
                <Badge color={corEmpresa} variant="light" style={{ textTransform: 'none' }}>
                  {empresa.nome}
                </Badge>
                {irreversivel && (
                  <Text size="xs" c="dimmed">
                    Esta ação não pode ser desfeita.
                  </Text>
                )}
              </Group>
            </Stack>
          ),
          labels: { confirm: confirmar, cancel: 'Voltar' },
          confirmProps: { color: cor, 'data-autofocus': true },
          onConfirm: () => resolve(true),
          onCancel: () => resolve(false),
          onClose: () => resolve(false),
        });
      }),
    [empresa.nome, corEmpresa],
  );
}

export function ResumoAgendamento({ agendamento }: { agendamento: Agendamento }) {
  return (
    <Stack gap={2}>
      <Text size="sm" fw={600}>
        {agendamento.cliente?.nome ?? 'Cliente removido'}
      </Text>
      <Text size="sm">
        {dataHora(agendamento.inicio)} com{' '}
        {agendamento.profissional?.nome ?? '—'}
      </Text>
      <Text size="sm" c="dimmed">
        {nomesServicos(agendamento)} · {dinheiro(agendamento.total)}
      </Text>
    </Stack>
  );
}
