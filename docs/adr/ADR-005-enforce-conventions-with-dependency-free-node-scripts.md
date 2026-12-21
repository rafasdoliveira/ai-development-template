# ADR-005 · Enforce the conventions with dependency-free Node scripts and git hooks

- **Status:** accepted
- **Date:** 2026-12-03
- **Deciders:** template owner
- **Related:** ADR-003, ADR-004

## Context

The template serves projects on any stack (Node, Python, Java, .NET). In the projects it came from, the commit, branch and PR conventions were checked by commitlint and Husky, which require `package.json` and `npm install` and do not fit a Python or Java project. The rules must apply the same way on the developer's machine (hooks) and in CI (workflows), without two implementations.

## Decision

- The rules live in scripts in `scripts/`, in plain Node (22+), without dependencies: `git-conventions.mjs` (commit, branch, PR title and target, spec PR), `block-secrets.mjs`, `labels.mjs` and `spec-issues.mjs`. Each one has tests with `node:test` (`node --test "scripts/*.test.mjs"`), which CI runs.
- The hooks live in `.githooks/` (`commit-msg`, `pre-commit`, `pre-push`), in `sh`, calling the scripts. `node scripts/setup.mjs` enables the folder with `git config core.hooksPath .githooks`.
- The workflows call the same scripts, and the scripts talk to the GitHub API through Node's `fetch`, without `gh`, so they also run on self-hosted runners.
- A project that already uses another hook manager (Husky, pre-commit, Lefthook) calls the scripts from there.

## Alternatives considered

- **commitlint and Husky:** require the npm ecosystem in the project.
- **The pre-commit framework (Python):** requires Python, and the PR rules in CI would be in another language.
- **Shell scripts:** fragile on Windows and hard to test.

## Consequences

- **We gain:** the same rule in the hook and in CI, tested, on any stack, with a single requirement (Node 22+).
- **We pay:** whoever does not have Node must install it; `core.hooksPath` is a local setting, so each clone runs `setup.mjs` once; hooks can be skipped with `--no-verify`, and only CI guarantees the PR.
- **Revisit when:** the team standardizes another hook manager across all projects.
- **Rule in the code:** `scripts/`, `.githooks/`, `.github/workflows/` and the "Commands" and "Workflow" sections of `AGENTS.md`.
