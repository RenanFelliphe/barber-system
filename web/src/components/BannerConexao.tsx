import { useEffect } from 'react';
import { Alert, Button, Group, Text } from '@mantine/core';
import { IconPlugConnectedX } from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { useApiOnline, verificarConexao } from '../api/client';

/**
 * Aviso fixo quando a API não responde (D12). Testa a conexão a cada 10 s e,
 * quando ela volta, recarrega os dados da tela.
 */
export function BannerConexao() {
  const online = useApiOnline();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (online) return;
    const timer = setInterval(verificarConexao, 10_000);
    return () => clearInterval(timer);
  }, [online]);

  useEffect(() => {
    if (online) queryClient.invalidateQueries();
  }, [online, queryClient]);

  if (online) return null;

  return (
    <Alert
      color="red"
      variant="filled"
      radius={0}
      icon={<IconPlugConnectedX size={20} />}
    >
      <Group justify="space-between" wrap="nowrap">
        <Text size="sm" fw={500}>
          Sem conexão com o servidor. Nada será gravado até a conexão voltar, e
          as informações na tela podem estar desatualizadas.
        </Text>
        <Button size="xs" variant="white" color="red" onClick={verificarConexao}>
          Tentar agora
        </Button>
      </Group>
    </Alert>
  );
}
