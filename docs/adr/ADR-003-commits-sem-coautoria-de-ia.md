# ADR-003 · Não marcar coautoria de IA em commits, PRs e issues

- **Situação:** aceita
- **Data:** 2026-12-03
- **Decisores:** dono do template

## Contexto

As ferramentas de IA acrescentam por padrão `Co-Authored-By`, "Generated with ..." e emojis de agente em commits, PRs e comentários. A equipe quer o histórico e o GitHub sem essas marcas: quem responde pela mudança é a pessoa que a revisou e enviou.

## Decisão

Commits, PRs, issues e comentários não levam marca de coautoria de IA. O hook `commit-msg` recusa a mensagem com `Co-Authored-By` ou "Generated with/by <ferramenta>", e o Claude Code vem configurado para não incluí-las (`attribution` vazio no `.claude/settings.json`). Issues abertas por agente levam a label `agent`, que é a forma combinada de saber a origem.

## Alternativas consideradas

- **Só instruir os agentes:** a instrução pode ser ignorada; o hook garante nos commits.
- **Manter a coautoria:** dá visibilidade ao uso de IA, mas polui o histórico e o GitHub; a label `agent` cobre a necessidade de rastrear.

## Consequências

- **Ganhamos:** histórico uniforme, sem depender da configuração de cada pessoa.
- **Pagamos:** a configuração padrão das ferramentas precisa ser desligada em cada repositório, e a marca em PRs e issues não tem bloqueio automático.
- **Rever quando:** houver exigência (contratual, legal ou da equipe) de registrar a participação de IA em cada commit.
- **Regra no código:** `conferirMensagemDeCommit` em `scripts/convencoes-git.mjs` (hook `.githooks/commit-msg`); `attribution` e `includeCoAuthoredBy` no `.claude/settings.json`; seção "Agentes de IA" do `AGENTS.md`.
