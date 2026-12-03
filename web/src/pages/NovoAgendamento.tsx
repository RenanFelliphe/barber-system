import { useEffect, useState, type ReactNode } from 'react';
import {
  Badge,
  Button,
  Card,
  Chip,
  Divider,
  Grid,
  Group,
  Loader,
  Paper,
  ScrollArea,
  Select,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
  Title,
  UnstyledButton,
} from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { IconCheck, IconSearch, IconUserPlus, IconX } from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router';
import {
  useCliente,
  useClientes,
  useCriarAgendamento,
  useProfissionais,
  useServicos,
} from '../api/hooks';
import type { Cliente } from '../api/types';
import { ClienteForm } from '../components/formularios';
import { Carregando, Erro, Vazio } from '../components/Estados';
import { SeletorHorario, type HorarioEscolhido } from '../components/SeletorHorario';
import { useEmpresaAtual } from '../empresa/EmpresaContext';
import {
  dinheiro,
  duracao,
  hojeISO,
  hora,
  rotuloDia,
  somarDias,
  somenteDigitos,
  telefone,
} from '../lib/format';
import { notificarSucesso } from '../lib/notificar';

/**
 * Marcar horário com o cliente na linha (D8, D9): tudo numa tela, em 4 passos
 * (cliente → serviços → horário livre → confirmar), sem trocar de página nem
 * para cadastrar cliente novo.
 */
export function NovoAgendamento() {
  const { empresa, cor } = useEmpresaAtual();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [servicoIds, setServicoIds] = useState<number[]>([]);
  const [data, setData] = useState(hojeISO());
  const [profissionalId, setProfissionalId] = useState<number | null>(null);
  const [horario, setHorario] = useState<HorarioEscolhido | null>(null);

  const servicos = useServicos(true);
  const profissionais = useProfissionais(true);
  const criar = useCriarAgendamento();

  // Vindo de "Agendar" na tela de clientes, o cliente já chega escolhido.
  const clienteDaUrl = useCliente(params.get('clienteId') ? Number(params.get('clienteId')) : null);
  useEffect(() => {
    if (clienteDaUrl.data) setCliente(clienteDaUrl.data);
  }, [clienteDaUrl.data]);

  const escolhidos = (servicos.data ?? []).filter((s) => servicoIds.includes(s.id));
  const precoTotal = escolhidos.reduce((soma, s) => soma + s.preco, 0);
  const duracaoTotal = escolhidos.reduce((soma, s) => soma + s.duracaoMin, 0);
  const profissional = profissionais.data?.find((p) => p.id === horario?.profissionalId);

  const faltando = [
    !cliente && 'o cliente',
    !servicoIds.length && 'os serviços',
    !horario && 'o horário',
  ].filter(Boolean);

  const confirmar = () => {
    if (!cliente || !horario || !servicoIds.length) return;
    criar.mutate(
      {
        clienteId: cliente.id,
        profissionalId: horario.profissionalId,
        inicio: horario.inicio,
        servicoIds,
      },
      {
        onSuccess: (a) => {
          notificarSucesso(
            `Agendado: ${a.cliente?.nome} ${rotuloDia(data).toLowerCase()} às ${hora(a.inicio)} com ${a.profissional?.nome}`,
          );
          navigate(`/app/agendamentos?data=${data}&id=${a.id}`);
        },
        onError: () => {
          // Provavelmente alguém pegou o horário: mostra os livres de novo.
          setHorario(null);
          queryClient.invalidateQueries({ queryKey: ['horarios'] });
        },
      },
    );
  };

  return (
    <Stack gap="lg">
      <Title order={2}>Novo agendamento</Title>

      <Grid gap="lg">
        <Grid.Col span={{ base: 12, md: 8 }}>
          <Stack gap="lg">
            <Passo numero={1} titulo="Cliente" feito={!!cliente}>
              {clienteDaUrl.isLoading ? (
                <Carregando />
              ) : (
                <EscolherCliente
                  cliente={cliente}
                  onChange={(novo) => {
                    setCliente(novo);
                    setHorario(null);
                  }}
                />
              )}
            </Passo>

            <Passo numero={2} titulo="Serviços" feito={servicoIds.length > 0}>
              {servicos.isPending ? (
                <Carregando />
              ) : servicos.isError ? (
                <Erro erro={servicos.error} tentarNovamente={servicos.refetch} />
              ) : !servicos.data.length ? (
                <Vazio texto="Nenhum serviço ativo. Cadastre em Serviços." />
              ) : (
                <Stack gap="sm">
                  <Chip.Group
                    multiple
                    value={servicoIds.map(String)}
                    onChange={(v) => {
                      setServicoIds(v.map(Number));
                      setHorario(null);
                    }}
                  >
                    <Group gap="xs">
                      {servicos.data.map((s) => (
                        <Chip key={s.id} value={String(s.id)} size="md">
                          {s.nome} · {dinheiro(s.preco)} · {duracao(s.duracaoMin)}
                        </Chip>
                      ))}
                    </Group>
                  </Chip.Group>
                  {servicoIds.length > 0 && (
                    <Text size="sm" c="dimmed">
                      Total: <b>{dinheiro(precoTotal)}</b> · {duracao(duracaoTotal)}
                    </Text>
                  )}
                </Stack>
              )}
            </Passo>

            <Passo numero={3} titulo="Dia, profissional e horário" feito={!!horario}>
              <Stack gap="md">
                <Group align="flex-end" gap="sm">
                  <TextInput
                    type="date"
                    label="Dia"
                    min={hojeISO()}
                    value={data}
                    onChange={(e) => {
                      if (!e.currentTarget.value) return;
                      setData(e.currentTarget.value);
                      setHorario(null);
                    }}
                  />
                  {[0, 1, 2].map((dias) => {
                    const dia = somarDias(hojeISO(), dias);
                    return (
                      <Button
                        key={dias}
                        variant={data === dia ? 'light' : 'default'}
                        onClick={() => {
                          setData(dia);
                          setHorario(null);
                        }}
                      >
                        {rotuloDia(dia)}
                      </Button>
                    );
                  })}
                  <Select
                    label="Profissional"
                    placeholder="Qualquer profissional"
                    clearable
                    w={220}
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
                <SeletorHorario
                  data={data}
                  servicoIds={servicoIds}
                  profissionalId={profissionalId}
                  clienteId={cliente?.id}
                  valor={horario}
                  onChange={setHorario}
                />
              </Stack>
            </Passo>
          </Stack>
        </Grid.Col>

        <Grid.Col span={{ base: 12, md: 4 }}>
          <Card
            withBorder
            padding="lg"
            bg="indigo.0"
            style={{ position: 'sticky', top: 'var(--mantine-spacing-lg)', borderColor: 'var(--mantine-color-indigo-2)' }}
          >
            <Stack gap="sm">
              <Group justify="space-between">
                <Title order={4}>4. Confirmar</Title>
                <Badge color={cor} variant="light" style={{ textTransform: 'none' }}>
                  {empresa.nome}
                </Badge>
              </Group>
              <Linha rotulo="Cliente">
                {cliente ? `${cliente.nome} · ${telefone(cliente.telefone)}` : '—'}
              </Linha>
              <Linha rotulo="Serviços">
                {escolhidos.length ? escolhidos.map((s) => s.nome).join(' + ') : '—'}
              </Linha>
              <Linha rotulo="Quando">
                {horario
                  ? `${rotuloDia(data)} (${data.split('-').reverse().slice(0, 2).join('/')}) às ${hora(horario.inicio)}`
                  : '—'}
              </Linha>
              <Linha rotulo="Profissional">{profissional?.nome ?? '—'}</Linha>
              <Divider />
              <Group justify="space-between">
                <Text fw={600}>Total</Text>
                <Text fw={700} size="lg">
                  {dinheiro(precoTotal)}
                </Text>
              </Group>
              <Button
                size="md"
                fullWidth
                leftSection={<IconCheck size={18} />}
                disabled={faltando.length > 0}
                loading={criar.isPending}
                onClick={confirmar}
              >
                Confirmar agendamento
              </Button>
              {faltando.length > 0 && (
                <Text size="xs" c="dimmed" ta="center">
                  Falta escolher {faltando.join(', ')}.
                </Text>
              )}
            </Stack>
          </Card>
        </Grid.Col>
      </Grid>
    </Stack>
  );
}

function Passo({
  numero,
  titulo,
  feito,
  children,
}: {
  numero: number;
  titulo: string;
  feito: boolean;
  children: ReactNode;
}) {
  return (
    <Card withBorder padding="lg">
      <Stack gap="md">
        <Group gap="sm">
          <ThemeIcon radius="xl" color={feito ? 'green' : 'gray'} variant={feito ? 'filled' : 'light'}>
            {feito ? <IconCheck size={16} /> : <Text size="sm" fw={700}>{numero}</Text>}
          </ThemeIcon>
          <Title order={4}>{titulo}</Title>
        </Group>
        {children}
      </Stack>
    </Card>
  );
}

function Linha({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <Stack gap={0}>
      <Text size="xs" c="dimmed">
        {rotulo}
      </Text>
      <Text size="sm" fw={500}>
        {children}
      </Text>
    </Stack>
  );
}

/** Lista clientes ao focar e filtra por nome ou telefone conforme a digitação. */
function EscolherCliente({
  cliente,
  onChange,
}: {
  cliente: Cliente | null;
  onChange: (cliente: Cliente | null) => void;
}) {
  const [busca, setBusca] = useState('');
  const [termo] = useDebouncedValue(busca.trim(), 300);
  const [cadastrando, setCadastrando] = useState(false);
  const [listaAberta, setListaAberta] = useState(false);
  const aguardandoTermo = busca.trim() !== termo;
  const consultar = listaAberta && !aguardandoTermo && !cliente && !cadastrando;
  const resultados = useClientes(termo, consultar);

  const escolher = (escolhido: Cliente) => {
    setBusca('');
    setListaAberta(false);
    onChange(escolhido);
  };

  if (cliente) {
    return (
      <Paper withBorder p="sm" bg="green.0">
        <Group justify="space-between">
          <Stack gap={0}>
            <Text fw={600}>{cliente.nome}</Text>
            <Text size="sm" c="dimmed">
              {telefone(cliente.telefone)}
            </Text>
          </Stack>
          <Button
            variant="subtle"
            leftSection={<IconX size={14} />}
            onClick={() => {
              setBusca('');
              setListaAberta(false);
              onChange(null);
            }}
          >
            Trocar
          </Button>
        </Group>
      </Paper>
    );
  }

  if (cadastrando) {
    const digitos = somenteDigitos(busca);
    const ehTelefone = digitos.length >= 8 && digitos.length === busca.replace(/[\s()-]/g, '').length;
    return (
      <Paper withBorder p="md">
        <Text size="sm" fw={600} mb="xs">
          Cadastrar cliente novo
        </Text>
        <ClienteForm
          inicial={ehTelefone ? { telefone: digitos } : { nome: busca.trim() }}
          onCancelar={() => setCadastrando(false)}
          onSalvo={(novo) => {
            setCadastrando(false);
            escolher(novo);
          }}
        />
      </Paper>
    );
  }

  const lista = consultar ? (resultados.data ?? []) : [];
  const carregando = listaAberta && (aguardandoTermo || resultados.isPending);
  const semResultados = consultar && resultados.isSuccess && !lista.length;

  return (
    <Stack
      gap="xs"
      onBlur={(evento) => {
        if (!evento.currentTarget.contains(evento.relatedTarget)) {
          setListaAberta(false);
        }
      }}
    >
      <TextInput
        size="md"
        aria-label="Buscar cliente"
        placeholder="Digite parte do nome ou do telefone"
        leftSection={<IconSearch size={18} />}
        rightSection={carregando ? <Loader size="xs" aria-label="Buscando clientes" /> : null}
        value={busca}
        onFocus={() => setListaAberta(true)}
        onClick={() => setListaAberta(true)}
        onChange={(e) => {
          setBusca(e.currentTarget.value);
          setListaAberta(true);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setListaAberta(false);
          if (e.key === 'Enter' && lista[0]) escolher(lista[0]);
        }}
      />

      {consultar && resultados.isError && (
        <Erro erro={resultados.error} tentarNovamente={resultados.refetch} />
      )}

      {lista.length > 0 && (
        <ScrollArea.Autosize mah={260} offsetScrollbars aria-label="Clientes disponíveis">
          <Stack gap="xs">
            {lista.map((c) => (
              <UnstyledButton
                key={c.id}
                onMouseDown={(evento) => evento.preventDefault()}
                onClick={() => escolher(c)}
              >
                <Paper withBorder p="xs" px="sm">
                  <Group justify="space-between">
                    <Text fw={500}>{c.nome}</Text>
                    <Text size="sm" c="dimmed">{telefone(c.telefone)}</Text>
                  </Group>
                </Paper>
              </UnstyledButton>
            ))}
          </Stack>
        </ScrollArea.Autosize>
      )}

      {semResultados && (
        <Text size="sm" c="dimmed" role="status">
          {termo ? `Nenhum cliente encontrado para "${termo}".` : 'Nenhum cliente cadastrado.'}
        </Text>
      )}

      <Group>
        <Button
          variant={semResultados ? 'filled' : 'subtle'}
          leftSection={<IconUserPlus size={16} />}
          onClick={() => setCadastrando(true)}
        >
          {busca.trim() ? `Cadastrar "${busca.trim()}" como cliente novo` : 'Cliente novo'}
        </Button>
      </Group>
    </Stack>
  );
}
