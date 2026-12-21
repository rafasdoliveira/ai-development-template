---
name: init-project
description: Adapts the template to the project, filling in the FILL IN parts of AGENTS.md, the AI tool permissions, the hooks, CI and docs/agents/ from the existing code or the owner's answers. Use it right after creating a repository from the template, when bringing the template into an existing project, or when asked to "set up", "initialize" or "adapt" AGENTS.md.
---

# Init project

The template brings the process (issue, branch and PR flow, specs, ADRs, permissions) ready. What is missing is what depends on the project, marked with `FILL IN` in the files. This skill fills in those parts with facts from the code, never with assumptions.

## 1. Inventory

1. List the pending parts: `git grep -n "FILL IN"`.
2. Find out the stack by reading the manifest and configuration files that exist: `package.json`, `pnpm-workspace.yaml`, `pyproject.toml`, `requirements*.txt`, `pom.xml`, `build.gradle*`, `*.csproj`, `go.mod`, `Cargo.toml`, `Dockerfile`, `docker-compose*.yml`, lint, test and formatting configs, and `README.md`. Never read `.env`; the variables are in `.env.example`.
3. Read the folder structure (up to three levels, without dependencies or build output) and a few representative files of each layer, to find the patterns the code already follows.
4. If the repository is empty (a new project), ask the owner: what the system does, the stack, the folder organization and the commands. Do not pick the stack for them.

## 2. Fill in AGENTS.md

For each section with `FILL IN`, write what the code shows and delete the comment:

- **Overview, Stack, Structure:** verifiable facts (versions from the manifests, folders that exist, import rules the code respects).
- **Commands:** only commands that exist (manifest scripts, Makefile, tasks). Run the check commands once to confirm they work; the test command must finish by itself (no watch mode).
- **Conventions, Tests, Sensitive data:** rules the code already follows, in verifiable sentences. If two patterns coexist, ask the owner which one applies and record the other in `docs/agents/current-state.md`.
- **Verification (step 4) and Versions (step 7):** the commands in order and what happens after the release. If the project version lives in a manifest (`package.json`, `pyproject.toml`, `pom.xml`...), delete the template's `VERSION`; otherwise, adjust its value. Check with `node scripts/version.mjs show`. Keep `.template-version` as it came (ADR-014) and delete the `docs/metrics/*.json` files, which are the template's.

Keep the tone and format of the rest of the file: short lists, concrete rules, without repeating what is already written. The file must stay below 48 KB; a long detail goes to `docs/agents/<topic>.md`, with a row in the "References" table.

## 3. Permissions, hooks and CI

If there is a profile for the stack in `profiles/` (`node scripts/apply-profile.mjs --list`), apply it first: `node scripts/apply-profile.mjs <profile>`, with `--dir <folder>` if the app is not at the root, `--variant` for the package manager if there is no lockfile yet and `--service postgres` if the tests need the database (`profiles/README.md`). It generates the permissions in the three tools, the `.gitignore`, the pre-commit, Dependabot and the CI job, and checks the permissions at the end. Read the profile's `README.md` and adjust to the project what it points out (script names, package manager, runtime version). A monorepo with more than one stack applies more than one profile. Without a profile for the stack, do the following by hand and propose to the owner creating one from `profiles/_template/`.

- In the three permission files (`.claude/settings.json`, `.codex/rules/default.rules`, `.gemini/policies/project.toml`), allow the check commands (lint, tests, build) and ask for confirmation for those that install or remove packages, with an example of each in `.agents/permissions.json`. A test command that enters watch mode without a flag goes to the block list. If the project has other sensitive files (local databases, certificates, dumps), block reading them in the three tools and in `.geminiignore`.
- In `.githooks/pre-commit`, add the project's fast checks (formatting, lint of the staged files).
- In `.github/workflows/ci.yml`, replace the commented `project` job with the real steps. In `.github/dependabot.yml`, add the project's ecosystem.
- In `scripts/labels.mjs`, adjust `AREA_RULES` to the code organization and add the `area: <name>` labels to `.github/labels.json`.

These files ask for confirmation before editing: show the diff to the owner.

## 4. Autonomy, board and team

- **Autonomy (ADR-011):** `.agents/autonomy.json` says whether the agents work `supervised` or `autonomous`. If `"mode"` is still `null`, tell the owner to choose it by running `node scripts/setup.mjs` in their terminal (it asks) or `node scripts/setup.mjs --autonomy <mode>`. Never choose or change it yourself.

- **Board (ADR-011):** ask the owner for the GitHub Projects board (owner and number, from its URL: `github.com/users/<owner>/projects/<number>` or `github.com/orgs/<owner>/projects/<number>`) and fill in `owner` and `number` in `.github/board.json`. With `gh auth refresh -s project` done, `node scripts/board.mjs fields` lists the columns and fields the board has: adjust the names in `columns` and `fields` to match them. Without a board, leave `.github/board.json` as it is and list it as pending.
- **Team (ADR-012):** fill in the "Team" table in `docs/README.md` with the people who accept ADRs and approve specs and their GitHub logins; with only the owner, one row.

## 5. Support documents

- `docs/architecture/`: with code, create `c1-context.md` and `c2-containers.md` from `docs/templates/c4.md` with what the code shows (ADR-013), and add them to the table in `docs/architecture/README.md`.
- `docs/agents/code-map.md`: the "Project code" table, one row per relevant file or folder.
- `docs/agents/current-state.md`: what is half done, mocked or different from what was agreed, if anything.
- Architecture decisions that already exist and are not written down (e.g. why that database, why a monorepo): propose ADRs starting at 020 (001 to 019 belong to the template) with the `record-decision` skill, with status "proposed", for the owner to accept.

## 6. Check

- `git grep -n "FILL IN"` returns nothing (or only what the owner decided to leave for later, listed in the summary).
- `node --test "scripts/*.test.mjs"`, `node scripts/labels.mjs validate`, `node scripts/permissions.mjs` and `node scripts/check-docs.mjs` pass.
- `AGENTS.md` is below 48 KB (`wc -c AGENTS.md`).

## Final summary

- What was filled in and where each piece of information came from (file read or owner's answer).
- What is still pending and why.
- Proposed ADRs.
- The owner's next steps: run `node scripts/setup.mjs` in each clone, run the "Sync labels" workflow once, make `develop` the default branch and, on plans that allow it, require the CI and PR conventions checks in branch protection.
