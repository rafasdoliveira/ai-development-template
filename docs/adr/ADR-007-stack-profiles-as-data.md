# ADR-007 · Describe each stack as data and generate each tool's rules with a script

- **Status:** accepted
- **Date:** 2026-12-03
- **Deciders:** template owner
- **Related:** ADR-005, ADR-006, #1

## Context

The template assumes no stack, but every project ends up writing the same things for its own: allowing the test and lint commands for the agents, asking for confirmation before installing packages, blocking publishing, ignoring build outputs, configuring Dependabot and a CI job. Writing the permissions by hand requires knowing three formats (Claude Code JSON in two shells, Codex Starlark, Gemini CLI TOML with priorities), and that is how the mismatches in ADR-006 appeared.

## Decision

- Each stack has a folder in `profiles/<stack>/` with a `profile.json` (command prefixes by decision, blocked files, `.gitignore` and pre-commit lines, Dependabot ecosystems), a `ci.yml` with one job and a `README.md` with what to adjust afterwards.
- `scripts/apply-profile.mjs` generates the rules in each tool's format and the `.agents/permissions.json` examples from `profile.json`, appends the text snippets between the markers `>>> profile: <name>` and `<<< profile: <name>`, and checks the permissions at the end. Running it again duplicates nothing; more than one profile can be applied in the same repository.
- The template ships `node`, `python` and `java`, plus `profiles/_template/` to create others. The `init-project` skill applies the profile before filling in the rest.
- The template's permission files remain handwritten (ADR-006): the script only appends the profile's rules.

## Alternatives considered

- **One template per stack:** every process change would have to be repeated in all of them, and a monorepo with two stacks would fit in none.
- **Ready-made snippets in each format, to copy:** whoever creates a profile would need to know the three formats, and nothing would guarantee that the three versions say the same thing.
- **Generating every permission file from data:** rejected in ADR-006 because of each format's own features.

## Consequences

- **We gain:** a new profile is only data; the generated rules are equivalent by construction and checked by the same CI script.
- **We pay:** the profiles assume the stack's most common commands (`npm test`, `pytest`, `mvnw verify`), and the project adjusts whatever differs; removing a profile is manual.
- **Revisit when:** the AI tools adopt a common permission format.
- **Rule in the code:** `scripts/apply-profile.mjs` and its tests, `profiles/`, the `init-project` skill and the "Commands" and "References" sections of `AGENTS.md`.
