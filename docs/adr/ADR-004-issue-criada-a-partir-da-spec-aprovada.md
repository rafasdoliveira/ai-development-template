# ADR-004 · Criar a issue da implementação a partir da spec aprovada

- **Situação:** aceita
- **Data:** 2026-12-03
- **Decisores:** dono do template
- **Relacionadas:** ADR-001

## Contexto

Se a spec entra no repositório junto com o código, no PR da implementação, a spec aprovada só existe fora da `develop` até o código ficar pronto, e a issue depende de alguém criá-la à mão copiando os critérios. Para a issue sair da spec, a spec precisa chegar à `develop` antes do código, num PR que ainda não tem issue.

## Decisão

- A spec aprovada entra na `develop` num PR próprio, só de `docs/`: a branch é `spec/NNN-<slug>` e o título é `docs(spec-NNN): <descrição>`, sem issue. O `convencoes-pr.yml` aceita esse formato só quando a branch e o título têm o mesmo número e o PR não mexe em nada fora de `docs/`.
- No push da `develop` que muda `docs/specs/`, o workflow `issues-das-specs.yml` cria a issue de cada spec com **Situação: aprovada**, sem número no campo **Issue** e sem issue (aberta ou fechada) que tenha `**Spec:** SPEC-NNN` no corpo. A issue tem o título `<tipo>: <título da spec>`, as labels do tipo e `spec`, o link da spec, os `CA-N` em checklist e o "Fora de escopo".
- O workflow não faz commit na `develop`: a skill `implementar-spec` acha a issue pela marca `**Spec:** SPEC-NNN` e preenche o campo **Issue** no primeiro commit da branch `<N>-<slug>`.

## Alternativas consideradas

- **Issue de docs antes do PR da spec:** mantém a regra de "toda mudança tem issue", mas gera duas issues por spec, e a de docs não diz nada além do título do PR.
- **Issue criada pela skill, com o `gh`:** depende de alguém rodar a skill, e a spec aprovada fica fora da `develop` até o código ficar pronto.
- **Título `SPEC-NNN · <título>` na issue:** foge do padrão `<tipo>: <resumo>` das demais issues; a marca no corpo basta para evitar duplicadas.

## Consequências

- **Ganhamos:** a spec aprovada fica versionada na `develop`, revisada no próprio PR, e a issue nasce dela sem passo manual, com os critérios iguais aos da spec.
- **Pagamos:** um PR a mais por spec e uma exceção à regra "toda mudança tem issue", restrita a `docs/`.
- **Rever quando:** a equipe preferir abrir a issue antes da spec ou usar um Project para o estado das specs.
- **Regra no código:** `scripts/issues-das-specs.mjs`, `conferirPrDaSpec` em `scripts/convencoes-git.mjs`, `.github/workflows/issues-das-specs.yml` e `convencoes-pr.yml`, o fluxo em `docs/README.md` e a skill `implementar-spec`.
