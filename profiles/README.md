# Stack profiles

Ready-made snippets for the project's stack: AI tool permissions, `.gitignore`, pre-commit, Dependabot and a CI job (ADR-007). The template stays agnostic; a profile only saves the work every team on that stack would write anyway.

| Profile             | Stack                                        |
| ------------------- | -------------------------------------------- |
| [`node`](node/)     | Node.js and TypeScript, with npm, pnpm or yarn |
| [`python`](python/) | Python with pip, uv or Poetry, pytest and Ruff |
| [`java`](java/)     | Java or Kotlin with Maven or Gradle          |

## Applying

```bash
node scripts/apply-profile.mjs --list
node scripts/apply-profile.mjs <profile> [--dir <app folder>] [--variant <name>] [--service <name>]
```

- `--dir landing-page`: the app is in a subfolder. The CI commands, the pre-commit and Dependabot work inside it
- `--variant pnpm`: the package manager of the CI job. Without it, the lockfile in the app folder or at the root decides; without a lockfile, it is the first variant of the profile
- `--service postgres`: starts the service in [`_services/`](_services/) with the CI job. Add to the job the environment variable the project reads (e.g. `DATABASE_URL: postgresql://test:test@localhost:5432/test`), the migrations and the tests that use the database

Dependabot sends minor and patch updates in one PR and each major version in its own. Packages that only work together (`react` and `react-dom` in the `node` profile) share a PR in any version. A major version whose CI fails needs code changes: upgrade it in an issue of its own.

The script generates the rules in the three tool formats, appends the snippets between the markers `>>> profile: <name>` and `<<< profile: <name>` and checks the permissions at the end. It can run again without duplicating anything, and more than one profile can be applied (e.g. `node` and `python` in a monorepo). To remove a profile, delete the snippets between its markers (also before applying it again with other options) and its rules in `.claude/settings.json` and `.agents/permissions.json`.

After applying, the `init-project` skill (or you) fills in the "Commands" table in `AGENTS.md` with the suggestion from the profile README and adjusts the CI job to the project's real commands. Keep `profiles/` in a project already set up: the script tests and ADR-007 refer to it.

## Creating a profile

Copy [`_template/`](_template/) and follow its README. A profile is only data (`profile.json`) and a CI job: it does not need to know any AI tool's format.
