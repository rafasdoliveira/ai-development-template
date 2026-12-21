---
name: implement-change
description: Full flow to implement features, fix bugs and refactor code, from understanding the task to the final check with lint, types and tests. Use it whenever the task involves writing or changing code, including requests like "implement", "build the screen", "add the endpoint", "fix the bug", "refactor" or "make it work", even if the user does not mention tests or verification.
---

# Implement change

The order of work for any code change. The project rules (structure, conventions, tests, security) are in `AGENTS.md` and are not repeated here: this skill says in which order to work and what must be green before saying the task is done.

If the task has a spec in `docs/specs/` (or the issue points to a SPEC-NNN), follow the `implement-spec` skill, which uses this one as its coding step by step. If it is a new feature or a behavior change with several rules and no spec, suggest that the user write one (`write-spec` skill) before starting.

## 0. Issue and branch

Before changing any file, make sure the task has its issue and branch, following steps 1 and 2 of the "Workflow" in `AGENTS.md`:

- If you are already on a `<N>-<slug>` branch tied to the task's issue, go ahead and keep the number `<N>`.
- Otherwise, look for the issue (`gh issue list --state open --search ...`). If the user cited a number, check it with `gh issue view <N>`.
- Without an issue, write the title, type and acceptance criteria following `AGENTS.md` and create it with `node scripts/gh-write.mjs issue create`. Then create the branch with `gh issue develop <N> --base develop --name <N>-<slug> --checkout`.
- Move the issue to "in-progress" on the board: `node scripts/board.mjs move <N> in-progress --size <S> --iteration current --start today`, with `--priority <P>` if the owner gave it (size scale in "Board" in `AGENTS.md`).
- If `gh` is not installed or authenticated (the board needs the `project` scope: `gh auth refresh -s project`), the board is not configured yet, or the user prefers not to create the issue now, do not block the task: say so and go on; note in the final summary what is pending (issue, branch, board, PR).
- If the working tree has uncommitted changes from another task, warn before switching branches.

## 1. Understand before touching

- Read the code involved and its surroundings: existing patterns are followed, not reinvented.
- Check `docs/agents/current-state.md` and the topic's ADRs (`docs/adr/README.md`).
- If the task uses an integration (API, queue, another system's database), check the contract before writing code. Do not invent fields or endpoints.
- If the task depends on something that does not exist yet (endpoint, shared component, permission), stop and tell the user, unless the task is precisely to create that piece. Do not improvise a local version.
- If the request is ambiguous enough to lead to different implementations, ask before starting. If it is only a detail, decide and mention the decision in the summary.

## 2. Plan non-trivial changes

Present a short plan (affected files and what changes in each) and wait for confirmation when the change:

- creates a new module or code shared between parts of the system;
- touches authentication, authorization, session or sensitive data;
- changes global configuration, bootstrap, routing or the database schema;
- requires a new dependency.

## 3. Implement

- Small changes focused on the issue's scope. Do not take the chance to refactor unrelated code: propose a new issue and mention it in the summary.
- Do not add dependencies on your own; if one is needed, explain why.
- No forgotten debug logs in the code.
- Comments only for the why the code does not show (see "Code comments" in `AGENTS.md`).

## 4. Tests

- Follow the "Tests" section of `AGENTS.md`, including the AAA pattern.
- New behavior needs a new test.
- When fixing a bug, first write a test that reproduces it and confirm it fails; then fix it and confirm it passes.
- Never delete, skip or loosen an existing test just to make it pass.
- To write or complete the tests of the changed files, ask the `test-writer` agent (Claude Code); in another tool, follow `.claude/agents/test-writer.md` as a checklist. A bug it reports is fixed in the code, never by loosening the test.

## 5. Required verification

Run the commands from step 4 of the "Workflow" in `AGENTS.md`, in order, and fix whatever fails before moving on.

- Do not declare the task done with any of them failing.
- Do not silence errors by disabling lint, ignoring types or skipping tests without explaining why to the user.
- If something fails for a reason outside your change (a test that already failed before, for example), do not try to fix it quietly: report it.

## 6. Finish

Before the summary, ask the `code-reviewer` agent (Claude Code) to review the diff and fix what it points out; in another tool, do the check described in `.claude/agents/code-reviewer.md`. If the task made a decision that applies beyond it, write the ADR (`record-decision` skill) in the same PR.

End with a short summary containing:

- What was changed and why (main files).
- The verification result (what passed, what failed, what could not be run).
- Decisions made on your own and points that deserve attention.
- If the change altered architecture, structure or conventions, the part of `AGENTS.md`, `docs/agents/` or the C4 diagram in `docs/architecture/` updated in the same PR.
- The task's issue (`#<N>`) and branch.
- The link to the PR opened (autonomous) or the commands for the user (supervised).

### Criteria and review

- **Criteria:** go through the acceptance criteria of the issue one by one. Tick (`- [x]`) only the ones a test or a manual check you made proves: read the current body (`gh issue view <N> --json body --jq .body`), change only the marks and send it back (`node scripts/gh-write.mjs issue edit <N> --body-file <file>`). In the PR, list each criterion with its proof. One you could not prove stays unticked, with the reason in the PR and in the summary: never tick by assumption.
- **Review:** write to a file outside the repository what the review pointed out, what was fixed and what was left, with the reason. If it found nothing, say so and what was checked. If no review was made, say that instead of recording one. With the PR open, run `node scripts/record-review.mjs <PR> <file>`.

With green verification, close the task (steps 5 and 6 of the "Workflow" in `AGENTS.md`), as the autonomy mode in `.agents/autonomy.json` allows (ADR-011). In **autonomous** mode, run these steps yourself:

1. Commit in the `<type>(#<N>): <description>` format, without `Co-Authored-By` or any other AI agent mark.
2. `git push -u origin <N>-<slug>` (never to `main`, never with `--force`).
3. `node scripts/gh-write.mjs pr create --base develop --title "<type>(#<N>): <summary>" --body-file <file>`, following `.github/pull_request_template.md`, with `Closes #<N>`.
4. Tick the proven criteria in the issue and record the review on the PR, as above.
5. Relevant decisions go in a comment on the issue (`node scripts/gh-write.mjs issue comment <N> --body-file <file>`).

In **supervised** mode, stop before the commit: commit only if the user asks, and give the push, `node scripts/gh-write.mjs pr create` and `node scripts/record-review.mjs` commands, already filled in, instead of running them. Ticking the criteria asks for confirmation.

With failing verification, do not open the PR: report what failed. The merge is the owner's.
