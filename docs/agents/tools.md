# AI tools

How each tool finds the rules, skills and permissions of this repository. There is a single set of rules, in `AGENTS.md` (ADR-002); what changes between tools is only where each one looks.

## What each tool reads

| Tool           | Rules                                         | Skills                                          | Subagents                   | Permissions                                                                |
| -------------- | --------------------------------------------- | ----------------------------------------------- | --------------------------- | -------------------------------------------------------------------------- |
| Claude Code    | `CLAUDE.md` → `@AGENTS.md`                    | `.claude/skills` (link to `.agents/skills`)     | `.claude/agents/`           | `.claude/settings.json`                                                    |
| Codex          | `AGENTS.md`                                   | `.agents/skills/`                               | agent file as a checklist   | `.codex/config.toml`, `.codex/rules/default.rules` (trusted project)       |
| Gemini CLI     | `GEMINI.md` → `@AGENTS.md`                    | `SKILL.md` read as a script                     | agent file as a checklist   | `.gemini/settings.json`, `.gemini/policies/project.toml`, `.geminiignore`  |
| Cursor         | `AGENTS.md`                                   | `SKILL.md` read as a script                     | agent file as a checklist   | user settings                                                              |
| GitHub Copilot | `AGENTS.md`                                   | `SKILL.md` read as a script                     | agent file as a checklist   | user settings                                                              |

A new tool that does not read `AGENTS.md`: create the file it reads containing only the import or a line telling it to read `AGENTS.md`, never a copy of the rules.

## Permissions

The three versioned configurations are equivalent. Commit, push, issues, PRs and the board depend on the autonomy mode chosen at setup (`.agents/autonomy.json`, ADR-011; the table in "AI agents" in `AGENTS.md`); the rows below show the supervised mode, which also applies while no mode is chosen. What they do:

| Action                                                                 | Decision     |
| ---------------------------------------------------------------------- | ------------ |
| Read or edit `.env*` (except `.env.example`), keys and `logs/`         | blocked      |
| `git push`, `git reset --hard`, `git clean`, recursive removal         | blocked      |
| `git commit`                                                           | asks first (allowed in autonomous mode) |
| `gh` that creates or changes something (issue, PR, label, release, workflow) | asks first |
| Editing `.github/`, `.githooks/` and the tool configurations           | asks first   |
| `git status`, `diff`, `log`, `show`; `gh issue`/`pr` `list`, `view`, `diff`, `checks` | allowed |
| `node --test` (script tests)                                           | allowed      |

The rules that depend on the mode are not edited by hand: they live in `scripts/autonomy.mjs`, which writes them in the three tools (entries of `.claude/settings.json` and `.gemini/settings.json`, and the block between `# >>> autonomy` and `# <<< autonomy` in `.codex/rules/default.rules` and `.gemini/policies/project.toml`), together with the examples `node scripts/permissions.mjs` checks for each mode. To change a mode's rules, change it there, run `node scripts/autonomy.mjs <mode>` and commit the result.

When you change any other permission, change it in all three: `.claude/settings.json` (in both shells, `Bash(...)` and `PowerShell(...)`), `.codex/rules/default.rules` (and `.codex/config.toml`, for file reads) and `.gemini/policies/project.toml` (and `.gemini/settings.json` or `.geminiignore`). Then add an example to `.agents/permissions.json` and run `node scripts/permissions.mjs`.

### How the check works

`scripts/permissions.mjs` reads the three tools' files and simulates each one's decision for every example in `.agents/permissions.json` (ADR-006):

- **Claude Code:** `deny` beats `ask`, which beats `allow`; without a rule, it asks before running a command and reads the file. Commands are checked in `Bash(...)` and in `PowerShell(...)`.
- **Codex:** each `prefix_rule` `pattern` compared word by word; the strictest wins. Without a rule, the decision would depend on each person's approval mode, so an example requires an explicit rule. Files, through the profile in `.codex/config.toml`.
- **Gemini CLI:** `tools.exclude` in `settings.json`, then the policy rule with the highest priority; without a rule, it asks. Files, through the policy (`read_file`) and `.geminiignore`.

The simulation covers what this repository uses; if a tool changes how it decides, adjust the script and its tests.

Particulars:

- **Codex:** only loads `.codex/` when the project is marked as trusted. The approval mode lives in each person's `~/.codex/config.toml`; if it sets `sandbox_mode`, remove it so the `project` profile takes effect.
- **Gemini CLI:** the project's `.gemini/policies/` folder is not loaded yet (google-gemini/gemini-cli#18186). Until that changes, link the file into the user tier: `mkdir -p ~/.gemini/policies && ln -s "$PWD/.gemini/policies/project.toml" ~/.gemini/policies/<project>.toml`. `settings.json` and `.geminiignore` already cover part of the rules.
- **Claude Code:** an empty `attribution` removes co-authorship from commits and PRs (ADR-003).

## Skills on Windows

`.claude/skills` is a symbolic link. Without Developer Mode (Settings → System → For developers), git checks it out as a text file holding the path, and Claude Code silently has no skills. Turn the mode on and run `node scripts/setup.mjs`, which recreates the link and sets `core.symlinks`.

## Hooks with another manager

`setup.mjs` does not overwrite an existing `core.hooksPath` (e.g. Husky). In that case, call the scripts from the project's manager:

| Hook         | Command                                          |
| ------------ | ------------------------------------------------ |
| `commit-msg` | `node scripts/git-conventions.mjs commit "$1"`   |
| `pre-commit` | `node scripts/block-secrets.mjs --git`           |
| `pre-push`   | `node scripts/git-conventions.mjs branch` and `push` (no push to `main`, no deleting `develop`/`main`) |
