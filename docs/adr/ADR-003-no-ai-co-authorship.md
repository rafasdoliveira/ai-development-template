# ADR-003 · Do not mark AI co-authorship in commits, PRs and issues

- **Status:** accepted
- **Date:** 2026-12-03
- **Deciders:** template owner

## Context

By default, AI tools add `Co-Authored-By`, "Generated with ..." and agent emojis to commits, PRs and comments. The team wants the history and GitHub free of these marks: the person who reviewed and sent the change is the one accountable for it.

## Decision

Commits, PRs, issues and comments carry no AI co-authorship mark. The `commit-msg` hook rejects a message with `Co-Authored-By` or "Generated with/by <tool>", and Claude Code comes configured not to include them (empty `attribution` in `.claude/settings.json`). Issues opened by an agent get the `agent` label, which is the agreed way to know their origin.

## Alternatives considered

- **Only instructing the agents:** the instruction can be ignored; the hook guarantees it for commits.
- **Keeping co-authorship:** it makes AI use visible, but clutters the history and GitHub; the `agent` label covers the need to track it.

## Consequences

- **We gain:** a uniform history, without depending on each person's settings.
- **We pay:** the tools' default settings must be turned off in each repository, and the mark in PRs and issues has no automatic block.
- **Revisit when:** there is a requirement (contractual, legal or from the team) to record AI participation in each commit.
- **Rule in the code:** `checkCommitMessage` in `scripts/git-conventions.mjs` (`.githooks/commit-msg` hook); `attribution` and `includeCoAuthoredBy` in `.claude/settings.json`; the "AI agents" section of `AGENTS.md`.
