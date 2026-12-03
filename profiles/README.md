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
node scripts/apply-profile.mjs <profile>
```

The script generates the rules in the three tool formats, appends the snippets between the markers `>>> profile: <name>` and `<<< profile: <name>` and checks the permissions at the end. It can run again without duplicating anything, and more than one profile can be applied (e.g. `node` and `python` in a monorepo). To remove a profile, delete the snippets between its markers and its rules in `.claude/settings.json` and `.agents/permissions.json`.

After applying, the `init-project` skill (or you) fills in the "Commands" table in `AGENTS.md` with the suggestion from the profile README and adjusts the CI job to the project's real commands. In a project already set up, the `profiles/` folder can be deleted.

## Creating a profile

Copy [`_template/`](_template/) and follow its README. A profile is only data (`profile.json`) and a CI job: it does not need to know any AI tool's format.
