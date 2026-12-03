# Ferramentas de IA

Como cada ferramenta encontra as regras, as skills e as permissões deste repositório. As regras são uma só, no `AGENTS.md` (ADR-002); o que muda entre as ferramentas é só onde cada uma procura.

## O que cada ferramenta lê

| Ferramenta     | Regras                                        | Skills                                          | Subagentes                  | Permissões                                                                 |
| -------------- | --------------------------------------------- | ----------------------------------------------- | --------------------------- | -------------------------------------------------------------------------- |
| Claude Code    | `CLAUDE.md` → `@AGENTS.md`                    | `.claude/skills` (link para `.agents/skills`)   | `.claude/agents/`           | `.claude/settings.json`                                                    |
| Codex          | `AGENTS.md`                                   | `.agents/skills/`                               | arquivo do agente como checklist | `.codex/config.toml`, `.codex/rules/default.rules` (projeto confiável)  |
| Gemini CLI     | `GEMINI.md` → `@AGENTS.md`                    | `SKILL.md` lido como roteiro                    | arquivo do agente como checklist | `.gemini/settings.json`, `.gemini/policies/project.toml`, `.geminiignore` |
| Cursor         | `AGENTS.md`                                   | `SKILL.md` lido como roteiro                    | arquivo do agente como checklist | configuração do usuário                                               |
| GitHub Copilot | `AGENTS.md`                                   | `SKILL.md` lido como roteiro                    | arquivo do agente como checklist | configuração do usuário                                               |

Ferramenta nova que não lê o `AGENTS.md`: crie o arquivo que ela lê contendo só a importação ou uma linha mandando ler o `AGENTS.md`, nunca uma cópia das regras.

## Permissões

As três configurações versionadas são equivalentes. O que elas fazem:

| Ação                                                                 | Decisão                |
| -------------------------------------------------------------------- | ---------------------- |
| Ler ou editar `.env*` (exceto `.env.example`), chaves e `logs/`      | bloqueado              |
| `git push`, `git reset --hard`, `git clean`, remoção recursiva       | bloqueado              |
| `git commit`                                                         | pede confirmação       |
| `gh` que cria ou altera algo (issue, PR, label, release, workflow)  | pede confirmação       |
| Editar `.github/`, `.githooks/` e as configurações das ferramentas   | pede confirmação       |
| `git status`, `diff`, `log`, `show`; `gh issue`/`pr` `list`, `view`, `diff`, `checks` | liberado |
| `node --test` (testes dos scripts)                                   | liberado               |

Ao mudar uma permissão, mude nas três: `.claude/settings.json` (nos dois shells, `Bash(...)` e `PowerShell(...)`), `.codex/rules/default.rules` (e `.codex/config.toml`, se for leitura de arquivo) e `.gemini/policies/project.toml` (e `.gemini/settings.json` ou `.geminiignore`). Depois acrescente um exemplo em `.agents/permissoes.json` e rode `node scripts/permissoes.mjs`.

### Como a conferência funciona

O `scripts/permissoes.mjs` lê os arquivos das três ferramentas e simula a decisão de cada uma para cada exemplo de `.agents/permissoes.json` (ADR-006):

- **Claude Code:** `deny` vence `ask`, que vence `allow`; sem regra, pergunta antes de rodar um comando e lê o arquivo. Os comandos são conferidos em `Bash(...)` e em `PowerShell(...)`.
- **Codex:** o `pattern` de cada `prefix_rule` comparado palavra a palavra; vale a mais restritiva. Sem regra, a decisão dependeria do modo de aprovação de cada pessoa, então o exemplo exige regra explícita. Arquivos, pelo perfil de `.codex/config.toml`.
- **Gemini CLI:** `tools.exclude` do `settings.json`, depois a regra de maior prioridade da política; sem regra, pergunta. Arquivos, pela política (`read_file`) e pelo `.geminiignore`.

A simulação cobre o que este repositório usa; se uma ferramenta mudar a forma de decidir, ajuste o script e os testes dele.

Particularidades:

- **Codex:** só carrega `.codex/` quando o projeto está marcado como confiável. O modo de aprovação fica no `~/.codex/config.toml` de cada pessoa; se ele definir `sandbox_mode`, remova-o para o perfil `projeto` valer.
- **Gemini CLI:** a pasta `.gemini/policies/` do projeto ainda não é carregada (google-gemini/gemini-cli#18186). Até isso mudar, link o arquivo no tier do usuário: `mkdir -p ~/.gemini/policies && ln -s "$PWD/.gemini/policies/project.toml" ~/.gemini/policies/<projeto>.toml`. O `settings.json` e o `.geminiignore` já cobrem parte das regras.
- **Claude Code:** `attribution` vazio tira a coautoria dos commits e PRs (ADR-003).

## Skills no Windows

O `.claude/skills` é um link simbólico. Sem o Modo de Desenvolvedor (Configurações → Sistema → Para desenvolvedores), o git o traz como um arquivo de texto com o caminho, e o Claude Code fica sem as skills, sem erro nenhum. Ligue o modo e rode `node scripts/configurar.mjs`, que recria o link e liga `core.symlinks`.

## Hooks com outro gerenciador

O `configurar.mjs` não sobrescreve um `core.hooksPath` existente (ex.: Husky). Nesse caso, chame os scripts do gerenciador do projeto:

| Hook         | Comando                                          |
| ------------ | ------------------------------------------------ |
| `commit-msg` | `node scripts/convencoes-git.mjs commit "$1"`    |
| `pre-commit` | `node scripts/bloquear-segredos.mjs --git`       |
| `pre-push`   | `node scripts/convencoes-git.mjs branch`         |
