# AGENTS.md — <project-name>

<!--
This file is the single source of rules for any AI agent (Claude Code, Codex, Gemini CLI,
Cursor, Copilot...). The parts marked FILL IN depend on the project: fill them in (the
init-project skill does it by reading the code) and delete the comments. The rest is the
template's shared process and applies as is; change it only through a decision recorded in an ADR.
-->

## Overview

<!-- FILL IN: what the system does, for whom, and which systems it talks to (APIs, queues,
databases). Two to five sentences. Say where the integration contracts are (OpenAPI, schema,
proto) and that the agent does not invent fields or endpoints: it checks the contract. -->

<!-- FILL IN: the domain vocabulary, used the same way in user stories, specs, code and
interface. One row per term, with the ADR that defines it when there is one.

| Term   | Meaning |
| ------ | ------- |
| <term> | <what it means in this system> |
-->

## Stack

<!-- FILL IN: language and version, framework, database, libraries that shape how code is
written (state, forms, ORM, HTTP), tests, lint and formatting, package manager and runtime
version. One line per item. -->

## Structure

<!-- FILL IN: how the code is organized (by feature, by layer, monorepo), what goes in each
folder and the dependency rules between them (who may import from whom). -->

The inventory of what exists today, file by file, is in `docs/agents/code-map.md`: use it to find where each thing lives, and update it in the same PR that creates, moves or removes files.

## Commands

<!-- FILL IN: the project's commands. Say which one runs the tests a single time (no watch
mode) and how to run a single file. -->

| To                        | Command                                   |
| ------------------------- | ----------------------------------------- |
| Install dependencies      | `<command>`                               |
| Run locally               | `<command>`                               |
| Tests (single run)        | `<command>`                               |
| One test file             | `<command> <file>`                        |
| Lint                      | `<command>`                               |
| Type check                | `<command>`                               |
| Build                     | `<command>`                               |
| Repository script tests   | `node --test "scripts/*.test.mjs"`        |
| Set up the clone          | `node scripts/setup.mjs`                  |
| Choose the autonomy mode  | `node scripts/setup.mjs --autonomy <mode>` (`supervised` or `autonomous`; people only) |
| Check permissions         | `node scripts/permissions.mjs`            |
| Check doc references      | `node scripts/check-docs.mjs`             |
| Apply a stack profile     | `node scripts/apply-profile.mjs <profile>` |
| Update from the template  | `node scripts/sync-template.mjs` (shows what would change; `--write` updates) |
| Next user story number    | `node scripts/user-stories.mjs next`      |
| Measure process and quality | `node scripts/metrics.mjs` (`--save` keeps the result of the version) |
| Write an issue or a PR    | `node scripts/gh-write.mjs <issue\|pr> <create\|edit\|comment> ...` (the options of `gh`) |
| Record the review on the PR | `node scripts/record-review.mjs <PR> <file>` |
| Move an issue on the board | `node scripts/board.mjs move <N> <column> [--<field> <value>]...` |

`node scripts/setup.mjs` runs once per clone: it enables the hooks in `.githooks/`, creates the `.claude/skills` link and, while the project has not chosen the agents' autonomy mode, asks for it (see "AI agents"). The scripts in `scripts/` are plain Node (22+), without dependencies, so they work with any stack.

## Code conventions

<!-- FILL IN: naming (language, casing), language and framework patterns, how to handle
errors, where validations and external calls live. Prefer verifiable rules ("a component never
calls the HTTP client") to advice ("write clean code"). -->

They apply to any stack:

- Read the surrounding code before writing: follow the pattern that already exists instead of creating another
- Before writing a utility, check whether the project or a dependency already has it
- Small changes focused on the issue's scope; anything outside it becomes another issue
- Do not add a dependency without a reason; do not switch package managers

### Code comments

- Comment only the **why** the code cannot show: surprising library behavior, a security reason, a decision that looks like a mistake, a magic number
- Never comment **what** the code does: if it needs explaining, improve the names or extract a function
- `TODO:` only at the exact spot where the change will happen, in one line; tracking lives in `docs/agents/current-state.md` and in the issues
- Disabling lint or type checking always comes with the reason on the same line

## Tests

<!-- FILL IN: framework, where test files live, existing helpers and data factories, what to
mock (the boundary with the outside world, not internal functions). -->

- New behavior gets a new test; a fixed bug gets a test that reproduces it, written before the fix and seen failing
- Test at the lowest layer that proves the behavior: a calculation rule in the function, an external call in the client/service, what the person sees on the screen
- Test observable behavior, not internal details
- Never delete, skip or loosen an existing test to make it pass
- Only fake data in tests, fixtures and examples

### AAA pattern (Arrange, Act, Assert)

- Each section marked with a comment (`Arrange`, `Act`, `Assert`) and separated by a blank line
- A single Act per test; if you need two actions, write two tests
- No assertions in Arrange and no new action in Assert; without specific setup, omit `Arrange`
- A test that proves a spec criterion starts with the criterion code: `AC-2 · rejects a period over 31 days`

## Sensitive data and security

<!-- FILL IN: which personal or sensitive data the system handles (GDPR, LGPD...) and specific
rules (e.g. what may not go to logs, to the browser or to a public route). -->

- Never log personal data, documents, passwords or tokens in logs, error messages or telemetry
- An error message shown to users carries no technical detail (stack, SQL, payload)
- Secrets live in environment variables; `.env.example` lists the variables without real values
- Authorization always belongs to the backend; what the frontend hides is only user experience

## AI agents

The rules in this file apply to any agent. `CLAUDE.md` and `GEMINI.md` only import this file (`@AGENTS.md`); Codex, Cursor, Copilot and others read `AGENTS.md` directly (ADR-002). How each tool is configured is in `docs/agents/tools.md`.

- **Permissions:** Claude Code in `.claude/settings.json`; Codex in `.codex/config.toml` and `.codex/rules/default.rules`; Gemini CLI in `.gemini/settings.json`, `.gemini/policies/project.toml` and `.geminiignore`. When you change a permission, change it in all three and add an example of it to `.agents/permissions.json`: `node scripts/permissions.mjs` simulates the three tools and CI fails if any of them decides differently (ADR-006)
- **Skills** in `.agents/skills/` (`.claude/skills` is a link to it, created by `node scripts/setup.mjs`; on Windows, turn on Developer Mode first). In tools without skill support, read the `SKILL.md` listed in "References" and follow it as a script
- **Subagents** in `.claude/agents/`; in other tools, follow the agent file as a checklist
- **Size:** this file stays below 48 KB (Codex reads at most 64 KiB with the `project_doc_max_bytes` in `.codex/config.toml` and cuts the rest). Inventory, open items and details of a topic go to `docs/agents/`, with a line in "References" saying when to read them. Every path cited in backticks (`docs/...`, `scripts/...`) must exist: `node scripts/check-docs.mjs` checks it in CI
- **No AI co-authorship:** commits, PRs, issues and comments carry no `Co-Authored-By`, "Generated with ...", "🤖" or any other agent mark (ADR-003). The `commit-msg` hook rejects a commit with these marks

### Autonomy mode

How much the agent does on its own is the project's choice, in `.agents/autonomy.json` (ADR-011). Read it at the start of a task: `"mode"` is `supervised`, `autonomous` or `null` (not chosen yet, which works as `supervised`). Only a person changes it, with `node scripts/setup.mjs --autonomy <mode>`; the rules of each mode are generated by `scripts/autonomy.mjs` in the three configurations.

| Action                                                                                   | supervised            | autonomous |
| ---------------------------------------------------------------------------------------- | --------------------- | ---------- |
| `git commit`                                                                             | asks; only when the user asks | at the end of each step with green verification |
| `git push` of the task's branch                                                          | blocked: give the user the command | allowed |
| Writing issues and PRs: `node scripts/gh-write.mjs`; `gh issue develop`, `gh pr ready`   | asks                  | allowed    |
| The same straight through `gh issue create`, `comment`, `edit`; `gh pr create`, `edit`, `comment` | asks         | asks       |
| Recording the review on the PR: `node scripts/record-review.mjs`                         | asks                  | allowed    |
| Approving a PR or requesting changes (`gh pr review`)                                    | blocked               | blocked    |
| Board: `node scripts/board.mjs`, `gh project item-add`, `item-edit`                      | asks                  | allowed    |
| Push to `main`, force push, deleting a remote branch, `git reset --hard`, recursive removal | blocked               | blocked    |
| Merging or closing a PR, closing an issue, labels, releases, workflows, repository settings, editing `.github/` and `.githooks/` | asks | asks |
| Approving a spec, accepting an ADR (ADR-012), changing the autonomy mode                 | people only           | people only |

In both modes the configurations block reading `.env` (except `.env.example`), private keys and `logs/`, and allow queries (`git status`, `git diff`, `git log`, `gh issue list` and `view`, `gh pr list`, `view`, `diff` and `checks`) and the script tests. The `pre-push` hook rejects a push to `main` even outside the tools.

<!-- FILL IN: when you define the project's commands, allow the check commands (lint, tests,
build) in the three tools and ask for confirmation for the ones that install packages, with an
example of each in .agents/permissions.json. The profiles in profiles/ already bring this. -->

## Specs and decisions

Flow and templates in `docs/README.md` (reason in ADR-001).

- **User story (`US-NNN`):** an issue titled `US-NNN: <summary>` with the `user-story` label ("As a <role>, I want <action>, so that <benefit>" and criteria in business language), written with the `write-user-story` skill and placed on the board. `US-NNN` is a sequence of its own, never reused: `node scripts/user-stories.mjs next` gives the next one, and the `user-stories.yml` workflow numbers a story opened without it. Every spec comes from a story, and a story may have several specs, listed in its "Specs" section (ADR-010)
- `docs/specs/`: **what** a feature does, in `AC-N` criteria (Given / When / Then), detailing part or all of the story in the **User story** field (`US-NNN (#N)`). A new feature or a behavior change with several rules starts with a story and a spec; a small adjustment or a bug with an obvious cause goes with the issue only
- The `review-spec` skill reviews; any team member approves (**Status: approved**), the author included, never the agent on its own. The same goes for accepting an ADR. Team and how to approve in `docs/README.md`, "Team" section (ADR-012). The spec reaches `develop` in a docs-only PR opened by the agent (branch `spec/NNN-<slug>`, title `docs(spec-NNN): <description>`, body with `Refs #<story>`), and the `spec-issues.yml` workflow creates the implementation issue as a sub-issue of the story, with the `AC-N` as a checklist (ADR-004). The `implement-spec` skill uses that issue and writes the test for each criterion before the code
- `docs/architecture/`: **how** the system is put together, in C4 diagrams (Mermaid): context and containers always, components for the container that needs them. A change that creates, removes or replaces a container, an external system or a relationship between them updates the diagram in the same PR; what is still a plan carries "(planned)" in its name (ADR-013)
- `docs/adr/`: **why** the system is the way it is. A decision that affects more than one part of the system, depends on another team or system, goes against a requirement or is expensive to reverse becomes an ADR in the same PR. Read the ADR before changing a rule it cites; an accepted ADR is not rewritten, a new one supersedes it
- `docs/postmortems/`: a failure that reached users, blameless and without personal data

## Workflow

Every code change is tied to a GitHub issue and its own branch. Branches come from `develop` and PRs go back to it; `main` only receives what goes to production.

Long texts (issue body, PR, comment and commit message) go from a file: write the text to a temporary `.md` file outside the repository and pass the path (`--body-file <file>`, `git commit -F <file>`). Issues and PRs are written with `node scripts/gh-write.mjs`, which takes the options of `gh` in the long form, only reads `.md` files and refuses known tokens: `gh` itself would publish any file, `.env` included. This works the same in bash and PowerShell, and avoids a literal `\n` in the text.

### 1. Issue (before starting)

1. Look for an open issue for the task: `gh issue list --state open --search "<keywords>"`. If the user cited a number, check it with `gh issue view <N>`
2. If there is none, create one following the templates in `.github/ISSUE_TEMPLATE/`:
   - Title: `<type>: <summary>`, lowercase, without a final period and without the number (e.g. `feat: export sales as csv`). `<type>` is one of the commit types (see "5. Commits")
   - Labels: the `<type>` and, if the issue is opened by an AI agent, `agent`
   - Body, by type:
     - `feat` (`feature.yml` template): `## Context`, `## What to do`, `## Acceptance criteria` and, if any, `## Out of scope`
     - `fix` (`bug.yml` template): `## Current behavior`, `## Expected behavior`, `## How to reproduce` and `## Acceptance criteria`
     - other types (`task.yml` template): `## Context`, `## What to do` and `## Acceptance criteria`
   - Verifiable acceptance criteria, as a checklist (`- [ ] ...`). References (spec, endpoint, screen, related issue) go in Context
   - Command: `node scripts/gh-write.mjs issue create --title "<type>: <summary>" --label "<type>,agent" --body-file <file>`
   - The user story is the exception to `<type>`: title `US-NNN: <summary>`, label `user-story` and the body from `docs/templates/user-story.md`, with the INVEST checklist before creating it (`write-user-story` skill)
3. One issue per deliverable. A large deliverable becomes sub-issues of a parent issue; work outside the scope becomes another issue

### Board

Issues move on the GitHub Projects board set in `.github/board.json` (`owner` and `number` filled in by the `init-project` skill), through the `todo`, `in-progress` and `done` columns, with the fields `--priority` (P0, P1, P2), `--size` (XS to XL), `--estimate` (number), `--iteration` (`current`, `next` or the title), `--start` and `--target` (`YYYY-MM-DD` or `today`) (ADR-011):

- `node scripts/board.mjs move <N> <column> [--<field> <value>]...` puts the issue on the board if it is not there yet, changes the column and fills in the fields; `set <N> --<field> <value>...` only fills in; `fields` lists the columns, the fields and the accepted values; `clear` erases a value. An invalid value is rejected before touching the board. Needs the `project` scope in `gh` (`gh auth refresh -s project`)
- User story created: `move <story> todo --priority <P> --size <S>`
- Its first spec starts: `move <story> in-progress --iteration current --start today`
- Implementation issue or task starts (branch created): `move <N> in-progress --priority <the story's> --size <S> --iteration current --start today`
- `done` comes from the board itself when the PR with `Closes #<N>` is merged and closes the issue. If a closed issue stays out of `done`, move it
- **Priority** belongs to the owner: use what they said; otherwise, ask when writing the story, and the implementation issue inherits the story's. **Size** is estimated by the agent: XS a one-off tweak without a new rule; S up to 2 criteria; M 3 to 5; L 6 to 9; XL 10 or more, a sign to split the story or the spec. **Estimate** and **target** only when the owner gives them
- With the board not configured yet (`.github/board.json` without `owner`), skip these steps and say so in the summary. In supervised mode, each move asks for confirmation

### 2. Branch

Create the branch tied to the issue, from `develop`: `gh issue develop <N> --base develop --name <N>-<slug> --checkout`. The `<slug>` summarizes the title in lowercase, without accents and with hyphens (e.g. `21-export-sales-as-csv`). If you are already on the issue's branch, stay on it. If there are uncommitted changes from another task, warn before switching branches.

The `pre-push` hook rejects a branch outside the `<N>-<slug>` format (it also accepts `develop`, `main`, `spec/NNN-<slug>`, `hotfix/<slug>`, `dependabot/...` and GitHub's `revert-...`), a push straight to `main` and one that deletes `develop` or `main`; the rules are in `scripts/git-conventions.mjs`.

### 3. During development

- Read the related code and the topic's entry in `docs/agents/current-state.md` before changing anything
- Small changes focused on the issue's scope
- When you change architecture, structure or conventions, update this file (or the reference in `docs/agents/`) and the C4 diagram in `docs/architecture/` in the same PR
- Tests can be written by the `test-writer` agent, which only creates and changes tests and reports any bug it finds without fixing it
- Before finishing, the `code-reviewer` agent reviews the diff (against the spec and the ADRs, when there are any)

### 4. Verification (before finishing)

<!-- FILL IN: the check commands, in order, and the quality targets (minimum coverage,
quality gate, warnings that already happened in the project and should be avoided upfront). -->

Run lint, type checking and the whole test suite (see "Commands"), and, if you touched `scripts/`, the permissions or the documentation, `node --test "scripts/*.test.mjs"`, `node scripts/permissions.mjs` and `node scripts/check-docs.mjs`:

- Errors and warnings are fixed in the same PR; do not leave them for later or silence them without a reason
- Do not declare the task done with any of them failing; a failure that existed before your change is reported, not hidden

### 5. Commits

- Conventional Commits, lowercase, with the issue number as the scope: `<type>(#<N>): <description>` (e.g. `fix(#21): search ignores accents in names`). Checked by the `commit-msg` hook
- Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`. A breaking change gets `!`: `feat(#21)!: ...`
- No `Co-Authored-By` or any other AI mark in the message (see "AI agents")
- Do not use `--no-verify` to skip the hooks
- The `pre-commit` hook rejects a commit with a `.env` file (except `.env.example`), a private key, an SSH key or a local database, and with a known token in the added lines (`scripts/block-secrets.mjs`). The `commit-msg` hook rejects a message with a known token or a `NAME=value` line. A false positive becomes a fix in the script, never `--no-verify`
- **Autonomous:** the agent commits without waiting to be asked, at the end of each step with the verification of step 4 green; half-done work does not get committed. **Supervised:** commit only when the user asks (ADR-011)

### 6. Pull request (when finishing)

When done, with green verification, the PR goes to `develop`, with the body following `.github/pull_request_template.md`. **Autonomous:** the agent pushes the branch and opens the PR itself. **Supervised:** the agent does not push; it gives the user these commands, already filled in (ADR-011). In both, push to `main` and force push are forbidden (the `pre-push` hook and the three configurations) and the merge is always the owner's:

```bash
git push -u origin <N>-<slug>
node scripts/gh-write.mjs pr create --base develop --title "<type>(#<N>): <summary>" --body-file <file>
```

- The `pr-conventions.yml` workflow checks the title (`<type>(#<N>): <summary>`; several numbers as `(#106, #107)`), the branch name and the target: PRs only to `develop`, and to `main` only from `develop` or `hotfix/*`. Exceptions to `(#<N>)` in the title: the spec PR (`docs(spec-NNN): ...`, which may only touch `docs/`), the Dependabot one (`<type>(deps): ...`) and the release one (`chore(release): vX.Y.Z`, only from `develop`)
- PR labels: the `pr-labels.yml` workflow applies the type (from the title), `breaking` (from the `!`), `spec`, `hotfix` and `release` by itself. Manual ones (`agent`, `blocked`...) stay. The repository labels live in `.github/labels.json`, synced by `sync-labels.yml`; a new label goes into that file
- **Criteria:** tick each acceptance criterion of the issue only when a test or a manual check proves it, and list criterion and proof in the "Acceptance criteria" section of the PR. One without proof stays unticked and is reported as pending
- **Review:** the result of the `code-reviewer` agent goes on the PR, also when it found nothing: `node scripts/record-review.mjs <PR> <file>`. It is a comment, never an approval; `gh pr review` is blocked for agents
- `Closes #<N>` in the body ties the PR to the issue. The PR of a story's last spec also carries `Closes #<story>`; the spec PR carries only `Refs #<story>`
- End the task with the PR link
- Relevant decisions made during the task are recorded in a comment on the issue (`node scripts/gh-write.mjs issue comment <N> --body-file <file>`)

### 7. Versions and releases

`main` only receives what goes to production, and each delivery becomes a version (ADR-008):

- The version follows SemVer (`X.Y.Z`) and lives in a project file: `VERSION`, `package.json`, `pyproject.toml`, `pom.xml`, Gradle, `Cargo.toml` or `.csproj`/`Directory.Build.props`. `node scripts/version.mjs show` says which file counts; with more than one file and different versions, the right file is named in `.github/version.json` (`{ "file": "<path>" }`)
- Before production, the version stays in the `0.x` range: `feat` or a breaking change bumps the minor, only `fix` bumps the patch. `1.0.0` is for the first production delivery
- The version is bumped on `develop`, in the PR of some issue or in a `chore` PR of its own, before the release
- Before the release PR, `node scripts/metrics.mjs --save` keeps the metrics of the version in `docs/metrics/`, in the PR that bumps it. They inform and never block a release
- Release: a PR from `develop` to `main` titled `chore(release): vX.Y.Z`, without an issue, merged with a merge commit (never squash). `pr-conventions.yml` rejects a version that already has a tag, is lower than the latest or differs from the title
- With green CI on `main`, `release.yml` creates the `vX.Y.Z` tag and the GitHub Release, with notes generated from the PRs and grouped by the type labels (`.github/release.yml`). Do not create tags or releases by hand
- Hotfix: a `hotfix/<slug>` branch from `main`, with a patch version, a PR to `main` and then to `develop`

<!-- FILL IN: what happens after the release (deploy, image, publishing), if anything. -->

## References

Read the reference before touching its topic. They are part of the project rules, like this file.

| File                                                          | When to read                                                                              |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `docs/agents/current-state.md`                                | Before starting any task: what is in transition, pending or different from what was agreed |
| `docs/agents/code-map.md`                                     | To find where each thing lives; update it when creating, moving or removing files          |
| `docs/agents/template-updates.md`                             | When updating the project to a new version of the template                                 |
| `docs/metrics/README.md`                                      | When measuring the project, reading the result or fixing a defect that came from the template |
| `docs/agents/tools.md`                                        | When configuring an AI tool or changing a permission                                       |
| `.agents/skills/init-project/SKILL.md`                        | Skill: fill in the FILL IN parts of this file from the code                                |
| `profiles/README.md`                                          | When adopting a stack or creating a profile for it (ready-made permissions, CI, hooks)     |
| `.agents/skills/implement-change/SKILL.md`                    | Skill: any code change (the flow from start to finish)                                     |
| `.agents/skills/write-user-story/SKILL.md`                    | Skill: write a numbered user story (`US-NNN`) and put it on the board, before the spec     |
| `.agents/skills/write-spec/SKILL.md`                          | Skill: write a spec from a user story and open the spec PR                                 |
| `.agents/skills/review-spec/SKILL.md`                         | Skill: review a spec before approval                                                       |
| `.agents/skills/implement-spec/SKILL.md`                      | Skill: implement an approved spec, criterion by criterion                                  |
| `.agents/skills/record-decision/SKILL.md`                     | Skill: write an ADR or a postmortem                                                        |
| `.claude/agents/code-reviewer.md`                             | Agent: review the diff before finishing                                                    |
| `.claude/agents/test-writer.md`                               | Agent: write or complete the tests of the changed files, without touching production code  |
| `docs/README.md`, `docs/adr/README.md`                        | When writing a spec, ADR or postmortem; before changing a rule cited by an ADR             |
| `docs/architecture/README.md`, `docs/templates/c4.md`         | To understand how the system is put together; when changing containers, external systems or components |
| `.github/ISSUE_TEMPLATE/`, `.github/pull_request_template.md` | When creating an issue or a user story, or writing the PR body                             |
| `.github/board.json`                                          | When moving issues on the board or changing the project and its columns                   |
| `.agents/autonomy.json`                                       | At the start of a task: whether the agent commits, pushes, opens PRs and moves cards on its own |

## Don't

- Do not read `.env` by any means (read tools, shell or scripts); to know which variables exist, check `.env.example`
- Do not commit `.env`, keys or local databases
- Do not change code without its own issue and branch
- Do not create a duplicate issue: search first (step 1 of the "Workflow")
- Do not close an issue without an associated PR
- Do not push to `main`, force push or rewrite shared history; in supervised mode, do not push at all
- Do not change the autonomy mode (`.agents/autonomy.json`, `scripts/autonomy.mjs`) on your own: only a person does, with `node scripts/setup.mjs --autonomy <mode>`
- Do not merge a PR: the merge is the owner's
- Do not write a spec without a user story
- Do not change `.github/workflows/`, `.githooks/` or deploy files without an explicit request
- Do not disable lint rules or tests without explaining why
- Do not approve a spec or accept an ADR on your own: only with the request, or the approval on the PR, of a team member, who may be the author, checked by the login (ADR-012)
- Do not add `Co-Authored-By` or any other AI agent mark to commits, PRs or issues
