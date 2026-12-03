# Perfis por stack

Trechos prontos para a stack do projeto: permissões das ferramentas de IA, `.gitignore`, pre-commit, Dependabot e um job de CI (ADR-007). O template continua agnóstico; o perfil só poupa o trabalho de escrever o que toda equipe daquela stack escreveria.

| Perfil              | Stack                                       |
| ------------------- | ------------------------------------------- |
| [`node`](node/)     | Node.js e TypeScript, com npm, pnpm ou yarn |
| [`python`](python/) | Python com pip, uv ou Poetry, pytest e Ruff |
| [`java`](java/)     | Java ou Kotlin com Maven ou Gradle          |

## Aplicar

```bash
node scripts/aplicar-perfil.mjs --listar
node scripts/aplicar-perfil.mjs <perfil>
```

O script gera as regras nos três formatos de ferramenta, acrescenta os trechos entre marcadores `>>> perfil: <nome>` e `<<< perfil: <nome>` e confere as permissões no fim. Pode ser rodado de novo sem duplicar nada, e mais de um perfil pode ser aplicado (ex.: `node` e `python` num monorepo). Para tirar um perfil, apague os trechos entre os marcadores e as regras dele no `.claude/settings.json` e em `.agents/permissoes.json`.

Depois de aplicar, a skill `iniciar-projeto` (ou você) preenche a tabela "Comandos" do `AGENTS.md` com a sugestão do README do perfil e ajusta o job de CI aos comandos reais do projeto. Num projeto já configurado, a pasta `perfis/` pode ser apagada.

## Criar um perfil

Copie [`_modelo/`](_modelo/) e siga o README dele. Um perfil é só dados (`perfil.json`) e um job de CI: não precisa conhecer o formato de nenhuma ferramenta de IA.
