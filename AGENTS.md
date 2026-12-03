# AGENTS.md — <nome-do-projeto>

<!--
Este arquivo é a fonte única das regras para qualquer agente de IA (Claude Code, Codex, Gemini
CLI, Cursor, Copilot...). Os trechos marcados com PREENCHER dependem do projeto: preencha-os
(a skill iniciar-projeto faz isso lendo o código) e apague os comentários. O resto é o processo
comum do template e vale como está; mude só por decisão registrada em ADR.
-->

## Visão geral

<!-- PREENCHER: o que o sistema faz, para quem, e com quais sistemas conversa (APIs, filas,
bancos). Duas a cinco frases. Diga onde está o contrato das integrações (OpenAPI, schema, proto)
e que o agente não inventa campos nem endpoints: confere no contrato. -->

## Stack

<!-- PREENCHER: linguagem e versão, framework, banco, bibliotecas que definem o jeito de
escrever o código (estado, formulários, ORM, HTTP), testes, lint e formatação, gerenciador de
pacotes e versão do runtime. Uma linha por item. -->

## Estrutura

<!-- PREENCHER: como o código é organizado (por feature, por camada, monorepo), o que vai em
cada pasta e as regras de dependência entre elas (quem pode importar de quem). -->

O inventário do que existe hoje, arquivo por arquivo, está em `docs/agentes/mapa-do-codigo.md`: consulte-o para achar onde cada coisa mora e atualize-o no mesmo PR que criar, mover ou remover arquivos.

## Comandos

<!-- PREENCHER: os comandos do projeto. Diga qual usar para rodar os testes uma única vez (sem
modo watch) e como rodar um arquivo só. -->

| Para                       | Comando                                    |
| -------------------------- | ------------------------------------------ |
| Instalar dependências      | `<comando>`                                |
| Rodar localmente           | `<comando>`                                |
| Testes (execução única)    | `<comando>`                                |
| Um arquivo de teste        | `<comando> <arquivo>`                      |
| Lint                       | `<comando>`                                |
| Checagem de tipos          | `<comando>`                                |
| Build                      | `<comando>`                                |
| Testes dos scripts do repo | `node --test "scripts/*.test.mjs"`         |
| Configurar o clone         | `node scripts/configurar.mjs`              |
| Conferir permissões        | `node scripts/permissoes.mjs`              |
| Conferir referências       | `node scripts/conferir-docs.mjs`           |
| Aplicar um perfil de stack | `node scripts/aplicar-perfil.mjs <perfil>` |

`node scripts/configurar.mjs` roda uma vez por clone: liga os hooks de `.githooks/` e cria o link `.claude/skills` (ver "Agentes de IA"). Os scripts de `scripts/` são Node puro (22+), sem dependências, para funcionar em qualquer stack.

## Convenções de código

<!-- PREENCHER: nomes (idioma, caixa), padrões da linguagem e do framework, como tratar erros,
onde ficam validações e chamadas externas. Prefira regras verificáveis ("componente nunca chama
o cliente HTTP") a conselhos ("escreva código limpo"). -->

Valem para qualquer stack:

- Leia o código vizinho antes de escrever: siga o padrão que já existe em vez de criar outro
- Antes de escrever um utilitário, procure se o projeto ou uma dependência já o tem
- Mudanças pequenas e focadas no escopo da issue; o que estiver fora vira outra issue
- Não adicione dependência sem justificar; não troque de gerenciador de pacotes

### Comentários no código

- Comente só o **porquê** que o código não consegue mostrar: comportamento surpreendente de biblioteca, motivo de segurança, decisão que parece erro, número mágico
- Nunca comente **o quê** o código faz: se precisa de explicação, melhore nomes ou extraia uma função
- `PENDENTE:` só no ponto exato onde a troca vai acontecer, numa linha; o acompanhamento fica em `docs/agentes/estado-atual.md` e nas issues
- Desativação de lint ou de checagem de tipos sempre com o motivo na mesma linha

## Testes

<!-- PREENCHER: framework, onde ficam os arquivos de teste, helpers e fábricas de dados que já
existem, o que mockar (a fronteira com o mundo externo, não as funções internas). -->

- Comportamento novo ganha teste novo; bug corrigido ganha um teste que o reproduz, escrito antes da correção e visto falhando
- Teste na camada mais baixa que prova o comportamento: regra de cálculo na função, chamada externa no cliente/service, o que a pessoa vê na tela
- Teste o comportamento observável, não detalhes internos
- Nunca apague, pule ou afrouxe um teste existente para fazê-lo passar
- Só dados fictícios em testes, fixtures e exemplos

### Padrão AAA (Arrange, Act, Assert)

- Cada seção marcada com um comentário (`Arrange`, `Act`, `Assert`) e separada por linha em branco
- Um único Act por teste; se precisar de duas ações, escreva dois testes
- Nada de asserção no Arrange nem ação nova no Assert; sem preparação específica, omita o `Arrange`
- Teste que prova um critério de spec começa com o código do critério: `CA-2 · recusa período acima de 31 dias`

## Dados sensíveis e segurança

<!-- PREENCHER: que dados pessoais ou sensíveis o sistema trata (LGPD) e regras específicas
(ex.: o que não pode ir para log, para o navegador ou para rota pública). -->

- Nunca registre dados pessoais, documentos, senhas ou tokens em log, mensagem de erro ou telemetria
- Mensagem de erro mostrada a quem usa não traz detalhe técnico (stack, SQL, payload)
- Segredos ficam em variáveis de ambiente; o `.env.example` lista as variáveis sem valores reais
- A autorização é sempre do backend; o que o frontend esconde é só experiência de uso

## Agentes de IA

As regras deste arquivo valem para qualquer agente. O `CLAUDE.md` e o `GEMINI.md` só importam este arquivo (`@AGENTS.md`); Codex, Cursor, Copilot e outros leem o `AGENTS.md` direto (ADR-002). Como cada ferramenta é configurada está em `docs/agentes/ferramentas.md`.

- **Permissões:** Claude Code em `.claude/settings.json`; Codex em `.codex/config.toml` e `.codex/rules/default.rules`; Gemini CLI em `.gemini/settings.json`, `.gemini/policies/project.toml` e `.geminiignore`. Ao mudar uma permissão, mude nas três e acrescente um exemplo dela em `.agents/permissoes.json`: o `node scripts/permissoes.mjs` simula as três ferramentas e o CI falha se alguma decidir diferente (ADR-006)
- **Skills** em `.agents/skills/` (o `.claude/skills` é um link para lá, criado pelo `node scripts/configurar.mjs`; no Windows, ligue o Modo de Desenvolvedor antes). Nas ferramentas sem suporte a skills, leia o `SKILL.md` indicado em "Referências" e siga-o como roteiro
- **Subagentes** em `.claude/agents/`; nas outras ferramentas, siga o arquivo do agente como checklist
- **Tamanho:** este arquivo fica abaixo de 48 KB (o Codex lê no máximo 64 KiB com o `project_doc_max_bytes` do `.codex/config.toml` e corta o resto). Inventário, pendências e detalhes de um assunto vão para `docs/agentes/`, com uma linha em "Referências" dizendo quando ler. Todo caminho citado entre crases (`docs/...`, `scripts/...`) precisa existir: o `node scripts/conferir-docs.mjs` confere no CI
- **Sem coautoria de IA:** commits, PRs, issues e comentários não levam `Co-Authored-By`, "Generated with ...", "🤖" nem outra marca de agente (ADR-003). O hook `commit-msg` recusa o commit com essas marcas

As três configurações bloqueiam a leitura de `.env` (exceto `.env.example`), chaves privadas e `logs/`; proíbem `git push`, `git push --force`, `git reset --hard` e remoção recursiva; pedem confirmação para `git commit`, para os comandos do `gh` que criam ou alteram algo no GitHub e para a edição de `.github/` e `.githooks/`; e liberam as consultas (`git status`, `git diff`, `git log`, `gh issue list` e `view`, `gh pr list`, `view`, `diff` e `checks`) e os testes dos scripts.

<!-- PREENCHER: ao definir os comandos do projeto, libere nas três ferramentas os de
verificação (lint, testes, build) e peça confirmação para os que instalam pacotes, com um
exemplo de cada em .agents/permissoes.json. Os perfis de perfis/ já trazem isso pronto. -->

## Specs e decisões

Fluxo e modelos em `docs/README.md` (motivo no ADR-001).

- `docs/specs/`: **o que** uma funcionalidade faz, em critérios `CA-N` (Dado / Quando / Então). Funcionalidade nova ou mudança de comportamento com várias regras começa por uma spec; ajuste pequeno e bug de causa óbvia seguem só com a issue
- A skill `revisar-spec` revisa; só o dono aprova (**Situação: aprovada**), nunca o agente. A spec aprovada entra na `develop` num PR só de `docs/` (branch `spec/NNN-<slug>`, título `docs(spec-NNN): <descrição>`, sem issue), e o workflow `issues-das-specs.yml` cria a issue da implementação, com os `CA-N` em checklist (ADR-004). A skill `implementar-spec` usa essa issue e escreve o teste de cada critério antes do código
- `docs/adr/`: **por que** o sistema é assim. Decisão que afeta mais de uma parte do sistema, depende de outro time ou sistema, contraria um requisito ou é cara de reverter vira ADR no mesmo PR. Leia o ADR antes de mudar uma regra que ele cita; ADR aceito não é reescrito, um novo o substitui
- `docs/postmortems/`: falha que chegou a quem usa, sem culpados nem dados pessoais

## Fluxo de trabalho

Toda alteração de código está ligada a uma issue do GitHub e a uma branch própria. As branches saem da `develop` e os PRs voltam para ela; a `main` só recebe o que vai para produção.

O `gh` recebe textos longos (corpo de issue, PR, comentário e mensagem de commit) por arquivo: grave o texto num arquivo temporário fora do repositório e passe o caminho (`--body-file <arquivo>`, `git commit -F <arquivo>`). Isso funciona igual no bash e no PowerShell, e evita `\n` literal no texto.

### 1. Issue (antes de começar)

1. Procure uma issue aberta para a tarefa: `gh issue list --state open --search "<palavras-chave>"`. Se o usuário citou um número, confira com `gh issue view <N>`
2. Se não existir, crie no padrão dos modelos de `.github/ISSUE_TEMPLATE/`:
   - Título: `<tipo>: <resumo>`, em minúsculas, sem ponto final e sem o número (ex.: `feat: exportar vendas em csv`). `<tipo>` é um dos tipos de commit (ver "5. Commits")
   - Labels: o `<tipo>` e, se a issue for aberta por agente de IA, `agent`
   - Corpo, conforme o tipo:
     - `feat` (modelo `feature.yml`): `## Contexto`, `## O que fazer`, `## Critérios de aceite` e, se houver, `## Fora do escopo`
     - `fix` (modelo `bug.yml`): `## Comportamento atual`, `## Comportamento esperado`, `## Como reproduzir` e `## Critérios de aceite`
     - demais tipos (modelo `tarefa.yml`): `## Contexto`, `## O que fazer` e `## Critérios de aceite`
   - Critérios de aceite verificáveis, em checklist (`- [ ] ...`). Referências (spec, endpoint, tela, issue relacionada) vão no Contexto
   - Comando: `gh issue create --title "<tipo>: <resumo>" --label "<tipo>,agent" --body-file <arquivo>`
3. Uma issue por entrega. Entrega grande vira sub-issues de uma issue pai; trabalho fora do escopo vira outra issue

### 2. Branch

Crie a branch ligada à issue, a partir da `develop`: `gh issue develop <N> --base develop --name <N>-<slug> --checkout`. O `<slug>` resume o título em minúsculas, sem acento e com hífens (ex.: `21-exportar-vendas-em-csv`). Se já estiver na branch da issue, siga nela. Se houver alterações não commitadas de outra tarefa, avise antes de trocar de branch.

O hook `pre-push` recusa a branch fora do padrão `<N>-<slug>` (aceita também `develop`, `main`, `spec/NNN-<slug>`, `hotfix/<slug>`, `dependabot/...` e as `revert-...` do GitHub); as regras ficam em `scripts/convencoes-git.mjs`.

### 3. Durante o desenvolvimento

- Leia o código relacionado e o `docs/agentes/estado-atual.md` do assunto antes de alterar
- Mudanças pequenas e focadas no escopo da issue
- Ao mudar arquitetura, estrutura ou convenções, atualize este arquivo (ou a referência em `docs/agentes/`) no mesmo PR
- Os testes podem ser escritos pelo agente `escritor-testes`, que só cria e altera testes e relata o bug que encontrar sem corrigi-lo
- Antes de concluir, o agente `revisor-codigo` revisa o diff (contra a spec e os ADRs, quando houver)

### 4. Verificação (antes de concluir)

<!-- PREENCHER: os comandos de verificação, na ordem, e as metas de qualidade (cobertura
mínima, quality gate, alertas que já ocorreram no projeto e devem ser evitados de antemão). -->

Rode lint, checagem de tipos e a suíte de testes inteira (ver "Comandos"), e, se mexeu em `scripts/`, nas permissões ou na documentação, `node --test "scripts/*.test.mjs"`, `node scripts/permissoes.mjs` e `node scripts/conferir-docs.mjs`:

- Erros e avisos são corrigidos no mesmo PR; não deixe para depois nem silencie sem justificar
- Não declare a tarefa concluída com algum deles falhando; falha que já existia antes da sua mudança é relatada, não escondida

### 5. Commits

- Conventional Commits, em minúsculas, com o número da issue no escopo: `<tipo>(#<N>): <descrição>` (ex.: `fix(#21): busca ignora acentos no nome`). Validado pelo hook `commit-msg`
- Tipos: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`. Mudança que quebra compatibilidade leva `!`: `feat(#21)!: ...`
- Sem `Co-Authored-By` nem outra marca de IA na mensagem (ver "Agentes de IA")
- Não use `--no-verify` para pular os hooks
- O `pre-commit` recusa o commit com arquivo `.env` (exceto o `.env.example`), chave privada, chave SSH ou banco local, e com token conhecido nas linhas adicionadas (`scripts/bloquear-segredos.mjs`). Achado falso vira ajuste no script, nunca `--no-verify`
- Commit só quando o usuário pedir

### 6. Pull request (ao finalizar)

Agentes não fazem push (bloqueado nas três configurações): ao terminar, informam ao usuário os comandos para enviar a branch e abrir o PR, com o corpo no modelo `.github/pull_request_template.md`:

```bash
git push -u origin <N>-<slug>
gh pr create --base develop --title "<tipo>(#<N>): <resumo>" --body-file <arquivo>
```

- O workflow `convencoes-pr.yml` confere o título (`<tipo>(#<N>): <resumo>`; vários números como `(#106, #107)`), o nome da branch e o destino: PR só para a `develop`, e para a `main` só da `develop` ou de `hotfix/*`. Exceções ao `(#<N>)` no título: o PR da spec (`docs(spec-NNN): ...`, que só pode mexer em `docs/`), o do Dependabot (`<tipo>(deps): ...`) e o de release (`chore(release): vX.Y.Z`, só da `develop`)
- Labels do PR: o workflow `labels-do-pr.yml` aplica sozinho o tipo (pelo título), `breaking` (pelo `!`), `spec`, `hotfix` e `release`. As manuais (`agent`, `bloqueada`...) ficam. As labels do repositório ficam em `.github/labels.json`, sincronizadas pelo `sincronizar-labels.yml`; label nova entra nesse arquivo
- `Closes #<N>` no corpo liga o PR à issue
- Decisões relevantes tomadas durante a tarefa ficam registradas em comentário na issue (`gh issue comment <N> --body-file <arquivo>`)

### 7. Versões e releases

A `main` só recebe o que vai para produção, e cada ida vira uma versão (ADR-008):

- A versão segue o SemVer (`X.Y.Z`) e mora num arquivo do projeto: `VERSION`, `package.json`, `pyproject.toml`, `pom.xml`, Gradle, `Cargo.toml` ou `.csproj`/`Directory.Build.props`. O `node scripts/versao.mjs mostrar` diz qual arquivo vale; com mais de um e versões diferentes, o arquivo certo é apontado em `.github/versao.json` (`{ "arquivo": "<caminho>" }`)
- Antes da produção, a versão fica na faixa `0.x`: `feat` ou quebra sobe o minor, só `fix` sobe o patch. A `1.0.0` fica para a primeira ida a produção
- A versão sobe na `develop`, no PR de alguma issue ou num PR próprio de `chore`, antes do release
- Release: PR da `develop` para a `main` com o título `chore(release): vX.Y.Z`, sem issue, mergeado com merge commit (nunca squash). O `convencoes-pr.yml` recusa a versão que já tem tag, que é menor que a última ou que difere do título
- Com o CI verde na `main`, o `release.yml` cria a tag `vX.Y.Z` e o GitHub Release, com as notas geradas pelos PRs e agrupadas pelas labels de tipo (`.github/release.yml`). Não crie tag nem release à mão
- Hotfix: branch `hotfix/<slug>` saída da `main`, com a versão de patch, PR para a `main` e depois para a `develop`

<!-- PREENCHER: o que acontece depois do release (deploy, imagem, publicação), se houver. -->

## Referências

Leia a referência antes de mexer no assunto dela. Elas fazem parte das regras do projeto, como este arquivo.

| Arquivo                                                       | Quando ler                                                                                       |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `docs/agentes/estado-atual.md`                                | Antes de começar qualquer tarefa: o que está em transição, pendente ou diferente do combinado    |
| `docs/agentes/mapa-do-codigo.md`                              | Para achar onde cada coisa mora; atualize ao criar, mover ou remover arquivos                    |
| `docs/agentes/ferramentas.md`                                 | Ao configurar uma ferramenta de IA ou mudar uma permissão                                        |
| `.agents/skills/iniciar-projeto/SKILL.md`                     | Skill: preencher os trechos PREENCHER deste arquivo a partir do código                           |
| `perfis/README.md`                                            | Ao adotar uma stack ou criar um perfil para ela (permissões, CI, hooks prontos)                   |
| `.agents/skills/implementar-mudanca/SKILL.md`                 | Skill: qualquer alteração de código (fluxo do começo ao fim)                                     |
| `.agents/skills/escrever-spec/SKILL.md`                       | Skill: escrever uma spec a partir de um pedido ou de uma especificação                           |
| `.agents/skills/revisar-spec/SKILL.md`                        | Skill: revisar uma spec antes da aprovação                                                       |
| `.agents/skills/implementar-spec/SKILL.md`                    | Skill: implementar uma spec aprovada, critério por critério                                      |
| `.agents/skills/registrar-decisao/SKILL.md`                   | Skill: escrever um ADR ou um postmortem                                                          |
| `.claude/agents/revisor-codigo.md`                            | Agente: revisar o diff antes de concluir                                                         |
| `.claude/agents/escritor-testes.md`                           | Agente: escrever ou completar os testes dos arquivos alterados, sem mexer no código de produção  |
| `docs/README.md`, `docs/adr/README.md`                        | Ao escrever spec, ADR ou postmortem; antes de mudar regra citada por ADR                         |
| `.github/ISSUE_TEMPLATE/`, `.github/pull_request_template.md` | Ao criar issue ou montar o corpo do PR                                                           |

## Não faça

- Não leia `.env` por nenhum meio (ferramentas de leitura, shell ou scripts); para saber quais variáveis existem, consulte o `.env.example`
- Não commite `.env`, chaves ou bancos locais
- Não altere código sem issue e branch próprias
- Não crie issue duplicada: procure antes (passo 1 do "Fluxo de trabalho")
- Não feche issue sem um PR associado
- Não faça push, force push nem reescreva histórico compartilhado
- Não altere `.github/workflows/`, `.githooks/` ou arquivos de deploy sem pedido explícito
- Não desative regras de lint ou testes sem explicar o motivo
- Não aprove uma spec nem aceite um ADR: só o dono faz isso
- Não adicione `Co-Authored-By` nem outra marca de agente de IA em commits, PRs ou issues
