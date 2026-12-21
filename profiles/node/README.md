# Node profile

Node.js and TypeScript, with npm, pnpm or yarn.

```bash
node scripts/apply-profile.mjs node
node scripts/apply-profile.mjs node --dir landing-page        # the app is in a subfolder
node scripts/apply-profile.mjs node --variant pnpm --service postgres
```

The options are explained in `profiles/README.md`.

## What it adds

- **Permissions** (Claude Code, Codex and Gemini CLI): allows tests, lint, type checks, build and formatting; asks before installing, updating or removing packages; blocks publishing to the registry and reading `.npmrc` (it may hold a token).
- **`.gitignore`:** `node_modules/`, build outputs, coverage and caches.
- **pre-commit:** runs `lint-staged`, if the project has it installed.
- **Dependabot:** the `npm` ecosystem (also covers pnpm and yarn).
- **CI:** the `node-project` job, for npm or pnpm (chosen by the lockfile), with install, lint, type check, tests and build (missing scripts are skipped with `--if-present`, except `test`). It uses the `.nvmrc` version; without one, replace `node-version-file` with `node-version`. pnpm needs `packageManager` in `package.json`; for yarn, adjust the job by hand.

## After applying

1. Check the script names in `package.json`: if they differ (e.g. `test:unit`, `check`), adjust the commands in `profile.json` before applying, or add the permissions by hand in the three tools (and an example in `.agents/permissions.json`).
2. A test runner that enters watch mode without a flag (Vitest, Jest with `--watch` by default) needs the flag in the allowed command (`npm run test -- --run`) and a block for the command without it.
3. Fill in the "Commands" table in `AGENTS.md`. Suggestion for npm:

| To                      | Command                 |
| ----------------------- | ----------------------- |
| Install dependencies    | `npm ci`                |
| Run locally             | `npm run dev`           |
| Tests (single run)      | `npm test`              |
| One test file           | `npm test -- <file>`    |
| Lint                    | `npm run lint`          |
| Type check              | `npm run typecheck`     |
| Build                   | `npm run build`         |
