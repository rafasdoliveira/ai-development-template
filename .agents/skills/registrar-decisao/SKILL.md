---
name: registrar-decisao
description: Escreve um ADR em docs/adr/ ou um postmortem em docs/postmortems/, nos modelos de docs/modelos/, e atualiza o índice. Use quando uma tarefa tomar uma decisão que vale além dela, quando pedirem para registrar, documentar ou justificar uma decisão de arquitetura, ou quando uma falha chegar a quem usa o sistema e precisar ser analisada.
---

# Registrar decisão

## ADR

Quando: decisão que afeta mais de uma parte do sistema, depende de outro time ou sistema, contraria um requisito ou seria cara de reverter (`docs/README.md`).

1. Confira o índice `docs/adr/README.md`: se um ADR aceito já trata do assunto, a decisão nova o **substitui** (ADR novo, e o antigo passa a "substituída por ADR-NNN" na situação e no índice). ADR aceito nunca é reescrito.
2. Copie `docs/modelos/adr.md` para `docs/adr/ADR-NNN-<slug>.md`, com o próximo número livre, e acrescente a linha no índice.
3. Escreva:
   - **Contexto:** fatos que forçaram a decisão, compreensíveis por quem não participou da conversa;
   - **Decisão:** no presente, concreta o bastante para conferir no código;
   - **Alternativas:** pelo menos uma real, com o motivo da recusa;
   - **Consequências:** o que se ganha, o que se paga (pelo menos uma negativa), quando rever e onde a regra aparece (arquivo, teste, hook, seção do `AGENTS.md`).
4. **Situação:** "proposta". Só o dono muda para "aceita"; agente de IA nunca aceita um ADR.
5. Se a decisão muda uma regra do dia a dia, atualize o `AGENTS.md` no mesmo PR, citando o ADR.

## Postmortem

Quando: falha que chegou a quem usa o sistema, em qualquer ambiente compartilhado, ou que demorou a ser entendida.

1. Copie `docs/modelos/postmortem.md` para `docs/postmortems/PM-NNN-<slug>.md`, com o próximo número livre, e acrescente a linha em `docs/postmortems/README.md`.
2. Sem culpados: descreva o que o sistema permitiu acontecer, não quem errou.
3. Sem dados pessoais, de clientes, senhas, tokens ou passo a passo de exploração. Mensagens de erro reais entram sem os dados sensíveis.
4. Separe o fato comprovado (com a evidência) da hipótese.
5. Toda causa tem pelo menos uma ação, com o lugar onde ela será feita e a issue.
6. Diga a condição para encerrar o postmortem.

## Saída

O caminho do documento, a situação e o que precisa do dono (aceitar o ADR, priorizar as ações do postmortem).
