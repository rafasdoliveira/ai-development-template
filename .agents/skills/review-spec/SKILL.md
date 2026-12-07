---
name: review-spec
description: Reviews a spec from docs/specs/ against the docs/templates/spec.md template, the integration contracts and the ADRs, and says whether it is ready for approval. Use it when asked to review, check or approve a spec (SPEC-NNN), before implementing one, or when someone finishes writing a spec.
---

# Review spec

Only read and point out problems. Do not edit the spec or change its **Status**, unless asked.

## Inputs

- The spec path (`docs/specs/SPEC-NNN-<slug>.md`). Without a path, review the most recently changed spec in `docs/specs/`.

## Rules

- Judge by the spec's text, not by what the author probably meant. A criterion that needs interpretation is a problem.
- Check in the code and in the contract what the spec cites: endpoints and integrations (in the contract or in the other system's code, never in `.env`), permissions, routes, screens and components (in `docs/agents/code-map.md` and in the code). An endpoint that does not exist is only accepted in "Pending on other teams".
- Check the topic in `docs/agents/current-state.md`: the spec cannot ask for something listed there as impossible without addressing it in "Risks and questions" or "Pending on other teams".
- A spec that contradicts an accepted ADR in `docs/adr/` without proposing an ADR to supersede it is a blocker.

## Steps

1. Read `docs/templates/spec.md` and the whole spec.
2. **Header:** a number equal to the file's and free in `docs/specs/README.md`; user story, status, owner, author, date, type (`feat` or `fix`, only one), area, source and related ADRs. A template value left unchosen (`feat | fix`) is a required fix.
   - **User story:** `US-NNN (#N)`, and `gh issue view <N> --json title,labels` shows the `user-story` label and a title starting with that same `US-NNN`. Without a story, or with a pair that does not match, it is a blocker (ADR-010): the workflow will not create the implementation issue. Every story criterion this spec takes on is covered by an `AC-N`; what it leaves to another spec of the same story is in "Out of scope"; the spec does not ask for what the story does not, without saying why.
3. **Problem:** talks about the problem, not the solution; says whose it is and how we know it exists.
4. **Contracts and integrations:** every endpoint in the table exists with the cited method; what is missing is in "Pending on other teams".
5. **Acceptance criteria**, one by one:
   - Given / When / Then format;
   - the "then" is observable (exact text, route, data sent, status, item visible or hidden);
   - one behavior per criterion;
   - it becomes an automated test without interpretation. State the lowest layer that proves it (pure function, validation, client/service, component or screen, route).
6. **Coverage:** there is at least one error case (API rejection, no permission, invalid data, network failure) and one edge case (empty list, limit, period, time zone, narrow screen). Suggest the missing ones as new `AC-N`, with the text ready.
7. **Sensitive data:** the spec does not ask to expose personal data where it should not, store it in the browser or show technical error details ("Sensitive data and security" section of `AGENTS.md`).
8. **Out of scope:** has at least one item.
9. **Risks and questions:** each open question says which `AC-N` it blocks. If it blocks `AC-1`, the spec is not ready.
10. **Decisions:** if the spec requires a decision that applies beyond it, point out the ADR to write.

## Output

```
## SPEC-NNN · <title>

**Verdict:** ready to approve | fix before approving | blocked

### Blockers
- <section or AC-N>: <problem> → <concrete text suggestion>

### Fixes
- ...

### Planned tests
| Criterion | Layer | Likely file |
| --------- | ----- | ----------- |

### Template checklist
- [x]/[ ] each item of the checklist at the end of the template
```

Without blockers and with the checklist complete, the verdict is "ready to approve". In that case, state the next step: a team member approves it, who may be the author (ADR-012), and the **Status** becomes "approved" (with **Approved by**, the row in `docs/specs/README.md` and the line in the story's "Specs") in the spec PR (branch `spec/NNN-<slug>`, title `docs(spec-NNN): <description>`, `docs/` only); the owner merges it, the `spec-issues.yml` workflow creates the issue as a sub-issue of the story, and the implementation follows with the `implement-spec` skill (ADR-004, ADR-010).
