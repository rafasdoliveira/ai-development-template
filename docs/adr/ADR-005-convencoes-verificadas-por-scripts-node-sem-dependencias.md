# ADR-005 · Verificar as convenções com scripts Node sem dependências e hooks do git

- **Situação:** aceita
- **Data:** 2026-12-03
- **Decisores:** dono do template
- **Relacionadas:** ADR-003, ADR-004

## Contexto

O template serve a projetos de qualquer stack (Node, Python, Java, .NET). Nos projetos de origem, as convenções de commit, branch e PR eram verificadas por commitlint e Husky, que exigem `package.json` e `npm install`, e não cabem num projeto Python ou Java. As regras precisam valer igual no computador de quem desenvolve (hooks) e no CI (workflows), sem duas implementações.

## Decisão

- As regras ficam em scripts de `scripts/`, em Node puro (22+), sem dependências: `convencoes-git.mjs` (commit, branch, título e destino do PR, PR da spec), `bloquear-segredos.mjs`, `labels.mjs` e `issues-das-specs.mjs`. Cada um tem testes com `node:test` (`node --test "scripts/*.test.mjs"`), que o CI roda.
- Os hooks ficam em `.githooks/` (`commit-msg`, `pre-commit`, `pre-push`), em `sh`, chamando os scripts. O `node scripts/configurar.mjs` liga a pasta com `git config core.hooksPath .githooks`.
- Os workflows chamam os mesmos scripts, e os scripts falam com a API do GitHub pelo `fetch` do Node, sem o `gh`, para rodar também em runner self-hosted.
- Projeto que já usa outro gerenciador de hooks (Husky, pre-commit, Lefthook) chama os scripts de lá.

## Alternativas consideradas

- **commitlint e Husky:** exigem o ecossistema npm no projeto.
- **Framework pre-commit (Python):** exige Python, e as regras de PR no CI ficariam em outra linguagem.
- **Scripts em shell:** frágeis no Windows e difíceis de testar.

## Consequências

- **Ganhamos:** a mesma regra no hook e no CI, testada, em qualquer stack, com uma única exigência (Node 22+).
- **Pagamos:** quem não tem Node precisa instalá-lo; `core.hooksPath` é configuração local, então cada clone roda o `configurar.mjs` uma vez; os hooks podem ser pulados com `--no-verify`, e só o CI garante o PR.
- **Rever quando:** a equipe padronizar outro gerenciador de hooks em todos os projetos.
- **Regra no código:** `scripts/`, `.githooks/`, `.github/workflows/` e as seções "Comandos" e "Fluxo de trabalho" do `AGENTS.md`.
