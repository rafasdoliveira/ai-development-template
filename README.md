# Template de desenvolvimento com IA

Base para projetos desenvolvidos com agentes de IA (Claude Code, Codex, Gemini CLI, Cursor, Copilot), sem amarrar a uma ferramenta nem a uma stack. Reúne o processo que já funcionou em projetos reais: regras num arquivo só, permissões equivalentes em cada ferramenta, specs com critérios que viram testes, decisões registradas no repositório e convenções de git conferidas por hook e por CI.

## O que vem pronto

| Peça                               | Onde                                                            | Para quê                                                                                  |
| ---------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Regras para todos os agentes       | `AGENTS.md` (+ `CLAUDE.md` e `GEMINI.md`, que só o importam)    | Uma fonte única: muda num lugar, vale para todas as ferramentas                           |
| Permissões                         | `.claude/settings.json`, `.codex/`, `.gemini/`, `.geminiignore` | Agente não faz push, não lê `.env`, pede confirmação para commit e para mexer no GitHub   |
| Skills                             | `.agents/skills/` (`.claude/skills` é um link)                  | Roteiros: iniciar o projeto, implementar mudança, escrever, revisar e implementar spec, registrar decisão |
| Subagentes                         | `.claude/agents/`                                               | `revisor-codigo` e `escritor-testes` (checklists nas outras ferramentas)                  |
| Specs, ADRs e postmortems          | `docs/`                                                         | O que fazer (critérios `CA-N`), por que é assim e o que falhou, versionados com o código |
| Hooks do git                       | `.githooks/`                                                    | Mensagem de commit, segredos no stage e nome da branch                                    |
| Workflows                          | `.github/workflows/`                                            | CI dos scripts, convenções do PR, labels automáticas, issue a partir da spec aprovada, release com tag e notas |
| Modelos de issue e PR, labels      | `.github/`                                                      | Issues e PRs no mesmo formato, labels versionadas em `labels.json`                        |
| Perfis por stack                   | `perfis/`                                                       | Permissões, CI, hooks e Dependabot prontos para Node, Python e Java; modelo para outras   |

Os scripts de `scripts/` são Node puro (22+), sem dependências, com testes em `node:test`: funcionam em projeto Node, Python, Java, .NET ou qualquer outro (ADR-005).

## Como usar

1. **Crie o repositório** a partir deste template (botão "Use this template" no GitHub, ou `gh repo create <nome> --template rafasdoliveira/ai-development-template --private --clone`). Para um projeto que já existe, copie os arquivos para ele.
2. **Configure o clone** (uma vez por clone; no Windows, ligue antes o Modo de Desenvolvedor, para o link das skills):

   ```bash
   node scripts/configurar.mjs
   ```

3. **Adapte ao projeto:** se houver um perfil para a stack, aplique-o (`node scripts/aplicar-perfil.mjs --listar`; ver `perfis/README.md`). Depois peça ao seu agente para rodar a skill `iniciar-projeto`, que também aplica o perfil se você não o fez. Ela preenche os trechos marcados com `PREENCHER` (visão geral, stack, estrutura, comandos, convenções, permissões dos comandos do projeto, CI) lendo o código, ou perguntando quando o repositório está vazio. Para conferir o que falta: `git grep -n PREENCHER`.
4. **No GitHub:**
   - crie a branch `develop` e deixe-a como padrão (`gh repo edit --default-branch develop`);
   - rode uma vez o workflow "Sincronizar labels" (Actions → Sincronizar labels → Run workflow);
   - se o plano permitir, exija na proteção da `develop` e da `main` os checks "Título, branch e destino" e "Scripts do repositório".
5. **Gemini CLI:** a política do projeto ainda precisa ser linkada no tier do usuário (ver `docs/agentes/ferramentas.md`).

## O fluxo, em resumo

```
pedido ──► spec (rascunho) ──► revisar-spec ──► dono aprova ──► PR só de docs/ ──► issue criada pelo workflow
                                                                                          │
   PR para develop ◄── revisor-codigo ◄── um teste por CA-N, antes do código ◄── branch <N>-<slug>
```

Tarefa pequena pula a spec: issue → branch `<N>-<slug>` → código e testes → verificação → PR. Os detalhes estão no `AGENTS.md` ("Fluxo de trabalho") e em `docs/README.md`.

## Convenções

| O quê        | Padrão                                                      | Conferido por                         |
| ------------ | ----------------------------------------------------------- | ------------------------------------- |
| Branch       | `<N>-<slug>` saída da `develop` (`spec/NNN-<slug>`, `hotfix/<slug>`) | hook `pre-push`, `convencoes-pr.yml` |
| Commit       | `<tipo>(#<N>): <descrição>`, Conventional Commits, sem coautoria de IA | hook `commit-msg`              |
| Título do PR | `<tipo>(#<N>): <resumo>`                                    | `convencoes-pr.yml`                   |
| Destino      | PR para a `develop`; para a `main` só da `develop` ou de `hotfix/*` | `convencoes-pr.yml`           |
| Versão       | SemVer no arquivo do projeto; release pelo PR `chore(release): vX.Y.Z` para a `main` | `convencoes-pr.yml`, `release.yml` |
| Segredos     | nada de `.env`, chaves ou tokens no commit                  | hook `pre-commit`                     |

## Decisões do template

Estão em `docs/adr/`, com os números 001 a 019 reservados ao template: specs e decisões no repositório, `AGENTS.md` como fonte única, commits sem coautoria de IA, issue criada a partir da spec aprovada, convenções verificadas por scripts sem dependências e permissões conferidas por exemplos. Os ADRs do projeto começam no 020.

## Desenvolvendo o template

```bash
node --test "scripts/*.test.mjs"
node scripts/labels.mjs validar
node scripts/permissoes.mjs
node scripts/conferir-docs.mjs
```
