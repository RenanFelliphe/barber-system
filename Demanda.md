# **Desafio de Produto — Sistema de Barbearia**

## 

## **O desafio**

O grupo vai transformar a API de barbearia que construímos em aula num produto que alguém usaria de verdade. Isso significa terminar o back-end e criar o front-end que o consome.

O usuário é o atendente da recepção. Ele recebe pedidos de agendamento por telefone, WhatsApp ou no balcão e registra tudo no sistema. Ele pode atender mais de uma barbearia e não faz login.

Este documento não traz lista de telas nem de funcionalidades. Ele traz perguntas. As respostas, e o produto que sai delas, são do grupo.

## **O que já está definido**

Só quatro pontos são fixos. Todo o resto é decisão do grupo.

1. O sistema começa com a escolha de qual empresa será operada.  
2. Depois da escolha, a tela inicial é um dashboard com os agendamentos que ainda não foram finalizados.  
3. Um menu lateral dá acesso aos cenários do sistema, com submenus: Cliente, Profissional, Serviço e Agendamento, além de outros que julgarem ser necessários.  
4. No final do menu existe a opção de alterar a empresa, que leva de volta à tela de escolha.

   ## **Perguntas de produto**

Nenhuma pergunta tem resposta certa. O que conta é o grupo responder com o atendente em mente e conseguir explicar por que escolheu aquele caminho.

**O atendente**

* Quem é essa pessoa, quantos atendimentos ela registra por dia e o que mais atrapalha o trabalho dela?  
* Ela está com o cliente no telefone enquanto usa o sistema. O que isso muda na forma de desenhar as telas?  
* Como ela sabe, a todo momento, em qual empresa está trabalhando? O que acontece se ela errar de empresa?

**Dashboard**

* O que o atendente precisa ver primeiro quando abre o sistema de manhã? E no meio da tarde?  
* O que significa, na prática, um agendamento "pendente de finalização"? O que deveria acontecer com ele?  
* Existe algo no dashboard que pede uma ação urgente? Como isso se destaca?

**Cliente**

* Como o atendente encontra um cliente que já veio antes, sabendo só parte da informação?  
* Quando o cliente é novo, onde e quando o cadastro acontece?

**Profissional e Serviço**

* O que acontece com um profissional que saiu da barbearia mas tem histórico de atendimentos?  
* O preço de um serviço mudou. O que deve acontecer com os agendamentos antigos?

**Agendamento**

* Quantos cliques ou passos são aceitáveis para marcar um horário com alguém esperando na linha?  
* Como o atendente descobre um horário livre antes de oferecer ao cliente?  
* O que pode dar errado ao marcar, e como o sistema avisa?  
* Um agendamento termina de quantas formas diferentes? Quem decide isso, e quando?

**Erros e casos estranhos**

* O que o atendente vê quando a API está fora do ar, demora ou recusa uma operação?  
* Quais ações não podem ser desfeitas, e como o sistema protege o atendente de um clique errado?

  ## **A API**

A API da aula ainda não sabe fazer tudo o que o produto vai precisar. Descobrir o que falta faz parte do trabalho.

Um caminho: desenhem as telas primeiro e, para cada ação do atendente, perguntem qual requisição ela dispara. Toda resposta do tipo "essa rota não existe" ou "essa rota não devolve o que eu preciso" vira uma tarefa no back-end.

Algumas perguntas para guiar a revisão:

* O front consegue de fato conversar com a API rodando em outra porta?  
* As regras de negócio estão protegidas na API, ou só no front?  
* Uma empresa consegue, de algum jeito, enxergar dados de outra?  
* O que já existe funciona mesmo? Testem cada rota antes de confiar nela.  
* As mensagens de erro da API servem para ser mostradas ao atendente?

  ## **Entrega e avaliação**

O grupo entrega o produto funcionando e a história das decisões que levaram até ele.

* Repositório com back-end e front-end, rodando a partir das instruções do README  
* README com as respostas do grupo às perguntas de produto que mais pesaram no projeto, incluindo o que foi descartado e por quê  
* Dados de exemplo para que o sistema possa ser testado sem cadastrar tudo à mão  
* Apresentação do sistema onde todos do grupo deverão obrigatoriamente apresentar

Na avaliação, o que será observado:

| Pergunta | O que mostra |
| ----- | ----- |
| O sistema funciona de ponta a ponta? | API e front completos e integrados |
| O atendente consegue trabalhar sem ajuda? | Clareza, rapidez e tratamento de erros |
| O grupo sabe explicar cada decisão? | Noção de produto, não só de código |
| Como o código se apresenta? | Organização, reaproveitamento e commits |

Uma funcionalidade a mais só vale ponto se o grupo souber dizer qual problema do atendente ela resolve.