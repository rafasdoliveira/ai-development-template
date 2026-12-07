# ADR-011 · Choose at setup whether the agents work supervised or autonomously

- **Status:** accepted
- **Date:** 2026-12-07
- **Deciders:** template owner
- **Proposed by:** @rafasdoliveira
- **Accepted by:** @rafasdoliveira, 2026-12-07
- **Related:** ADR-003, ADR-005, ADR-006, ADR-010

## Context

The template blocked `git push` and asked for confirmation before every commit and every `gh` command that creates or changes something. At the end of each task the agent handed the commands to the person, and the GitHub Projects board stood still, because nobody moved the cards. The Elos project, built from an earlier version of this template, let the agent commit, push, open the PR and move the board, and the review concentrated on the PR and the merge. Neither way fits every project: some owners want to read and approve each step, others want the agent to deliver on its own. The conventions that matter (message, branch, secrets, PR title and target) are checked by hooks and CI (ADR-005) in both cases, whoever commits or pushes.

## Decision

- Each project chooses an **autonomy mode**, recorded in `.agents/autonomy.json`:
  - **supervised:** people read and approve. The agent asks before committing and before creating or changing anything on GitHub (issues, PRs, board cards), never pushes, and hands over the push and `gh pr create` commands;
  - **autonomous:** the agent delivers. It commits at the end of each step with green verification, pushes its own branches, opens and updates PRs, creates and edits issues and user stories and moves the board cards, without asking.
- In both modes, these stay with people: pushing to `main`, force push, deleting a remote branch, `git reset --hard`, `git clean` and recursive removal (blocked); merging and closing PRs, closing issues, labels, releases, workflows, repository settings and edits to `.github/` and `.githooks/` (asking); approving specs and accepting ADRs (ADR-012); and changing the mode itself.
- `node scripts/setup.mjs` asks which mode the project wants while `.agents/autonomy.json` has none, and only in a terminal: an agent or CI running the setup is not asked. `--autonomy <mode>` chooses, or changes, without asking. Until someone chooses, the supervised rules apply.
- Each mode is data in `scripts/autonomy.mjs`: the rules it puts in the three AI tools (entries of `.claude/settings.json` and `.gemini/settings.json`, and an "autonomy" block between markers in `.codex/rules/default.rules` and `.gemini/policies/project.toml`) and its examples, which `node scripts/permissions.mjs` adds to `.agents/permissions.json` for the mode in use (ADR-006). `node scripts/autonomy.mjs <mode>` applies a mode; the result is committed like any other permission change.
- The `pre-push` hook rejects a push to `main` and the deletion of `develop` and `main` in both modes, also outside the AI tools (`checkPush` in `scripts/git-conventions.mjs`).
- The board moves with `node scripts/board.mjs`, set in `.github/board.json`; priority comes from the owner, size is estimated by the agent.

## Alternatives considered

- **Supervised only (the template before):** more control, but every task stops at the end waiting for a person, and the board stays still.
- **Autonomous only (as in Elos):** the task ends with the PR open, but an owner who wants to read each step has to edit three permission files by hand.
- **A third mode that also merges to `develop` and approves specs and ADRs:** fully hands-off, but nobody would read a decision or a change before it reaches `develop`; it can come as a new mode in its own ADR.
- **Choosing per person instead of per project:** each clone with its own rules, but the permissions are versioned files, and the team would see different behavior in the same repository.
- **Move the board with a GitHub Actions workflow:** `GITHUB_TOKEN` does not reach a user Project, and it would need a personal token stored as a repository secret.

## Consequences

- **We gain:** the owner decides, once, how much the agent does on its own, and the three tools follow the same choice, checked in CI.
- **We pay:** two sets of rules to keep in parity; in autonomous mode a wrong commit or PR reaches GitHub without anyone seeing it first, and the tools' push rules check the command text, so only the hook stops a bare `git push` while on `main`: `node scripts/setup.mjs` is mandatory in every clone. The board needs the `project` scope in `gh`.
- **Revisit when:** `develop` and `main` get branch protection that makes the hook redundant, a wrong agent PR reaches the merge, or a project asks for a third mode.
- **Rule in the code:** `scripts/autonomy.mjs`, `.agents/autonomy.json`, the autonomy step in `scripts/setup.mjs`, `readExamples` in `scripts/permissions.mjs`; `.claude/settings.json`, `.codex/rules/default.rules`, `.gemini/policies/project.toml` and `.gemini/settings.json`; `checkPush` in `scripts/git-conventions.mjs` and `.githooks/pre-push`; `scripts/board.mjs` and `.github/board.json`; "AI agents" and "Workflow" in `AGENTS.md` and the skills `implement-change`, `implement-spec`, `write-user-story` and `write-spec`.
