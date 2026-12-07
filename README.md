# AI development template

A base for projects built with AI agents (Claude Code, Codex, Gemini CLI, Cursor, Copilot), without tying them to one tool or one stack. It gathers the process that already worked in real projects: rules in a single file, equivalent permissions in each tool, specs whose criteria become tests, decisions recorded in the repository and git conventions checked by hooks and CI.

## What comes ready

| Piece                              | Where                                                           | What for                                                                                  |
| ---------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Rules for every agent              | `AGENTS.md` (+ `CLAUDE.md` and `GEMINI.md`, which only import it) | A single source: change it in one place, it applies to every tool                       |
| Permissions                        | `.claude/settings.json`, `.codex/`, `.gemini/`, `.geminiignore` | The agent never reads `.env` or pushes to `main`; how much else it does alone is the project's choice (below) |
| Autonomy mode                      | `.agents/autonomy.json`, `scripts/autonomy.mjs`                 | **supervised:** you read and approve, the agent asks before committing and does not push; **autonomous:** the agent commits, pushes, opens PRs and moves the cards on its own |
| Skills                             | `.agents/skills/` (`.claude/skills` is a link)                  | Scripts: init the project, write a user story, implement a change, write, review and implement a spec, record a decision |
| Subagents                          | `.claude/agents/`                                               | `code-reviewer` and `test-writer` (checklists in the other tools)                         |
| User stories                       | Issues `US-NNN: <summary>` (`user-story` label)                 | Who needs what and why, numbered in their own sequence; one story, one or more specs      |
| Specs, architecture, ADRs and postmortems | `docs/`                                                  | What to do (`AC-N` criteria), how it is put together (C4), why it is so and what failed, versioned with the code |
| Board                              | `.github/board.json`, `scripts/board.mjs`                       | Issues and stories move on the GitHub Projects board with priority, size and iteration   |
| Git hooks                          | `.githooks/`                                                    | Commit message, secrets in the stage, branch name and no push to `main`                  |
| Workflows                          | `.github/workflows/`                                            | Script CI, PR conventions, automatic labels, user story numbers, issue from the approved spec, release with tag and notes |
| Issue and PR templates, labels     | `.github/`                                                      | Issues and PRs in the same format, labels versioned in `labels.json`                      |
| Stack profiles                     | `profiles/`                                                     | Permissions, CI, hooks and Dependabot ready for Node, Python and Java; a template for others |

The scripts in `scripts/` are plain Node (22+), without dependencies, with tests in `node:test`: they work in a Node, Python, Java, .NET or any other project (ADR-005).

## How to use it

1. **Create the repository** from this template (the "Use this template" button on GitHub, or `gh repo create <name> --template rafasdoliveira/ai-development-template --private --clone`). For an existing project, copy the files into it.
2. **Set up the clone** (once per clone; on Windows, turn on Developer Mode first, for the skills link):

   ```bash
   node scripts/setup.mjs
   ```

   The first time, it asks how the AI agents should work in the project (ADR-011):

   - **1) supervised:** you read and approve. The agent asks before each commit and before creating or changing anything on GitHub, does not push, and gives you the push and PR commands;
   - **2) autonomous:** the agent works on its own. It commits, pushes its branches, opens PRs, creates issues and user stories and moves the board cards without asking.

   In both, pushing to `main`, force push, merges, releases and approving specs and ADRs stay with people. The answer goes to `.agents/autonomy.json` and the three tools' permission files: commit them, and the other clones will not be asked again. Without a terminal (an agent or CI running it), it does not ask and the supervised rules apply. To choose or change it later: `node scripts/setup.mjs --autonomy <supervised|autonomous>`.

3. **Adapt it to the project:** if there is a profile for the stack, apply it (`node scripts/apply-profile.mjs --list`; see `profiles/README.md`). Then ask your agent to run the `init-project` skill, which also applies the profile if you did not. It fills in the parts marked `FILL IN` (overview, stack, structure, commands, conventions, permissions for the project's commands, CI) by reading the code, or by asking when the repository is empty. To see what is left: `git grep -n "FILL IN"`.
4. **On GitHub:**
   - create the `develop` branch and make it the default (`gh repo edit --default-branch develop`);
   - run the "Sync labels" workflow once (Actions → Sync labels → Run workflow);
   - create a GitHub Projects board, fill in `owner` and `number` in `.github/board.json` and give `gh` the `project` scope (`gh auth refresh -s project`); the `init-project` skill does it with you;
   - list the people who accept ADRs and approve specs in the "Team" section of `docs/README.md`;
   - if your plan allows it, require the "Title, branch and target" and "Repository scripts" checks in the `develop` and `main` protection.
5. **Gemini CLI:** the project policy still has to be linked into the user tier (see `docs/agents/tools.md`).

## The flow, in short

```
request ──► user story US-NNN ──► spec(s) (draft) ──► review-spec ──► team member approves ──► docs-only PR
                                                                                                       │
   PR to develop ◄── code-reviewer ◄── one test per AC-N ◄── branch <N>-<slug> ◄── issue under the story
```

A small task skips the spec: issue → branch `<N>-<slug>` → code and tests → verification → PR. The details are in `AGENTS.md` ("Workflow") and in `docs/README.md`.

## Conventions

| What         | Format                                                      | Checked by                            |
| ------------ | ----------------------------------------------------------- | ------------------------------------- |
| Branch       | `<N>-<slug>` from `develop` (`spec/NNN-<slug>`, `hotfix/<slug>`) | `pre-push` hook, `pr-conventions.yml` |
| User story   | issue `US-NNN: <summary>`, label `user-story`               | `user-stories.yml`                    |
| Commit       | `<type>(#<N>): <description>`, Conventional Commits, no AI co-authorship | `commit-msg` hook           |
| PR title     | `<type>(#<N>): <summary>`                                   | `pr-conventions.yml`                  |
| Target       | PRs to `develop`; to `main` only from `develop` or `hotfix/*` | `pr-conventions.yml`                |
| Version      | SemVer in the project file; release through the `chore(release): vX.Y.Z` PR to `main` | `pr-conventions.yml`, `release.yml` |
| Secrets      | no `.env`, keys or tokens in the commit                     | `pre-commit` hook                     |

## Template decisions

They are in `docs/adr/`, with numbers 001 to 019 reserved for the template: specs and decisions in the repository, `AGENTS.md` as the single source, commits without AI co-authorship, the issue created from the approved spec, conventions checked by dependency-free scripts, permissions checked by examples, stack profiles as data, version and release, English as the template language, and (proposed) numbered user stories, the agent delivery cycle with the board, acceptance by any team member and C4 architecture diagrams. The project's ADRs start at 020.

## Working on the template

```bash
node --test "scripts/*.test.mjs"
node scripts/labels.mjs validate
node scripts/permissions.mjs
node scripts/check-docs.mjs
```
