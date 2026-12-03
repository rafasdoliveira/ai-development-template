# ADR-008 · Ler a versão do arquivo do projeto e publicar o release quando o CI da main passa

- **Situação:** aceita
- **Data:** 2026-12-03
- **Decisores:** dono do template
- **Relacionadas:** ADR-005, #1

## Contexto

A `develop` é a branch de trabalho e a `main` recebe só o que vai para produção. Cada ida para a `main` precisa virar uma versão identificável, com tag e notas, sem depender de alguém lembrar dos passos. Cada stack guarda a versão num lugar (`package.json`, `pyproject.toml`, `pom.xml`, Gradle, `Cargo.toml`, `.csproj`), e o template não pode escolher um.

## Decisão

- A versão segue o SemVer e mora num arquivo do projeto. `scripts/versao.mjs` acha o arquivo sozinho entre os formatos conhecidos (ou um `VERSION` simples); com mais de um arquivo e versões diferentes, o arquivo certo é apontado em `.github/versao.json`.
- Ela sobe na `develop`, antes do release. O release é um PR da `develop` para a `main` com o título `chore(release): vX.Y.Z`, mergeado com merge commit.
- Em todo PR para a `main` (release ou hotfix), o `convencoes-pr.yml` confere que a versão não tem tag, não é menor que a última e, no release, é a mesma do título.
- Quando o CI da `main` termina verde, o `release.yml` (pelo `workflow_run`) cria a tag `vX.Y.Z` no commit que passou e o GitHub Release com as notas geradas pelos PRs, agrupadas pelas labels de tipo. Se a tag já existe, não faz nada.

## Alternativas consideradas

- **release-please:** abre na `main` um PR com a versão e o CHANGELOG; com a `develop` como branch de trabalho, esse commit precisa voltar para a `develop` a cada release, e o merge de volta costuma dar conflito.
- **semantic-release (versão calculada pelos commits):** a versão deixa de estar no código revisado, e muitos builds leem a versão do manifesto.
- **Tag criada à mão:** depende de lembrar dos passos, e a tag pode sair num commit que não passou no CI.

## Consequências

- **Ganhamos:** cada ida para a `main` vira tag e release com notas, só depois do CI verde, sem passo manual; a versão no código é a mesma da tag, em qualquer stack.
- **Pagamos:** alguém precisa subir a versão antes do PR de release (o PR fica vermelho e diz o motivo se esquecer); o `workflow_run` só vale pelo arquivo que está na branch padrão; o leitor de cada formato cobre o caso comum, e um projeto com a versão calculada no build aponta um `VERSION` em `.github/versao.json`.
- **Rever quando:** o projeto precisar de pré-releases (`-rc.N`) ou de deploy no release.
- **Regra no código:** `scripts/versao.mjs` e os testes dele, `.github/workflows/release.yml` e `convencoes-pr.yml`, `.github/release.yml`, `VERSION` e a seção "Versões e releases" do `AGENTS.md`.
