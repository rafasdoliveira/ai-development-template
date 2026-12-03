---
name: escrever-spec
description: Escreve uma spec em docs/specs/ a partir de um pedido, de uma conversa ou de uma especificação do cliente, no modelo docs/modelos/spec.md, com critérios de aceite CA-N verificáveis. Use quando pedirem para escrever, criar, rascunhar ou detalhar uma spec, ou quando uma funcionalidade nova com várias regras chegar sem spec.
---

# Escrever spec

A spec diz **o que** a funcionalidade faz, em critérios que viram testes sem interpretação. Ela não diz como implementar. O agente escreve o rascunho; só o dono aprova.

## Entradas

- O pedido (texto, issue, trecho da especificação do cliente, print) e quem é o dono da decisão.

## 1. Entender

1. Leia o pedido inteiro e o `docs/agentes/estado-atual.md` do assunto.
2. Confira o que já existe: o código da área, as specs de `docs/specs/README.md` (não duplique uma spec) e os ADRs de `docs/adr/README.md` que o assunto toca.
3. Confira no contrato (OpenAPI, schema, código do outro sistema) cada endpoint ou integração de que a funcionalidade precisa. O que não existe vai para "Pendências de outros times", nunca para um critério como se existisse.
4. Liste o que o pedido não responde. Pergunte ao usuário o que bloqueia o comportamento principal; o resto vai para "Riscos e perguntas", com os `CA-N` que cada pergunta bloqueia.

## 2. Escrever

1. Copie `docs/modelos/spec.md` para `docs/specs/SPEC-NNN-<slug>.md`, com o próximo número livre de `docs/specs/README.md` (nunca reaproveite um número), e acrescente a linha no índice com **Situação: rascunho**.
2. Preencha o cabeçalho; escolha um só **Tipo** (`feat` ou `fix`). **Issue** fica `—`: o workflow cria a issue quando a spec aprovada chegar à `develop`.
3. **Problema:** de quem é e como se sabe que existe, sem falar de solução.
4. **Critérios de aceite**, um comportamento por critério, no formato Dado / Quando / Então:
   - o "então" é observável: texto exato da tela ou da mensagem, rota, dado enviado ou gravado, status da resposta, item visível ou escondido. "Funciona corretamente", "mostra um erro" ou "exibe os dados" não servem;
   - comece pelo caminho principal (`CA-1`), depois as variações, os erros (recusa, sem permissão, dado inválido, falha de rede) e as bordas (lista vazia, limite, fuso, tela estreita);
   - textos da interface escritos como devem aparecer.
5. **Fora de escopo:** pelo menos um item, o que parece fazer parte e não entra agora.
6. Se a spec exige uma decisão que vale além dela (padrão novo, contorno de lacuna de outro sistema, regra que contraria a especificação), indique o ADR a escrever com a skill `registrar-decisao`.

## 3. Conferir

Rode a skill `revisar-spec` na spec e corrija os bloqueantes. Não troque a **Situação** para "aprovada": mostre o veredito ao dono e diga o próximo passo (ele aprova, e a spec entra na `develop` pelo PR próprio dela, branch `spec/NNN-<slug>`, título `docs(spec-NNN): <descrição>`, só `docs/`).

## Saída

O caminho da spec, o número de critérios, as perguntas abertas com os `CA-N` que bloqueiam, as pendências de outros times e o veredito da revisão.
