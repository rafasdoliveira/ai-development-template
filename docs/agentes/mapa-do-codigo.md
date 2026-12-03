# Mapa do código

Onde cada coisa mora, para o agente achar sem varrer o repositório. Atualize no mesmo PR que criar, mover ou remover arquivos (AGENTS.md, "Estrutura").

Uma linha por arquivo ou pasta relevante, dizendo o que ele faz em poucas palavras. Arquivos de teste e gerados não entram.

## Infraestrutura do repositório

| Caminho                     | O que é                                                                          |
| --------------------------- | -------------------------------------------------------------------------------- |
| `AGENTS.md`                 | Regras para todos os agentes de IA; `CLAUDE.md` e `GEMINI.md` só o importam      |
| `.agents/skills/`           | Skills (roteiros de tarefa); `.claude/skills` é um link para cá                  |
| `.claude/agents/`           | Subagentes: `revisor-codigo` e `escritor-testes`                                 |
| `.claude/`, `.codex/`, `.gemini/`, `.geminiignore` | Permissões de cada ferramenta de IA, equivalentes entre si |
| `.githooks/`                | Hooks do git (`commit-msg`, `pre-commit`, `pre-push`), ligados pelo `configurar` |
| `.github/workflows/`        | CI, convenções do PR, labels do PR, labels, issues das specs e release           |
| `.github/ISSUE_TEMPLATE/`   | Modelos de issue: `feature`, `bug` e `tarefa`                                    |
| `.github/labels.json`       | Todas as labels do repositório (nome, cor, descrição)                            |
| `scripts/configurar.mjs`    | Configura o clone: hooks e link das skills                                       |
| `scripts/convencoes-git.mjs`| Regras de commit, branch, título e destino do PR                                 |
| `scripts/bloquear-segredos.mjs` | Bloqueia `.env`, chaves e tokens no commit                                   |
| `scripts/labels.mjs`        | Labels automáticas do PR e sincronização do `labels.json`                        |
| `scripts/issues-das-specs.mjs` | Cria a issue de cada spec aprovada                                            |
| `scripts/versao.mjs`        | Lê a versão do projeto, confere no PR para a `main` e publica o release          |
| `VERSION`                   | Versão do template; num projeto, apague se a versão morar no manifesto           |
| `scripts/github.mjs`        | Chamadas à API do GitHub pelo `fetch`                                            |
| `scripts/permissoes.mjs`    | Confere se as três ferramentas de IA decidem igual (`.agents/permissoes.json`)   |
| `scripts/conferir-docs.mjs` | Confere se todo arquivo citado na documentação existe                            |
| `scripts/toml.mjs`          | Leitor mínimo de TOML usado pelos scripts                                        |
| `scripts/aplicar-perfil.mjs`| Aplica um perfil de `perfis/` às ferramentas de IA, hooks, Dependabot e CI       |
| `perfis/`                   | Perfis por stack (`node`, `python`, `java`) e o modelo para criar outros         |
| `.agents/permissoes.json`   | Exemplos da decisão esperada nas ferramentas de IA                               |
| `docs/`                     | Specs, ADRs, postmortems, modelos e estes documentos de apoio                    |

## Código do projeto

<!-- PREENCHER: uma tabela por área (feature, módulo, app ou pacote). -->
