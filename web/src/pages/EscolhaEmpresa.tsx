import { useState } from 'react';
import {
  Badge,
  Box,
  Button,
  Card,
  Container,
  Group,
  Modal,
  SimpleGrid,
  Stack,
  Text,
  Title,
  UnstyledButton,
} from '@mantine/core';
import { IconBuildingStore, IconClock, IconPhone, IconPlus } from '@tabler/icons-react';
import { useNavigate } from 'react-router';
import { useEmpresasAtivas } from '../api/hooks';
import type { Empresa } from '../api/types';
import { BannerConexao } from '../components/BannerConexao';
import { Carregando, Erro, Vazio } from '../components/Estados';
import { EmpresaForm } from '../components/formularios';
import { corDaEmpresa, useEmpresa } from '../empresa/EmpresaContext';
import { cnpj, telefone } from '../lib/format';

/** Primeira tela (fixa na demanda): escolher qual barbearia será operada. */
export function EscolhaEmpresa() {
  const empresas = useEmpresasAtivas();
  const { ultimaEmpresaId, selecionar } = useEmpresa();
  const navigate = useNavigate();
  const [cadastrando, setCadastrando] = useState(false);

  const entrar = (empresa: Empresa) => {
    selecionar(empresa);
    navigate('/app/dashboard');
  };

  return (
    <Box mih="100vh" bg="gray.0">
      <BannerConexao />
      <Container size="md" py={48}>
        <Stack gap="xl">
          <Stack gap={4}>
            <Text size="sm" c="dimmed">
              💈 Recepção
            </Text>
            <Title order={2}>Em qual barbearia você vai trabalhar agora?</Title>
            <Text c="dimmed">
              Tudo o que você fizer depois fica registrado na empresa escolhida.
              Para mudar, use "Trocar empresa" no fim do menu.
            </Text>
          </Stack>

          {empresas.isPending ? (
            <Carregando texto="Buscando empresas..." />
          ) : empresas.isError ? (
            <Erro erro={empresas.error} tentarNovamente={empresas.refetch} />
          ) : !empresas.data.length ? (
            <Vazio texto="Nenhuma empresa ativa cadastrada.">
              <Button onClick={() => setCadastrando(true)}>Cadastrar empresa</Button>
            </Vazio>
          ) : (
            <SimpleGrid cols={{ base: 1, sm: 2 }}>
              {empresas.data.map((empresa) => {
                const cor = corDaEmpresa(empresa.id);
                return (
                  <UnstyledButton key={empresa.id} onClick={() => entrar(empresa)}>
                    <Card
                      withBorder
                      padding="lg"
                      h="100%"
                      style={{ borderLeft: `6px solid var(--mantine-color-${cor}-6)` }}
                    >
                      <Stack gap="xs">
                        <Group justify="space-between" wrap="nowrap">
                          <Group gap="xs" wrap="nowrap">
                            <IconBuildingStore color={`var(--mantine-color-${cor}-6)`} />
                            <Text fw={700} size="lg">
                              {empresa.nome}
                            </Text>
                          </Group>
                          {ultimaEmpresaId === empresa.id && (
                            <Badge color={cor} variant="light">
                              Última usada
                            </Badge>
                          )}
                        </Group>
                        <Text size="sm" c="dimmed">
                          CNPJ {cnpj(empresa.cnpj)}
                        </Text>
                        <Group gap="lg">
                          {empresa.telefone && (
                            <Group gap={4}>
                              <IconPhone size={14} />
                              <Text size="sm">{telefone(empresa.telefone)}</Text>
                            </Group>
                          )}
                          <Group gap={4}>
                            <IconClock size={14} />
                            <Text size="sm">
                              {empresa.horaAbertura} às {empresa.horaFechamento}
                            </Text>
                          </Group>
                        </Group>
                      </Stack>
                    </Card>
                  </UnstyledButton>
                );
              })}
            </SimpleGrid>
          )}

          <Group>
            <Button
              variant="subtle"
              leftSection={<IconPlus size={16} />}
              onClick={() => setCadastrando(true)}
            >
              Cadastrar nova empresa
            </Button>
          </Group>
        </Stack>
      </Container>

      <Modal
        opened={cadastrando}
        onClose={() => setCadastrando(false)}
        title="Nova empresa"
        centered
      >
        <EmpresaForm
          onCancelar={() => setCadastrando(false)}
          onSalvo={() => setCadastrando(false)}
        />
      </Modal>
    </Box>
  );
}
