# Profile template

Copy this folder to `profiles/<stack>/` (lowercase name) and fill in:

- **`profile.json`**, with every field optional:
  - `description`: shown by `node scripts/apply-profile.mjs --list`;
  - `commands`: command prefixes by decision (`block`, `ask`, `allow`). The script generates the rule in the three formats (Claude Code in Bash and PowerShell, Codex and Gemini CLI) and an example of each in `.agents/permissions.json`. A prefix covers itself and itself followed by arguments (`cargo test` covers `cargo test --all`). Allow only checks; ask for what changes dependencies; block what publishes or destroys;
  - `blockedFiles`: globs of files the agents may not read or edit, in any folder (`*.db` covers `data/local.db`);
  - `gitignore`, `preCommit`: lines appended to `.gitignore` and `.githooks/pre-commit`. The pre-commit runs on every commit: only what is fast;
  - `dependabot`: Dependabot ecosystems (`npm`, `pip`, `maven`, `gradle`, `nuget`, `gomod`, `cargo`, `docker`...);
  - `variants`: package managers with a CI job of their own, each with the lockfiles that identify it (`{ "npm": ["package-lock.json"], "pnpm": ["pnpm-lock.yaml"] }`). The first is the default and uses `ci.yml`; the others, `ci.<variant>.yml`;
  - `dependabotGroups`: by ecosystem, the packages that only work together and must come in the same PR (`{ "npm": { "react": ["react", "react-dom"] } }`);
- **`ci.yml`** (optional): one job, indented by two spaces, appended to the end of `.github/workflows/ci.yml`. Paths outside `run` start with `{{dir}}`, which becomes the app folder (`--dir`). Prefer commands that work without configuration (`--if-present`, `if [ -f ... ]`);
- **`README.md`**: what the profile does, what to adjust after applying it and a suggestion for the "Commands" table in `AGENTS.md`.

Test it on a clean clone: `node scripts/apply-profile.mjs <stack>` ends with "Permissions checked", and running it again changes nothing.
