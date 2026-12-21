---
name: implement-spec
description: Implements an approved spec from docs/specs/ criterion by criterion, with the test for each AC-N written before the code, from the issue and branch to updating the spec. Use it when asked to implement, develop or "do" a spec, a SPEC-NNN or an issue that points to a spec.
---

# Implement spec

"Done" for this task means: every `AC-N` of the spec has a passing test, nothing outside the spec was implemented and the `AGENTS.md` verification is green. The code rules are in `AGENTS.md`; the coding step by step is in the `implement-change` skill. This skill says the order when there is a spec.

## Inputs

- The spec path (`docs/specs/SPEC-NNN-<slug>.md`) or the issue number. With an issue, look for the spec cited in the body (`**Spec:** SPEC-NNN`) or in the spec's **Issue** field. Without a spec, stop: propose writing it (`write-spec` skill), or follow the `implement-change` skill if the task is small.

## 1. Check that the spec can be implemented

1. Read the whole spec.
2. **Status** must be "approved". If it is "draft" or "in review", run the `review-spec` skill and show the result. Implement only if the verdict is "ready to approve" **and** a team member approves it (`docs/README.md`, "Team"; ADR-012): then change the status to "approved" and fill in **Approved by**.
3. List the open questions in "Risks and questions" and the `AC-N` each one blocks. A blocked criterion is not implemented: it stays in the report as pending. Do not invent the answer.

## 2. Issue and branch

Follow steps 1 and 2 of the "Workflow" in `AGENTS.md`, with these details:

- If the **Issue** field already has a number, check it with `gh issue view <N>` and use it.
- Otherwise, look for the issue the `spec-issues.yml` workflow created when the approved spec reached `develop` (ADR-004): `gh issue list --state all --search "SPEC-NNN in:body"`. If the spec is not on `develop` yet, the normal path is the spec PR before the code (branch `spec/NNN-<slug>`, title `docs(spec-NNN): <description>`, `docs/` only): propose that PR to the user and stop.
- Only with no issue at all and the spec already on `develop` (the workflow rejected the spec, and the reason is in its log), fix what the log points out if it is the spec (e.g. the **User story** field) or create the issue by hand: title `<type>: <spec title in lowercase>`, labels `<type>,spec,agent`, a body with `## Context` starting with `- **Spec:** SPEC-NNN, in <file path>` and `- **User story:** US-NNN (#<story>)`, `## What to do` summarizing the problem, `## Acceptance criteria` with each `AC-N` as a checklist and `## Out of scope` copied from the spec. Link it as a sub-issue of the story: `gh api repos/{owner}/{repo}/issues/<story>/sub_issues -X POST -F sub_issue_id=<id>`, with the `<id>` from `gh api repos/{owner}/{repo}/issues/<N> --jq .id`.
- Create the branch with `gh issue develop <N> --base develop --name <N>-<slug> --checkout`. If there are uncommitted changes from another task, warn first.
- Move the issue to "in-progress" on the board, with the story's priority and the size from the number of `AC-N` (scale in "Board" in `AGENTS.md`): `node scripts/board.mjs move <N> in-progress --priority <the story's> --size <S> --iteration current --start today`. The story is already there since its first spec.
- Fill in the spec's **Issue** field with `#<N>` and its row in `docs/specs/README.md`, and commit `docs(#<N>): link SPEC-NNN to the issue` before the code (in supervised mode, propose the commit to the user).

## 3. Read the context

- The topic's item in `docs/agents/current-state.md` and the area's files in `docs/agents/code-map.md`.
- Each ADR in **Related ADRs** and the `docs/adr/README.md` index. If the spec contradicts an accepted ADR, stop and warn.
- The contracts in the "Contracts and integrations" section. A difference between the spec and the contract: stop and report; do not work around it.
- The code that already exists in the area and the shared code: what exists is used, not recreated.

## 4. Plan and show the plan

Build the table and show it before writing code:

| Criterion | Layer | Test file | Code file |
| --------- | ----- | --------- | --------- |
| AC-1      |       |           |           |

- Pick the lowest layer that proves the criterion: a calculation rule in the function, not by clicking on the screen; visible text and behavior in the component or screen.
- A criterion may need more than one test (rule + screen). A test never covers two criteria.
- If the implementation requires a decision that applies beyond the spec (a new pattern, a new dependency, a workaround for a gap in another system), write an ADR with status "proposed" (`record-decision` skill) and stop until the owner accepts it.
- Ask for confirmation of the plan in the cases of step 2 of the `implement-change` skill.

## 5. Implement, one criterion at a time

For each `AC-N`, in the spec's order:

1. **Test first.** The test name starts with the criterion code and states the result: `AC-2 · rejects a period over 31 days`. Follow the AAA pattern in `AGENTS.md`. The `test-writer` agent can write the criterion's test (pass it the `AC-N` and the file); it does not write the code.
2. **Run it and see it fail** for the right reason (the assertion, not a broken import).
3. **Implement the minimum** to make it pass.
4. **Run it again and see it pass.**
5. A criterion that cannot become an automated test (printing, sound, hardware, appearance) gets a manual check described in the report, never an empty test or one that proves nothing.

During implementation:

- Nothing from "Out of scope" and no "while we're at it" improvements. Whatever is needed and outside the spec goes to the report (and, if needed, to a new issue).
- Interface texts exactly as the spec writes them, when it does.

## 6. Close

1. Verification from step 4 of the "Workflow" in `AGENTS.md`, all green.
2. Ask the `code-reviewer` agent (Claude Code) to review the diff against the spec and the ADRs, and fix what it points out. In another tool, do the check described in `.claude/agents/code-reviewer.md`.
3. Update the spec:
   - **Status:** "implemented" (or keep "approved" if a criterion is pending), also in `docs/specs/README.md`;
   - append an `## Implementation` section, with the branch and the `Criterion | Test | Status` table (✅ passed, ⏸ blocked by a question, 👁 manual check), plus notes on the manual check.
4. Update `docs/agents/current-state.md` and `docs/agents/code-map.md` with what the delivery changed, briefly, pointing to the spec instead of repeating the criteria, and the C4 diagram in `docs/architecture/` if a container, an external system or a relationship changed.
5. Update the spec's line in the story's "Specs" section to "(implemented)" (`node scripts/gh-write.mjs issue edit <story> --body-file <file>`).
6. Tick in the issue each `AC-N` with a passing test or a manual check you made, and leave the others unticked ("Criteria and review" in the `implement-change` skill).
7. In **autonomous** mode (`.agents/autonomy.json`, ADR-011), commit (or several commits, one per step that makes sense on its own) in the `<type>(#<N>): <description>` format; in **supervised** mode, only if the user asks.

## Final report

```
## SPEC-NNN · <title>

| Criterion | Test | Status |
| --------- | ---- | ------ |

**Pending:** <blocked AC-N and the question blocking them, or "none">
**Outside the spec, but needed:** <items, or "nothing">
**ADRs:** <created or proposed, or "none">
**Verification:** lint, types and tests <result>; manual <what was checked or "not applicable">
**Issue and branch:** #<N>, <N>-<slug>
```

Then follow step 6 of the "Workflow" in `AGENTS.md` (in supervised mode, give the commands to the user instead of running them): push the branch and `node scripts/gh-write.mjs pr create`, with the title `<type>(#<N>): <spec title>` and the body following the PR template, containing "Implements SPEC-NNN: AC-1, AC-2, ...", `Closes #<N>` and, if this is the story's last spec (no other sub-issue of it open and no spec of it left to implement), `Closes #<story>`. With the PR open, record the review of step 2 with `node scripts/record-review.mjs <PR> <file>`. End with the PR link; the merge is the owner's.
