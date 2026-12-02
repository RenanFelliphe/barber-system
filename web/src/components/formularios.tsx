import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Button,
  Group,
  NumberInput,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import {
  useCriarEmpresa,
  useSalvarCliente,
  useSalvarProfissional,
  useSalvarServico,
} from '../api/hooks';
import type { Cliente, Empresa, Profissional, Servico } from '../api/types';
import { somenteDigitos, telefone } from '../lib/format';

/** Validações espelham as da API, para o atendente ver o erro antes de enviar. */

const campoTelefone = z
  .string()
  .refine(
    (v) => /^\d{10,11}$/.test(somenteDigitos(v)),
    'Informe DDD + número (10 ou 11 dígitos)',
  );

function Botoes({
  salvando,
  rotulo,
  onCancelar,
}: {
  salvando: boolean;
  rotulo: string;
  onCancelar?: () => void;
}) {
  return (
    <Group justify="flex-end" mt="xs">
      {onCancelar && (
        <Button variant="default" onClick={onCancelar} disabled={salvando}>
          Cancelar
        </Button>
      )}
      <Button type="submit" loading={salvando}>
        {rotulo}
      </Button>
    </Group>
  );
}

// ---------------------------------------------------------------------------

const clienteSchema = z.object({
  nome: z.string().trim().min(1, 'Informe o nome'),
  telefone: campoTelefone,
});

export function ClienteForm({
  cliente,
  inicial,
  onSalvo,
  onCancelar,
}: {
  cliente?: Cliente;
  inicial?: { nome?: string; telefone?: string };
  onSalvo?: (cliente: Cliente) => void;
  onCancelar?: () => void;
}) {
  const salvar = useSalvarCliente();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(clienteSchema),
    defaultValues: {
      nome: cliente?.nome ?? inicial?.nome ?? '',
      telefone: telefone(cliente?.telefone ?? inicial?.telefone ?? ''),
    },
  });

  const enviar = handleSubmit((dados) =>
    salvar.mutate(
      {
        id: cliente?.id,
        nome: dados.nome.trim(),
        telefone: somenteDigitos(dados.telefone),
      },
      { onSuccess: onSalvo },
    ),
  );

  return (
    <form onSubmit={enviar} noValidate>
      <Stack gap="sm">
        <TextInput
          label="Nome"
          data-autofocus
          {...register('nome')}
          error={errors.nome?.message}
        />
        <Controller
          name="telefone"
          control={control}
          render={({ field }) => (
            <TextInput
              label="Telefone com DDD"
              placeholder="(11) 99999-9999"
              inputMode="tel"
              value={field.value}
              onChange={(e) => field.onChange(telefone(e.currentTarget.value))}
              onBlur={field.onBlur}
              error={errors.telefone?.message}
            />
          )}
        />
        <Botoes
          salvando={salvar.isPending}
          rotulo={cliente ? 'Salvar alterações' : 'Cadastrar cliente'}
          onCancelar={onCancelar}
        />
      </Stack>
    </form>
  );
}

// ---------------------------------------------------------------------------

const profissionalSchema = z.object({
  nome: z.string().trim().min(1, 'Informe o nome'),
});

export function ProfissionalForm({
  profissional,
  onSalvo,
  onCancelar,
}: {
  profissional?: Profissional;
  onSalvo?: () => void;
  onCancelar?: () => void;
}) {
  const salvar = useSalvarProfissional();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(profissionalSchema),
    defaultValues: { nome: profissional?.nome ?? '' },
  });

  const enviar = handleSubmit((dados) =>
    salvar.mutate(
      { id: profissional?.id, nome: dados.nome.trim() },
      { onSuccess: () => onSalvo?.() },
    ),
  );

  return (
    <form onSubmit={enviar} noValidate>
      <Stack gap="sm">
        <TextInput
          label="Nome"
          data-autofocus
          {...register('nome')}
          error={errors.nome?.message}
        />
        <Botoes
          salvando={salvar.isPending}
          rotulo={profissional ? 'Salvar alterações' : 'Cadastrar profissional'}
          onCancelar={onCancelar}
        />
      </Stack>
    </form>
  );
}

// ---------------------------------------------------------------------------

const servicoSchema = z.object({
  nome: z.string().trim().min(1, 'Informe o nome'),
  preco: z
    .number({ error: 'Informe o preço' })
    .positive('O preço deve ser maior que zero'),
  duracaoMin: z
    .number({ error: 'Informe a duração' })
    .int('Use minutos inteiros')
    .min(5, 'Mínimo de 5 minutos'),
});

export function ServicoForm({
  servico,
  onSalvo,
  onCancelar,
}: {
  servico?: Servico;
  onSalvo?: () => void;
  onCancelar?: () => void;
}) {
  const salvar = useSalvarServico();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof servicoSchema>>({
    resolver: zodResolver(servicoSchema),
    defaultValues: {
      nome: servico?.nome ?? '',
      preco: servico?.preco,
      duracaoMin: servico?.duracaoMin ?? 30,
    },
  });

  const enviar = handleSubmit((dados) =>
    salvar.mutate(
      { id: servico?.id, ...dados, nome: dados.nome.trim() },
      { onSuccess: () => onSalvo?.() },
    ),
  );

  return (
    <form onSubmit={enviar} noValidate>
      <Stack gap="sm">
        <TextInput
          label="Nome"
          data-autofocus
          {...register('nome')}
          error={errors.nome?.message}
        />
        <SimpleGrid cols={2}>
          <Controller
            name="preco"
            control={control}
            render={({ field }) => (
              <NumberInput
                label="Preço"
                prefix="R$ "
                decimalScale={2}
                fixedDecimalScale
                decimalSeparator=","
                thousandSeparator="."
                min={0}
                value={field.value ?? ''}
                onChange={(v) =>
                  field.onChange(typeof v === 'number' ? v : undefined)
                }
                onBlur={field.onBlur}
                error={errors.preco?.message}
              />
            )}
          />
          <Controller
            name="duracaoMin"
            control={control}
            render={({ field }) => (
              <NumberInput
                label="Duração (minutos)"
                min={5}
                step={5}
                allowDecimal={false}
                value={field.value ?? ''}
                onChange={(v) =>
                  field.onChange(typeof v === 'number' ? v : undefined)
                }
                onBlur={field.onBlur}
                error={errors.duracaoMin?.message}
              />
            )}
          />
        </SimpleGrid>
        {servico && (
          <Text size="xs" c="dimmed">
            Mudar o preço não altera agendamentos já marcados: eles mantêm o
            valor combinado com o cliente.
          </Text>
        )}
        <Botoes
          salvando={salvar.isPending}
          rotulo={servico ? 'Salvar alterações' : 'Cadastrar serviço'}
          onCancelar={onCancelar}
        />
      </Stack>
    </form>
  );
}

// ---------------------------------------------------------------------------

const empresaSchema = z
  .object({
    nome: z.string().trim().min(1, 'Informe o nome'),
    cnpj: z
      .string()
      .refine(
        (v) => /^[A-Z0-9]{12}\d{2}$/.test(v.replace(/[./-]/g, '').toUpperCase()),
        'CNPJ deve ter 14 caracteres (12 letras ou números + 2 dígitos)',
      ),
    telefone: z
      .string()
      .refine(
        (v) => !v || /^\d{10,11}$/.test(somenteDigitos(v)),
        'Informe DDD + número',
      ),
    horaAbertura: z.string().regex(/^\d{2}:\d{2}$/, 'Informe a hora'),
    horaFechamento: z.string().regex(/^\d{2}:\d{2}$/, 'Informe a hora'),
  })
  .refine((d) => d.horaAbertura < d.horaFechamento, {
    path: ['horaFechamento'],
    message: 'Deve ser depois da abertura',
  });

export function EmpresaForm({
  onSalvo,
  onCancelar,
}: {
  onSalvo?: (empresa: Empresa) => void;
  onCancelar?: () => void;
}) {
  const criar = useCriarEmpresa();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(empresaSchema),
    defaultValues: {
      nome: '',
      cnpj: '',
      telefone: '',
      horaAbertura: '09:00',
      horaFechamento: '19:00',
    },
  });

  const enviar = handleSubmit((dados) =>
    criar.mutate(
      {
        ...dados,
        nome: dados.nome.trim(),
        telefone: somenteDigitos(dados.telefone) || undefined,
      },
      { onSuccess: onSalvo },
    ),
  );

  return (
    <form onSubmit={enviar} noValidate>
      <Stack gap="sm">
        <TextInput
          label="Nome da barbearia"
          data-autofocus
          {...register('nome')}
          error={errors.nome?.message}
        />
        <TextInput
          label="CNPJ"
          placeholder="00.000.000/0000-00"
          {...register('cnpj')}
          error={errors.cnpj?.message}
        />
        <Controller
          name="telefone"
          control={control}
          render={({ field }) => (
            <TextInput
              label="Telefone (opcional)"
              inputMode="tel"
              value={field.value}
              onChange={(e) => field.onChange(telefone(e.currentTarget.value))}
              onBlur={field.onBlur}
              error={errors.telefone?.message}
            />
          )}
        />
        <SimpleGrid cols={2}>
          <TextInput
            type="time"
            label="Abre às"
            {...register('horaAbertura')}
            error={errors.horaAbertura?.message}
          />
          <TextInput
            type="time"
            label="Fecha às"
            {...register('horaFechamento')}
            error={errors.horaFechamento?.message}
          />
        </SimpleGrid>
        <Botoes
          salvando={criar.isPending}
          rotulo="Cadastrar empresa"
          onCancelar={onCancelar}
        />
      </Stack>
    </form>
  );
}
