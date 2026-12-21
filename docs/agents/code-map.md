# Code map

Where each thing lives, so the agent finds it without sweeping the repository. Update it in the same PR that creates, moves or removes files (AGENTS.md, "Structure").

One row per relevant file or folder, saying what it does in a few words. Test files and generated files are left out.

## Repository infrastructure

| Path                        | What it is                                                                       |
| --------------------------- | -------------------------------------------------------------------------------- |
| `AGENTS.md`                 | Rules for every AI agent; `CLAUDE.md` and `GEMINI.md` only import it             |
| `.agents/skills/`           | Skills (task scripts); `.claude/skills` is a link to this folder                 |
| `.claude/agents/`           | Subagents: `code-reviewer` and `test-writer`                                     |
| `.claude/`, `.codex/`, `.gemini/`, `.geminiignore` | Permissions of each AI tool, equivalent to each other     |
| `.githooks/`                | Git hooks (`commit-msg`, `pre-commit`, `pre-push`), enabled by `setup`           |
| `.github/workflows/`        | CI, PR conventions, PR labels, label sync, spec issues, user story numbers and release |
| `.github/ISSUE_TEMPLATE/`   | Issue templates: `user-story`, `feature`, `bug` and `task`                       |
| `.github/board.json`        | The GitHub Projects board: owner, number, columns and fields                     |
| `.github/labels.json`       | Every repository label (name, color, description)                                |
| `scripts/setup.mjs`         | Sets up the clone: hooks, the skills link and, if not chosen yet, the autonomy mode |
| `scripts/autonomy.mjs`      | The autonomy modes (supervised, autonomous) and their rules in the three AI tools |
| `.agents/autonomy.json`     | The autonomy mode the project chose (`null` until someone chooses)               |
| `scripts/git-conventions.mjs` | Commit, branch, PR title and target rules                                      |
| `scripts/block-secrets.mjs` | Blocks `.env`, keys and tokens in the commit                                     |
| `scripts/labels.mjs`        | Automatic PR labels and `labels.json` sync                                       |
| `scripts/spec-issues.mjs`   | Creates the issue of each approved spec, as a sub-issue of its user story        |
| `scripts/user-stories.mjs`  | Next `US-NNN` and numbering of the user stories opened without one               |
| `scripts/board.mjs`         | Moves issues on the board and fills in their fields                              |
| `scripts/gh-write.mjs`      | Writes issues and PRs from `.md` files, refusing known tokens                    |
| `scripts/record-review.mjs` | Records the result of the code review step on the PR, only as a comment          |
| `scripts/sync-template.mjs` | Updates the project from a release of the template (ADR-014)                     |
| `.template-version`         | The template version the project came from; in the template, its own version      |
| `scripts/metrics.mjs`       | Measures the process, the quality of the deliveries and the template, through `gh` |
| `scripts/version.mjs`       | Reads the project version, checks it on the PR to `main` and publishes the release |
| `VERSION`                   | The template version; in a project, delete it if the version lives in the manifest |
| `scripts/github.mjs`        | GitHub API calls through `fetch`                                                 |
| `scripts/permissions.mjs`   | Checks that the three AI tools decide the same (`.agents/permissions.json`)      |
| `scripts/check-docs.mjs`    | Checks that every file cited in the documentation exists                         |
| `scripts/toml.mjs`          | Minimal TOML reader used by the scripts                                          |
| `scripts/apply-profile.mjs` | Applies a profile from `profiles/` to the AI tools, hooks, Dependabot and CI     |
| `profiles/`                 | Stack profiles (`node`, `python`, `java`), CI services and the template to create others |
| `.agents/permissions.json`  | Examples of the expected decision in the AI tools                                |
| `docs/`                     | Specs, architecture (C4), ADRs, postmortems, metrics, templates and these support documents |

## Project code

<!-- FILL IN: one table per area (feature, module, app or package). -->
