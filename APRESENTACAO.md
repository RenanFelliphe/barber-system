# Roteiro da apresentação

Duração sugerida: **15 a 20 minutos**, mais perguntas. Todos apresentam. Troque "Integrante N" pelos nomes do grupo; se o grupo tiver menos pessoas, junte os blocos 5 e 6.

## Antes de começar

- [ ] Rodar `pnpm db:seed` **no dia da apresentação**: as datas do seed são relativas ao dia em que ele roda.
- [ ] Subir tudo com `pnpm dev` e abrir http://localhost:5173 com a escolha de empresa limpa.
- [ ] Deixar o [routes.http](routes.http) aberto no VS Code para o bloco da API.
- [ ] Testar o volume da tela e o zoom do navegador (125%).

---

## 1. O problema do atendente (Integrante 1, ~2 min)

- Quem é: a recepção que atende telefone, WhatsApp e balcão, às vezes em **mais de uma barbearia**, sem login.
- O que atrapalha:
  - o cliente esperando na linha enquanto se procura um horário;
  - errar de empresa;
  - não saber se a operação foi gravada;
  - fechar o dia com agendamentos em aberto.
- Frase de efeito: *"Cada tela foi desenhada para quem está com o telefone na orelha."*

## 2. As decisões de produto (Integrante 2, ~3 min)

Mostrar a seção "Respostas às perguntas de produto" do README. Escolher as quatro que mais pesaram:

1. **Pendente de finalização** = `AGENDADO` com término no passado. É o primeiro bloco do dashboard (D2/D3).
2. **Três finais, irreversíveis**: cancelado só antes do início; concluído ou faltou só depois (D4).
3. **Desativar em vez de excluir** profissional e serviço, e **preço copiado** no agendamento (D5/D6).
4. **O que descartamos**: login, exclusão de agendamento, relatórios, WhatsApp, e por quê.

## 3. Demo de ponta a ponta (Integrante 3, ~6 min)

Contar como um dia de trabalho:

| Momento | O que mostrar |
| --- | --- |
| **Manhã** | Escolher "Barbearia Navalha de Ouro". Apontar o nome e a cor da empresa no topo. O dashboard mostra o resumo e a linha do tempo de hoje. |
| **Uma ligação** | Apertar **N**. Buscar "999" (parte do telefone) → nenhum resultado → cadastrar cliente inline. Escolher Corte + Barba (duração e total aparecem). Ver os horários livres e confirmar. **Contar os 4 passos.** |
| **Algo dá errado** | Tentar marcar outro cliente no mesmo profissional e horário → mensagem 409 legível. Parar a API (Ctrl+C) → aparece a faixa "Sem conexão com o servidor". Subir a API de novo. |
| **Tarde** | Voltar ao dashboard: bloco "Precisa de ação". Marcar um pendente como **Faltou** → a confirmação mostra empresa, cliente e horário. |
| **Remarcar** | Em Agendamentos, abrir um agendamento futuro no painel lateral e remarcar para outro horário. |
| **Profissional que saiu** | Em Profissionais, mostrar "Marcelo (saiu)" desativado. Tentar excluí-lo → 409, porque ele tem histórico. Mostrar que ele não aparece nas opções do novo agendamento, mas continua nos agendamentos antigos. |
| **Trocar empresa** | Rodapé da sidebar → "Barba & Cia": outros clientes, outra cor, outro horário de funcionamento (08:00–18:00). |

## 4. A API e as regras (Integrante 4, ~3 min)

- O que a API da aula **não tinha**: CORS, listagem, status, remarcação, horários livres, dashboard. O que **estava quebrado**: exclusão de serviço, telefone duplicado na edição, erros 500.
- **Regras protegidas na API, não só no front.** Demonstrar no `routes.http`:
  - sem `x-empresa-id` → 400;
  - id de outra empresa → 404;
  - horário fora do funcionamento → 400.
- Horários livres: funcionamento + duração dos serviços + agenda do profissional e do cliente, de 15 em 15 min.
- Corrida entre dois atendentes: checagem e gravação na mesma transação.
- Rodar `pnpm test:e2e` ao vivo (19 testes, ~3 s).

## 5. Código e organização (Integrante 5, ~2 min)

- Monorepo pnpm: `src/` (NestJS + Prisma) e `web/` (React + TanStack Query + Mantine).
- Reaproveitamento:
  - um cliente HTTP único (header da empresa, timeout, erros);
  - um filtro global para erros do Prisma;
  - uma lógica de conflito usada por criar, remarcar e horários livres.
- Histórico de commits pequenos e semânticos (`git log --oneline`).

## 6. Aprendizados e próximos passos (Integrante 6, ~2 min)

- Desenhar a tela primeiro e perguntar **"que requisição isso dispara?"** revelou quase todas as rotas que faltavam.
- Dívidas assumidas: `Float` para dinheiro e um horário único por empresa (sem folgas nem almoço).
- Próximos passos: login com perfis, horário por profissional, lembrete por WhatsApp.

---

## Perguntas prováveis da banca

| Pergunta | Resposta curta |
| --- | --- |
| Por que não dá para excluir agendamento? | Cancelar preserva o histórico do cliente e do profissional; excluir apagaria informação. |
| E se o atendente errar o status final? | É irreversível de propósito; a confirmação antes da ação mostra empresa, cliente e horário. |
| Como uma empresa não vê dados de outra? | Toda consulta filtra pelo `x-empresa-id`; id de outra empresa responde 404. Há teste e2e para isso. |
| Por que `Float` para dinheiro? | Arredondamos para 2 casas na API e no front; `Decimal` ficou como dívida técnica para não arriscar a migration. |
| Por que horários de 15 em 15 min? | Os serviços duram múltiplos de 5 min; 15 min dá opções suficientes sem uma lista enorme para ler ao telefone. |
