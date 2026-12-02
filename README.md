# Sistema de Barbearia — Recepção

Sistema para o **atendente da recepção** de uma ou mais barbearias. Ele recebe pedidos por telefone, WhatsApp ou no balcão e registra tudo aqui: clientes, profissionais, serviços e agendamentos. Não tem login. O atendente escolhe a empresa em que vai trabalhar e opera só os dados dela.

| Parte | Pasta | Stack |
| --- | --- | --- |
| API | [src/](src/) | NestJS 12, Prisma 7, MySQL/MariaDB, class-validator |
| Front-end | [web/](web/) | Vite, React 19, React Router, TanStack Query, Mantine, React Hook Form + Zod, dayjs |
| Testes | [test/](test/) | Vitest + Supertest (e2e contra o banco) |

---

## Como rodar

### Pré-requisitos

- Node.js 22 ou mais recente
- pnpm 10 ou mais recente (`npm i -g pnpm`)
- MySQL 8 ou MariaDB 10.6+ rodando localmente

### Passo a passo

```bash
# 1. Dependências da API e do front (workspace pnpm)
pnpm install

# 2. Variáveis de ambiente
cp .env.example .env            # ajuste DATABASE_URL
cp web/.env.example web/.env    # opcional: endereço da API (padrão http://localhost:3000)

# 3. Crie o banco vazio (nome igual ao do DATABASE_URL)
mysql -u root -p -e "CREATE DATABASE barbearia"

# 4. Tabelas e client do Prisma
pnpm db:migrate
pnpm prisma generate

# 5. Dados de exemplo (APAGA tudo o que estiver no banco)
pnpm db:seed

# 6. Sobe API (porta 3000) e front (porta 5173) juntos
pnpm dev
```

Abra **http://localhost:5173**.

> Sem o Prisma CLI? O arquivo [prisma/db.sql](prisma/db.sql) cria as tabelas direto no MySQL.

### Variáveis de ambiente

| Arquivo | Variável | Para quê |
| --- | --- | --- |
| `.env` | `DATABASE_URL` | Conexão com o banco, ex.: `mysql://root:root@localhost:3306/barbearia` |
| `.env` | `FRONT_URL` | Origens liberadas no CORS, separadas por vírgula (padrão `http://localhost:5173`) |
| `.env` | `PORT` | Porta da API (padrão `3000`) |
| `web/.env` | `VITE_API_URL` | Endereço da API usado pelo front (padrão `http://localhost:3000`) |

### Scripts

| Comando | O que faz |
| --- | --- |
| `pnpm dev` | API em watch + front Vite, em paralelo |
| `pnpm start:dev` | Só a API |
| `pnpm --filter web dev` | Só o front |
| `pnpm build` / `pnpm --filter web build` | Build da API / do front |
| `pnpm db:migrate` | Aplica as migrations |
| `pnpm db:seed` | Recria os dados de exemplo |
| `pnpm db:reset` | Apaga o banco, reaplica as migrations e roda o seed |
| `pnpm test:e2e` | Testes e2e (usa o banco do `.env`; cria e apaga as próprias empresas) |
| `pnpm lint` / `pnpm format` | oxlint / Prettier |

### Dados de exemplo

O seed ([prisma/seed.ts](prisma/seed.ts)) gera datas **relativas ao dia em que roda**, então o dashboard sempre tem o que mostrar:

- **3 empresas**: Barbearia Navalha de Ouro (09:00–19:00, 20 clientes), Barba & Cia (08:00–18:00, 12 clientes) e Corte Fino (**inativa**, não aparece na escolha).
- Em cada empresa ativa: 4 profissionais (1 desativado, que "saiu") e 6 serviços (1 desativado).
- Agendamentos de dias anteriores (concluídos, faltas, cancelados), **pendentes de finalização** de ontem e de hoje, atendimentos que ainda vão acontecer hoje e agenda dos próximos 3 dias.
- Agendamentos antigos de Corte guardam o preço anterior ao reajuste (R$ 35), para mostrar a decisão D6.

Os ids do seed batem com os exemplos de [routes.http](routes.http).

---

## O produto

### Quem é o atendente

Uma pessoa na recepção que registra, pela nossa estimativa, de 30 a 60 atendimentos por dia, muitas vezes **com o cliente esperando na linha** e às vezes atendendo mais de uma barbearia. O que mais atrapalha o trabalho:

- procurar um horário livre enquanto o cliente espera;
- errar de barbearia;
- não saber se uma operação foi gravada quando a internet ou a API falham;
- terminar o dia com agendamentos "em aberto", sem saber quem veio e quem faltou.

Cada decisão abaixo tenta resolver um desses problemas.

### Telas

| Rota | Tela |
| --- | --- |
| `/` | Escolha da empresa (só as ativas) |
| `/app/dashboard` | Tela inicial: pendências, linha do tempo do dia e resumo |
| `/app/agendamentos` | Agenda do dia, com navegação ← / →, filtros e detalhe em painel lateral |
| `/app/agendamentos/novo` | Novo agendamento em uma tela (atalho **N** em qualquer tela) |
| `/app/clientes` | Busca, cadastro, edição e histórico |
| `/app/profissionais` | Ativos/inativos, cadastro, edição e desativação |
| `/app/servicos` | Preço, duração, cadastro, edição e desativação |
| Rodapé da sidebar | **Trocar empresa**: limpa a escolha e volta para `/` |

### Respostas às perguntas de produto

**Como o atendente sabe em que empresa está? E se errar?** (D1)
O nome da empresa fica **fixo no topo e na sidebar**, com uma cor própria para cada empresa. A escolha fica salva no navegador, para não precisar escolher de novo a cada recarga. Toda confirmação de ação que não pode ser desfeita repete o nome da empresa. Na API, cada requisição leva o header `x-empresa-id` e **toda consulta é filtrada por ele**. Um id de outra empresa responde 404, como se o registro não existisse. Os testes e2e cobrem esse isolamento.

**O que é um agendamento "pendente de finalização"?** (D2)
Um agendamento com status `AGENDADO` cujo **horário de término já passou**. O atendimento deveria ter acabado e ninguém registrou se o cliente veio ou faltou. Enquanto isso não for resolvido, a agenda e o faturamento do dia ficam errados.

**O que o dashboard mostra primeiro?** (D3)
1. **Precisa de ação**: os pendentes de finalização, em destaque, com os botões *Concluído / Faltou* direto na lista. É o que pede ação urgente.
2. **Linha do tempo de hoje**, por profissional, com os próximos atendimentos. É o que importa de manhã.
3. **Resumo do dia**: total, restantes, concluídos e faturamento previsto.
4. Botão grande **Novo agendamento**.

O dashboard se atualiza sozinho a cada 60 s. De manhã o atendente vê a agenda; à tarde, as pendências crescem e ficam no topo.

**De quantas formas um agendamento termina? Quem decide?** (D4)
De três formas, todas registradas pelo atendente com base no que o cliente ou o barbeiro informam:

| Status final | Quando é permitido |
| --- | --- |
| `CANCELADO` | Só **antes** do início (o cliente avisou) |
| `CONCLUIDO` | Só **depois** do início |
| `FALTOU` | Só **depois** do início |

Status final é **irreversível**, e a API recusa qualquer transição a partir dele. Se dois atendentes finalizarem o mesmo agendamento ao mesmo tempo, o segundo recebe 409.

**Como encontrar um cliente sabendo só parte da informação?**
A busca aceita **parte do nome ou parte do telefone**, com ou sem máscara. A API compara só os dígitos e devolve até 20 resultados em ordem alfabética. O front espera 300 ms depois da digitação para buscar.

**Quando o cliente é novo, onde acontece o cadastro?** (D8)
**Dentro do fluxo de agendamento**: se a busca não encontra ninguém, o próprio campo oferece "Cadastrar cliente" só com nome e telefone, sem sair da tela. O cadastro completo fica na tela de Clientes.

**O que acontece com o profissional que saiu?** (D5)
Ele é **desativado**: some das opções de novos agendamentos e continua no histórico. Só dá para excluir quem nunca atendeu. Se houver histórico, a API responde 409 e o front sugere desativar. Serviços seguem a mesma regra.

**O preço de um serviço mudou. E os agendamentos antigos?** (D6)
Não mudam. O preço de cada serviço é **copiado para o agendamento** (`precoCobrado`) no momento em que ele é marcado. Na remarcação, os serviços que já estavam mantêm o preço combinado; só os serviços novos entram com o preço atual.

**Quantos passos para marcar um horário?** (D9)
Quatro, em uma única tela: **cliente → serviço(s) → horário livre → confirmar**. A duração e o preço total aparecem assim que os serviços são escolhidos.

**Como descobrir um horário livre antes de oferecer?** (D11)
A API calcula os horários livres (`GET /agendamentos/horarios-livres`) a partir de:
- o horário de funcionamento da empresa (padrão 09:00–19:00, editável);
- a duração total dos serviços;
- os atendimentos já marcados de cada profissional **e do próprio cliente**;
- os horários que já passaram.

Os horários vêm de 15 em 15 minutos. O atendente pode filtrar por um profissional ou deixar "qualquer profissional": ao escolher o horário, o front mostra quem está livre nele.

**O que pode dar errado ao marcar, e como o sistema avisa?**
Todas as regras são validadas **na API**; o front só repete as mensagens que ela devolve:

| Situação | Resposta |
| --- | --- |
| Horário no passado ou fora do funcionamento | 400 com o motivo |
| Profissional ou serviço desativado | 400 |
| Profissional ocupado | 409 "Renan já tem atendimento das 12:00 às 12:50" |
| Cliente já tem outro atendimento no mesmo horário | 409 |
| Dois atendentes marcando o mesmo horário ao mesmo tempo | A checagem e a gravação rodam numa transação; o segundo recebe 409 e o front recarrega os horários |

**E se a API estiver fora do ar, lenta ou recusar?** (D12)
- Uma faixa **"Sem conexão com o servidor"** aparece no topo enquanto a API não responde.
- Requisições têm **timeout de 10 s**, com mensagem clara em vez de um carregamento infinito.
- Botões mostram que estão carregando e ficam **bloqueados durante o envio**, o que evita gravar duas vezes.
- Erros da API viram um aviso com a **mensagem em português** que a API devolveu. Erros do banco (registro duplicado, registro em uso, registro não encontrado) são traduzidos por um filtro global e **nunca chegam como 500**.

**Quais ações não podem ser desfeitas, e como o sistema protege?** (D10)
Cancelar, marcar falta, concluir, excluir e desativar abrem uma **confirmação com o resumo** do que vai acontecer: empresa, cliente, horário. O agendamento em si **não pode ser excluído**: cancelar substitui a exclusão e preserva o histórico.

### O que ficou de fora, e por quê

| Descartado | Por quê |
| --- | --- |
| **Login e permissões** | A demanda define que o atendente não faz login. Proteger a API exigiria autenticação, e isso fica para uma próxima versão. |
| **Excluir agendamento** | Apagaria o histórico do cliente e do profissional. Cancelar resolve o mesmo problema sem perder informação. |
| **Relatórios financeiros e comissões** | O usuário é o atendente, não o dono. O dashboard mostra só o faturamento previsto do dia, que ajuda a recepção. |
| **Notificações por WhatsApp/SMS** | Dependem de serviço externo pago e de consentimento do cliente. Não resolvem o problema central de registrar rápido. |
| **Agenda por profissional (folgas, horário individual)** | Aumentaria muito o cadastro. Usamos o horário de funcionamento da empresa para todos os profissionais. |
| **Pausa para almoço / bloqueio de horários** | Mesma razão. Um atendimento fictício pode ocupar o horário se for preciso. |
| **Desfazer status final** | Abriria espaço para mexer em dados já fechados. Errou? Fica registrado, e a regra é clara para todos. |
| **`Decimal` para dinheiro** | Os valores são `Float` arredondados para 2 casas na API e no front (D7). Trocar exige migration de dados. Fica como dívida técnica. |
| **Cadastro de empresas pelo front** | É uma operação rara, feita por quem implanta o sistema. Fica disponível pela API (`POST /empresas`). |

---

## API

Base: `http://localhost:3000`. Exemplos prontos de todas as rotas em [routes.http](routes.http) (extensão REST Client do VS Code).

- Todas as rotas, **exceto `/empresas`**, exigem o header `x-empresa-id`. Sem ele: 400. Com empresa inativa: 400.
- Datas de consulta usam `AAAA-MM-DD`, no fuso `America/Sao_Paulo`. Datas de agendamento são ISO 8601.
- Erros seguem `{ statusCode, message, error }`, com `message` legível para o atendente.

### Empresas

| Método | Rota | Descrição |
| --- | --- | --- |
| `GET` | `/empresas?ativas=true` | Lista (com `ativas=true`, só as ativas) |
| `GET` | `/empresas/:id` | Detalhe |
| `POST` | `/empresas` | Cria (`nome`, `cnpj`, `telefone?`, `horaAbertura?`, `horaFechamento?`) |
| `PATCH` | `/empresas/:id` | Edita ou desativa (`ativa: false`) |

### Clientes

| Método | Rota | Descrição |
| --- | --- | --- |
| `GET` | `/clientes?busca=` | Lista em ordem alfabética; `busca` filtra por parte do nome ou do telefone (até 20) |
| `GET` | `/clientes/:id` | Detalhe |
| `GET` | `/clientes/:id/agendamentos` | Últimos 20 agendamentos do cliente |
| `POST` | `/clientes` | Cria (telefone gravado só com dígitos; 409 se já existe na empresa) |
| `PATCH` | `/clientes/:id` | Edita |
| `DELETE` | `/clientes/:id` | Exclui (409 se tem histórico) |

### Profissionais e Serviços

| Método | Rota | Descrição |
| --- | --- | --- |
| `GET` | `/profissionais?ativos=true` · `/servicos?ativos=true` | Lista (com `ativos=true`, só os ativos) |
| `GET` | `/profissionais/:id` · `/servicos/:id` | Detalhe |
| `POST` | `/profissionais` · `/servicos` | Cria (serviço: `nome`, `preco`, `duracaoMin`) |
| `PATCH` | `/profissionais/:id` · `/servicos/:id` | Edita ou desativa (`ativo: false`) |
| `DELETE` | `/profissionais/:id` · `/servicos/:id` | Exclui (409 se tem histórico, orientando desativar) |

### Agendamentos e dashboard

| Método | Rota | Descrição |
| --- | --- | --- |
| `GET` | `/agendamentos/horarios-livres?data=&servicoIds=1,2&profissionalId=&clienteId=&ignorarId=` | Horários livres `{ inicio, fim, profissionais[] }` |
| `GET` | `/agendamentos/agenda?profissionalId=&data=` | Agenda do dia de um profissional |
| `GET` | `/agendamentos?data=&de=&ate=&status=&profissionalId=&clienteId=&pendentes=true` | Lista com filtros (`status` aceita vários: `AGENDADO,FALTOU`), ordenada por início |
| `GET` | `/agendamentos/:id` | Detalhe com serviços, preços e total |
| `POST` | `/agendamentos` | Cria (`clienteId`, `profissionalId`, `servicoIds[]`, `inicio`); o fim é calculado |
| `PATCH` | `/agendamentos/:id` | Remarca: `inicio`, `profissionalId` e/ou `servicoIds` (só `AGENDADO`) |
| `PATCH` | `/agendamentos/:id/status` | Finaliza: `CONCLUIDO`, `FALTOU` ou `CANCELADO` (regras em D4) |
| `GET` | `/dashboard/resumo` | `{ pendentesFinalizacao, hojeTotal, hojeRestantes, concluidosHoje, faturamentoPrevistoHoje }` |

Não existe `DELETE /agendamentos/:id`: veja D4.

### Testes

`pnpm test:e2e` sobe a API completa e cobre as regras críticas:

- header obrigatório e empresa inativa;
- isolamento entre empresas;
- telefone duplicado e busca;
- mensagens de validação legíveis;
- conflito de horário do profissional e do cliente;
- horários livres e remarcação;
- transições de status e pendentes de finalização;
- exclusão bloqueada por histórico;
- serviço desativado.

---

## Estrutura

```
prisma/          schema, migrations, seed e db.sql
src/
  common/        header x-empresa-id, filtro de erros do Prisma, validação, fuso e dinheiro
  empresas/      clientes/  profissionais/  servicos/
  agendamentos/  agendamentos, horários livres, status, remarcação e dashboard
test/            testes e2e
web/src/
  api/           cliente HTTP (x-empresa-id, timeout, erros) e hooks do TanStack Query
  empresa/       EmpresaContext (empresa escolhida, salva no localStorage)
  layout/        sidebar, topo e atalho N
  components/    confirmação, estados vazio/erro, seletor de horário, drawer do agendamento
  pages/         uma página por tela
```

Planejamento e decisões: [planner.md](planner.md). Enunciado: [Demanda.md](Demanda.md). Roteiro da apresentação: [APRESENTACAO.md](APRESENTACAO.md).
