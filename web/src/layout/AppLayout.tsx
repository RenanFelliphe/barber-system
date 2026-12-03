import {
  AppShell,
  Badge,
  Box,
  Burger,
  Button,
  Group,
  Kbd,
  NavLink,
  Paper,
  ScrollArea,
  Stack,
  Text,
} from '@mantine/core';
import { useDisclosure, useHotkeys } from '@mantine/hooks';
import {
  IconArrowsExchange,
  IconBuildingStore,
  IconCalendarEvent,
  IconCalendarPlus,
  IconLayoutDashboard,
  IconList,
  IconScissors,
  IconUserPlus,
  IconUsers,
  IconUserScan,
} from '@tabler/icons-react';
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router';
import { BannerConexao } from '../components/BannerConexao';
import { useEmpresa } from '../empresa/EmpresaContext';
import { cnpj } from '../lib/format';
import styles from './AppLayout.module.css';

type Item = {
  rotulo: string;
  icone: typeof IconUsers;
  para?: string;
  filhos?: { rotulo: string; para: string; icone: typeof IconUsers }[];
};

/** Menu lateral fixo da demanda: Cliente, Profissional, Serviço e Agendamento. */
const MENU: Item[] = [
  { rotulo: 'Dashboard', icone: IconLayoutDashboard, para: '/app/dashboard' },
  {
    rotulo: 'Agendamentos',
    icone: IconCalendarEvent,
    filhos: [
      { rotulo: 'Novo agendamento', para: '/app/agendamentos/novo', icone: IconCalendarPlus },
      { rotulo: 'Agenda do dia', para: '/app/agendamentos', icone: IconList },
    ],
  },
  {
    rotulo: 'Clientes',
    icone: IconUsers,
    filhos: [
      { rotulo: 'Buscar clientes', para: '/app/clientes', icone: IconList },
      { rotulo: 'Novo cliente', para: '/app/clientes?novo=1', icone: IconUserPlus },
    ],
  },
  {
    rotulo: 'Profissionais',
    icone: IconUserScan,
    filhos: [
      { rotulo: 'Equipe', para: '/app/profissionais', icone: IconList },
      { rotulo: 'Novo profissional', para: '/app/profissionais?novo=1', icone: IconUserPlus },
    ],
  },
  {
    rotulo: 'Serviços',
    icone: IconScissors,
    filhos: [
      { rotulo: 'Lista de serviços', para: '/app/servicos', icone: IconList },
      { rotulo: 'Novo serviço', para: '/app/servicos?novo=1', icone: IconScissors },
    ],
  },
];

export function AppLayout() {
  const { empresa, cor, sair } = useEmpresa();
  const [aberto, { toggle, close }] = useDisclosure();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();

  // Atalho N: novo agendamento de qualquer tela (ignorado enquanto digita).
  useHotkeys([['n', () => navigate('/app/agendamentos/novo')]]);

  // Sem empresa escolhida, volta para a tela de escolha.
  if (!empresa) return <Navigate to="/" replace />;

  const atual = pathname + search;
  const ativo = (para: string) =>
    para.includes('?') ? atual === para : pathname === para && !search.includes('novo=');

  const trocarEmpresa = () => {
    sair();
    navigate('/');
  };

  return (
    <AppShell
      header={{ height: 60 }}
      navbar={{ width: 260, breakpoint: 'sm', collapsed: { mobile: !aberto } }}
      padding="lg"
    >
      <AppShell.Header
        className={styles.header}
        style={{ borderTop: `4px solid var(--mantine-color-${cor}-6)` }}
      >
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Group gap="sm" wrap="nowrap">
            <Burger
              opened={aberto}
              onClick={toggle}
              hiddenFrom="sm"
              size="sm"
              color="currentColor"
              aria-label={aberto ? 'Fechar menu' : 'Abrir menu'}
            />
            <Text fw={700} visibleFrom="xs">
              💈 Recepção
            </Text>
            <Badge
              size="lg"
              color={cor}
              variant="light"
              leftSection={<IconBuildingStore size={14} />}
              style={{ textTransform: 'none' }}
            >
              {empresa.nome}
            </Badge>
          </Group>
          <Button
            component={Link}
            className={styles.agendar}
            to="/app/agendamentos/novo"
            leftSection={<IconCalendarPlus size={18} />}
            rightSection={<Kbd size="xs">N</Kbd>}
          >
            Novo agendamento
          </Button>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="sm" className={styles.navbar}>
        <AppShell.Section>
          <Paper
            p="sm"
            mb="sm"
            radius="md"
            className={styles.empresa}
            style={{ borderLeft: `4px solid var(--mantine-color-${cor}-6)` }}
          >
            <Text size="xs" className={styles.empresaDetalhe}>
              Você está operando
            </Text>
            <Text fw={700} lh={1.2}>
              {empresa.nome}
            </Text>
            <Text size="xs" className={styles.empresaDetalhe}>
              CNPJ {cnpj(empresa.cnpj)} · {empresa.horaAbertura}–{empresa.horaFechamento}
            </Text>
          </Paper>
        </AppShell.Section>

        <AppShell.Section grow component={ScrollArea}>
          <Stack gap={2}>
            {MENU.map((item) =>
              item.filhos ? (
                <NavLink
                  className={styles.link}
                  key={item.rotulo}
                  label={item.rotulo}
                  leftSection={<item.icone size={18} />}
                  defaultOpened
                  childrenOffset={20}
                >
                  {item.filhos.map((filho) => (
                    <NavLink
                      className={styles.link}
                      key={filho.para}
                      component={Link}
                      to={filho.para}
                      label={filho.rotulo}
                      leftSection={<filho.icone size={16} />}
                      active={ativo(filho.para)}
                      onClick={close}
                    />
                  ))}
                </NavLink>
              ) : (
                <NavLink
                  className={styles.link}
                  key={item.rotulo}
                  component={Link}
                  to={item.para!}
                  label={item.rotulo}
                  leftSection={<item.icone size={18} />}
                  active={ativo(item.para!)}
                  onClick={close}
                />
              ),
            )}
          </Stack>
        </AppShell.Section>

        <AppShell.Section>
          <Button
            fullWidth
            className={styles.trocar}
            leftSection={<IconArrowsExchange size={18} />}
            onClick={trocarEmpresa}
          >
            Trocar empresa
          </Button>
        </AppShell.Section>
      </AppShell.Navbar>

      <AppShell.Main>
        <Box mx="-lg" mt="-lg" mb="lg">
          <BannerConexao />
        </Box>
        <Outlet />
      </AppShell.Main>
    </AppShell>
  );
}
