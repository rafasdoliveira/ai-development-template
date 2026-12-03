# Perfil Node

Node.js e TypeScript, com npm, pnpm ou yarn.

```bash
node scripts/aplicar-perfil.mjs node
```

## O que entra

- **Permissões** (Claude Code, Codex e Gemini CLI): libera testes, lint, tipos, build e formatação; pede confirmação para instalar, atualizar ou remover pacotes; bloqueia publicar no registro e ler o `.npmrc` (pode ter token).
- **`.gitignore`:** `node_modules/`, saídas de build, cobertura e caches.
- **pre-commit:** roda o `lint-staged`, se o projeto o tiver instalado.
- **Dependabot:** ecossistema `npm` (vale também para pnpm e yarn).
- **CI:** job `projeto-node` com `npm ci`, lint, tipos, testes e build (os scripts que não existirem são pulados com `--if-present`, exceto `test`). Usa a versão do `.nvmrc`; sem ele, troque `node-version-file` por `node-version`.

## Depois de aplicar

1. Confira os nomes dos scripts do `package.json`: se forem outros (ex.: `test:unit`, `check`), ajuste os comandos no `perfil.json` antes de aplicar, ou acrescente as permissões à mão nas três ferramentas (e um exemplo em `.agents/permissoes.json`).
2. Teste que entra em modo watch sem uma flag (Vitest, Jest com `--watch` padrão) precisa da flag no comando liberado (`npm run test -- --run`) e de um bloqueio para o comando sem ela.
3. Preencha a tabela "Comandos" do `AGENTS.md`. Sugestão para npm:

| Para                    | Comando                       |
| ----------------------- | ----------------------------- |
| Instalar dependências   | `npm ci`                      |
| Rodar localmente        | `npm run dev`                 |
| Testes (execução única) | `npm test`                    |
| Um arquivo de teste     | `npm test -- <arquivo>`       |
| Lint                    | `npm run lint`                |
| Checagem de tipos       | `npm run typecheck`           |
| Build                   | `npm run build`               |
