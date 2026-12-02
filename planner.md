# Plano de Implementação — Sistema de Barbearia

> Baseado em [Demanda.md](Demanda.md) e no estado atual do código (commit `b884ce8`, ponto de partida).
> Objetivo: terminar a API, criar o front-end para o **atendente da recepção** e entregar README, dados de exemplo e apresentação.

---

## 0. Diagnóstico do estado atual

### O que já existe

| Módulo | Situação |
| --- | --- |
| Empresas | Criar, listar, buscar e editar (sem `x-empresa-id`). Tem `validarEmpresaAtiva`. |
| Clientes | CRUD completo, escopado por empresa. Telefone é único por empresa. |
| Profissionais | CRUD completo, filtro `?ativos=true`, bloqueia exclusão quando há histórico (orienta desativar). |
| Serviços | CRUD com `preco` e `duracaoMin`. |
| Agendamentos | Só o `POST` funciona: valida data futura, cliente, profissional ativo, serviços, conflito de horário e grava `precoCobrado`. `findAll`, `findOne` e `remove` são stubs; a troca de status não tem rota. |
| Infra | `ValidationPipe` global; header `x-empresa-id` via decorator `@EmpresaId()`. |

### Bugs e lacunas encontrados (viram tarefas)

1. **Sem CORS**: o front em outra porta não consegue chamar a API ([main.ts](src/main.ts)).
2. **`ServicosService.remove` quebrado**: filtra `agendamentoServico` por `empresaId`, campo que não existe nessa tabela, e não verifica se o serviço existe antes do `delete` (dá 500).
3. **`ClientesService.update` não revalida o telefone**: trocar para um telefone já usado estoura P2002 (500) em vez de 409.
4. **`ClientesService.remove`** com agendamentos estoura erro de FK (500).
5. **Sem busca de clientes** por parte do nome/telefone e sem ordenação.
6. **Serviço não pode ser desativado**: a coluna `ativo` foi removida na última migration, mas a regra "não excluir serviço usado" exige uma alternativa.
7. **Agendamentos**: faltam listagem/filtros, detalhe, mudança de status, remarcação e consulta de horários livres (`AgendaQueryDto` existe mas não é usado).
8. **Profissional inativo** retorna `404` ao agendar; o certo é `400`/`409` (o recurso existe).
9. **`hora()` usa o fuso do servidor** (`toLocaleTimeString` sem `timeZone`), o que deixa a mensagem de conflito com hora errada fora de `America/Sao_Paulo`.
10. **Erros do Prisma vazam como 500** (P2002, P2003, P2025) sem mensagem útil para o atendente.
11. **Sem horário de funcionamento**: impossível calcular horários livres.
12. **Sem seed**, **README padrão do Nest**, **teste e2e padrão** e `routes.http` desatualizado.
13. `Float` para dinheiro (aceitável no escopo; ver decisão D7).

---

## 1. Decisões de produto (responder antes de codar e registrar no README)

| # | Pergunta da demanda | Decisão proposta | Por quê |
| --- | --- | --- | --- |
| D1 | Como o atendente sabe em que empresa está? | Nome da empresa **fixo no topo e na sidebar**, com cor/identificador por empresa. Empresa salva no `localStorage`. Todo `POST`/`PATCH`/`DELETE` mostra o nome da empresa na confirmação. | Ele atende várias barbearias; errar de empresa grava dados no lugar errado. |
| D2 | O que é "pendente de finalização"? | Status `AGENDADO` com `fim < agora`. O atendimento já devia ter acabado e ninguém disse se foi `CONCLUIDO` ou `FALTOU`. | É a pendência real do dia, que deixa relatórios e agenda errados. |
| D3 | O que o dashboard mostra? | (a) **Pendentes de finalização** em destaque (vermelho/âmbar, com ação em 1 clique); (b) **Próximos atendimentos de hoje** em linha do tempo; (c) **Contadores do dia**. | De manhã: a agenda do dia. À tarde: o que finalizar. |
| D4 | Como um agendamento termina? | 3 estados finais: `CONCLUIDO`, `FALTOU` (só após o início) e `CANCELADO` (só antes do início). Status final é **irreversível**. | Evita estado inconsistente; o atendente registra o que o cliente ou o barbeiro informam. |
| D5 | Profissional que saiu | **Desativar** (soft delete). Some das opções de novos agendamentos e continua no histórico. Exclusão só sem histórico (já implementado). | Preserva o histórico. |
| D6 | Preço do serviço mudou | `precoCobrado` é copiado no momento do agendamento (já implementado). Agendamentos antigos **não mudam**. | Respeita o preço combinado com o cliente. |
| D7 | Dinheiro em `Float` | Manter `Float` e arredondar para 2 casas na API e no front. Registrar como dívida técnica (ideal: `Decimal`). | Reduz o risco de migration agora. |
| D8 | Cliente novo durante a ligação | Cadastro **inline** dentro do fluxo de agendamento (nome e telefone), sem sair da tela. | Cliente na linha: nada de trocar de tela. |
| D9 | Passos para agendar | Meta de **até 4 passos**: cliente → serviço(s) → profissional e horário livre → confirmar. | Atendente com o cliente no telefone. |
| D10 | Ações irreversíveis | Modal de confirmação com o resumo (empresa, cliente, horário) em: cancelar, faltou, excluir cliente/profissional/serviço, desativar. | Proteção contra clique errado. |
| D11 | Horário de funcionamento | Campos `horaAbertura`/`horaFechamento` na Empresa (padrão 09:00–19:00) e intervalo de slots de 15 min. | Necessário para "horários livres". |
| D12 | API fora do ar ou lenta | Toast de erro com a mensagem da API; banner "Sem conexão com o servidor"; botões com estado de carregamento e bloqueio de duplo clique; timeout de 10 s. | Atendente nunca fica sem saber se gravou. |

---

## 2. Back-end — correções (Fase 1)

> Ordem pensada para destravar o front o quanto antes.

- [x] **B1. CORS** em [main.ts](src/main.ts): `app.enableCors({ origin: process.env.FRONT_URL ?? 'http://localhost:5173' })`. Adicionar `FRONT_URL` ao `.env.example`.
- [x] **B2. Filtro global de exceções do Prisma** (`src/common/prisma-exception.filter.ts`):
  - `P2002` → 409 "Registro duplicado"
  - `P2003` → 409 "Registro em uso por outros dados"
  - `P2025` → 404 "Registro não encontrado"
  - Padronizar o corpo `{ statusCode, message, error }` com `message` sempre em português e legível.
  - Configurar no `ValidationPipe` um `exceptionFactory` que junta as mensagens em texto amigável.
- [x] **B3. Serviços**
  - Corrigir `remove`: chamar `findOne` antes e contar usos com `where: { servicoId: id, agendamento: { empresaId } }`.
  - Recriar `ativo Boolean @default(true)` em `Servico` (migration) e aceitar `ativo` no `UpdateServicoDto`.
  - `GET /servicos?ativos=true`, como em profissionais.
  - Bloquear agendamento com serviço inativo.
- [x] **B4. Clientes**
  - `update`: chamar `validaTelefoneDisponivel(empresaId, telefone, id)` quando o telefone vier no DTO.
  - `remove`: se houver agendamentos → 409 "Cliente possui histórico de agendamentos".
  - `findAll` com `?busca=` (nome `contains` OU telefone `contains`, só dígitos), `orderBy: { nome: 'asc' }` e `take: 20`.
- [x] **B5. Agendamentos — ajustes no `create`**
  - Profissional inativo → `BadRequestException`.
  - `hora()` com `timeZone: 'America/Sao_Paulo'`.
  - Validar se o horário está dentro do funcionamento da empresa (D11).
  - Opcional: impedir que o mesmo cliente tenha dois agendamentos sobrepostos.
- [x] **B6. Limpeza**: remover imports não usados (`IsBoolean` em `create-profissional.dto.ts`, `Delete` em empresas), padronizar formatação (`pnpm format`) e `pnpm lint`.

## 3. Back-end — novas funcionalidades (Fase 2)

| Rota | Uso no front | Detalhes |
| --- | --- | --- |
| `GET /agendamentos` | Lista e dashboard | Filtros: `data=AAAA-MM-DD`, `de`/`ate`, `status` (múltiplo), `profissionalId`, `clienteId`, `pendentes=true` (AGENDADO com `fim < now`). Inclui `DETALHES` + `precoCobrado`. Ordenar por `inicio`. |
| `GET /agendamentos/:id` | Detalhe | Escopado por empresa (`ParseIntPipe` + `@EmpresaId()`), retorna total calculado. |
| `PATCH /agendamentos/:id/status` | Finalizar | Usa `UpdateStatusDto`. Regras: só sai de `AGENDADO`; `CONCLUIDO`/`FALTOU` só após `inicio`; `CANCELADO` só antes de `fim`. Mensagens claras. |
| `PATCH /agendamentos/:id` | Remarcar | Trocar `inicio`, `profissionalId` e/ou `servicoIds`; só se `AGENDADO`; revalida conflito ignorando o próprio id. Recalcula `fim` e **mantém** `precoCobrado` dos serviços que já estavam. |
| `GET /agendamentos/horarios-livres` | Descobrir horário | Query: `data`, `servicoIds` (calcula duração), `profissionalId` opcional. Retorna slots `{ inicio, fim, profissionais: [{id, nome}] }` dentro do funcionamento, sem conflitos e sem horários passados. Reaproveitar/estender `AgendaQueryDto`. **Declarar a rota antes de `:id` no controller.** |
| `GET /agendamentos/agenda` | Agenda do profissional | `AgendaQueryDto` (`profissionalId`, `data`): agendamentos do dia. |
| `GET /dashboard/resumo` | Dashboard | `{ pendentesFinalizacao, hojeTotal, hojeRestantes, concluidosHoje, faturamentoPrevistoHoje }`. Pode ficar dentro de `AgendamentosModule`. |
| `DELETE /agendamentos/:id` | — | **Remover**: cancelar substitui a exclusão (histórico). Trocar o stub por 405 ou apagar a rota. |
| `GET /empresas?ativas=true` | Tela de escolha | Só empresas ativas. |
| `GET /clientes/:id/agendamentos` | Histórico do cliente | Últimos N agendamentos do cliente. |

- [x] Extrair a lógica de conflito e de cálculo de duração para métodos privados reaproveitados por `create`, remarcação e horários livres.
- [x] Usar `prisma.$transaction` na criação/remarcação (checar conflito + gravar), para reduzir corrida entre dois atendentes.

## 4. Back-end — dados, testes e documentação (Fase 3)

- [x] **Seed** `prisma/seed.ts` (configurar em `prisma7.config.ts` → `migrations.seed`) e script `pnpm db:seed`:
  - 2–3 empresas (uma inativa), 4 profissionais por empresa (1 inativo), 6 serviços, ~20 clientes.
  - Agendamentos de ontem (alguns pendentes de finalização), de hoje (passados e futuros) e dos próximos dias, com todos os status.
- [x] Atualizar [prisma/db.sql](prisma/db.sql) após as migrations.
- [x] **Testes e2e** (vitest + supertest) para as regras críticas: isolamento entre empresas, conflito de horário, transições de status, exclusão bloqueada por histórico, telefone duplicado. Substituir o teste padrão "Hello World".
- [x] Atualizar [routes.http](routes.http) com todas as rotas novas.

---

## 5. Front-end (Fase 4, em paralelo à Fase 2 quando B1/B2 estiverem prontos)

### Stack sugerida
- **Vite + React + TypeScript** em `web/` (adicionar ao `pnpm-workspace.yaml` como `packages: ['web']`).
- React Router, TanStack Query (cache, loading, retry e invalidação), React Hook Form + Zod, uma biblioteca de componentes leve (ex.: shadcn/ui ou Mantine) e `dayjs` com fuso `America/Sao_Paulo`.
- Cliente HTTP único (`web/src/api/client.ts`) que injeta `x-empresa-id`, aplica timeout e normaliza erros `{ message }`.

### Estrutura de telas

```
/                      → Escolha da empresa (cards com nome, CNPJ, telefone)
/app                   → Layout: Sidebar + Topbar (nome da empresa sempre visível)
  /app/dashboard       → Tela inicial
  /app/agendamentos    → Lista/agenda do dia + filtros
  /app/agendamentos/novo → Fluxo rápido de agendamento
  /app/clientes        → Busca + lista + cadastro/edição + histórico
  /app/profissionais   → Lista (ativos/inativos) + cadastro/edição/desativação
  /app/servicos        → Lista + cadastro/edição/desativação
  (rodapé da sidebar)  → "Trocar empresa" → limpa a empresa e volta para /
```

### Tarefas
- [x] **F1. Fundação**: projeto Vite, roteamento, layout, `EmpresaContext` (persistido no `localStorage`; sem empresa → redireciona para `/`), cliente HTTP, toasts, componente `ConfirmDialog`, estados de vazio/carregando/erro.
- [x] **F2. Escolha de empresa**: lista de empresas ativas; atalho para cadastrar empresa (opcional).
- [x] **F3. Dashboard** (refetch a cada 60 s):
  - Bloco **"Precisa de ação"**: pendentes de finalização com botões *Concluído / Faltou / Cancelado* (confirmação).
  - **Linha do tempo de hoje** por profissional e próximos atendimentos.
  - Cards de resumo (`/dashboard/resumo`).
  - Botão grande **"Novo agendamento"** (atalho de teclado, ex. `N`).
- [x] **F4. Novo agendamento** (fluxo de uma tela):
  1. Buscar cliente por nome/telefone (debounce 300 ms). Sem resultado → "Cadastrar cliente" inline.
  2. Selecionar serviço(s) → mostrar duração e preço total.
  3. Escolher data → slots de `/horarios-livres` agrupados por profissional (ou "qualquer profissional").
  4. Resumo + Confirmar. Erro 409 de conflito → mensagem e recarga dos slots.
- [x] **F5. Agendamentos**: lista por dia com navegação ←/→, filtros por status/profissional, detalhe em drawer com ações (finalizar, remarcar, cancelar).
- [x] **F6. Clientes**: busca, cadastro/edição (máscara de telefone, envio só de dígitos), histórico, exclusão (tratando 409).
- [x] **F7. Profissionais**: lista com toggle ativo/inativo, cadastro/edição, excluir/desativar (409 → sugerir desativar).
- [x] **F8. Serviços**: lista com preço formatado (R$) e duração, cadastro/edição, desativar.
- [x] **F9. Erros e robustez**: banner de API offline, botões desabilitados durante o envio, mensagens da API exibidas como estão (por isso o B2).

---

## 6. Entrega (Fase 5)

- [x] **README** reescrito (substituir o template do Nest):
  - Pré-requisitos, `.env`, criar banco, `prisma migrate deploy`, `db:seed`, subir API e front (idealmente um script `pnpm dev` na raiz que sobe os dois).
  - Respostas às perguntas de produto que mais pesaram (seção 1), **incluindo o que foi descartado e por quê** (ex.: login, exclusão de agendamento, relatórios financeiros, notificações por WhatsApp).
  - Mapa de rotas da API.
- [x] Commits pequenos e semânticos por tarefa (padrão atual `feat(escopo): ...`).
- [x] Roteiro da apresentação ([APRESENTACAO.md](APRESENTACAO.md)) com um papel por integrante: problema do atendente → decisões → demo ponta a ponta (manhã: dashboard; ligação: novo agendamento; tarde: finalizar pendências; trocar empresa) → API e regras → aprendizados.

---

## 7. Ordem sugerida e dependências

```
Fase 1 (B1–B6)  ──►  Fase 2 (rotas novas)  ──►  Fase 3 (seed, testes, docs)
      │                       │
      └──►  F1, F2  ──►  F3–F8 (cada tela depende da rota correspondente)  ──►  F9
                                                                   └──►  Fase 5
```

| Sprint | Back-end | Front-end |
| --- | --- | --- |
| 1 | B1, B2, B3, B4, D11 (migration Empresa + Serviço.ativo) | F1, F2 |
| 2 | GET/PATCH status de agendamentos, dashboard/resumo, seed | F3, F6, F7, F8 |
| 3 | horários livres, remarcação, testes e2e | F4, F5 |
| 4 | Ajustes finos, db.sql, routes.http | F9, polimento, README, apresentação |

## 8. Checklist de validação final (perguntas da demanda)

- [x] O front conversa com a API em outra porta (CORS).
- [x] Regras de negócio validadas **na API** (conflito, status, inativos, data passada, escopo de empresa).
- [x] Nenhuma rota devolve ou altera dados de outra empresa (testar trocando `x-empresa-id`).
- [x] Todas as rotas testadas (e2e + `routes.http`).
- [x] Nenhum 500 em fluxo comum; mensagens de erro legíveis para o atendente.
- [x] Sistema utilizável do zero com o seed.
