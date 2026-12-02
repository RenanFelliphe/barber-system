import type { ReactNode } from 'react';
import { Alert, Button, Center, Loader, Stack, Text } from '@mantine/core';
import { IconAlertTriangle, IconInbox } from '@tabler/icons-react';

export function Carregando({ texto = 'Carregando...' }: { texto?: string }) {
  return (
    <Center py="xl">
      <Stack align="center" gap="xs">
        <Loader size="sm" />
        <Text size="sm" c="dimmed">
          {texto}
        </Text>
      </Stack>
    </Center>
  );
}

export function Vazio({
  texto,
  children,
}: {
  texto: string;
  children?: ReactNode;
}) {
  return (
    <Center py="xl">
      <Stack align="center" gap="xs">
        <IconInbox size={32} stroke={1.5} color="var(--mantine-color-gray-5)" />
        <Text size="sm" c="dimmed" ta="center">
          {texto}
        </Text>
        {children}
      </Stack>
    </Center>
  );
}

export function Erro({
  erro,
  tentarNovamente,
}: {
  erro: unknown;
  tentarNovamente?: () => void;
}) {
  return (
    <Alert
      color="red"
      variant="light"
      icon={<IconAlertTriangle size={18} />}
      title="Não foi possível carregar"
    >
      <Stack gap="xs" align="flex-start">
        <Text size="sm">
          {erro instanceof Error ? erro.message : 'Erro desconhecido'}
        </Text>
        {tentarNovamente && (
          <Button size="xs" variant="white" color="red" onClick={tentarNovamente}>
            Tentar novamente
          </Button>
        )}
      </Stack>
    </Alert>
  );
}
