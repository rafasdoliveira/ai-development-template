# Documentation

| Folder          | What it holds                                                                                          | Template                                                       |
| --------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| —               | **Who** needs what, and why: a user story (`US-NNN`) is an issue with the `user-story` label, on the board | `templates/user-story.md` (form `.github/ISSUE_TEMPLATE/user-story.yml`) |
| `specs/`        | **What** a feature does: problem, acceptance criteria (`AC-N`) and scope                               | `templates/spec.md`                                            |
| `architecture/` | **How** the system is put together: C4 context, container and component diagrams                     | `templates/c4.md`                                              |
| `adr/`          | **Why** the system is built one way: decisions, alternatives and costs                                 | `templates/adr.md`                                             |
| `postmortems/`  | **What** failed, the cause and where to fix it                                                         | `templates/postmortem.md`                                      |
| `metrics/`      | **How well** the process, the deliveries and the template are doing, by version                        | —                                                              |
| `agents/`       | Support for AI agents: current state, code map and tools                                               | —                                                              |
| `templates/`    | Templates for the documents above, the user story body included                                       | —                                                              |

The day-to-day rules (structure, conventions, tests, issue and PR flow) are in [`AGENTS.md`](../AGENTS.md).

## Numbering

Every kind of document has its own sequence, never reused, with at least three digits:

| Kind       | Id         | Where                                     | Who gives the number                                                         |
| ---------- | ---------- | ----------------------------------------- | ---------------------------------------------------------------------------- |
| User story | `US-NNN`   | Issue title: `US-NNN: <summary>`          | `node scripts/user-stories.mjs next`, or the `user-stories.yml` workflow when the title goes without it |
| Spec       | `SPEC-NNN` | File `specs/SPEC-NNN-<slug>.md`           | The next free row in `specs/README.md`                                       |
| ADR        | `ADR-NNN`  | File `adr/ADR-NNN-<slug>.md`              | The next free row in `adr/README.md` (001 to 019 are the template's)         |
| Criterion  | `AC-N`     | Inside a spec                             | The spec itself, from 1                                                      |

A story may have **several specs**: each spec points to one story (**User story:** `US-NNN (#N)`), and the story lists its specs in its "Specs" section.

## Flow of a feature with a spec

0. **Story.** With the `write-user-story` skill, the need becomes an issue `US-NNN: <summary>` with the `user-story` label ("As a <role>, I want <action>, so that <benefit>" and criteria in business language), placed on the board in "todo" (ADR-010). A story may produce more than one spec.
1. **Write.** The spec comes from the story and cites it in the **User story** field (`US-NNN (#N)`); when the first spec starts, the story moves to "in-progress" on the board. With the `write-spec` skill, or by copying `templates/spec.md` to `specs/SPEC-NNN-<slug>.md` with the next free number (index in `specs/README.md`). It starts as **Status: draft**, and its line goes into the story's "Specs" section. The spec turns the request into verifiable criteria and says what the contracts (API, integrations) do not allow yet.
2. **Review.** Run the `review-spec` skill. Fix the blockers until the verdict is "ready to approve". The agent opens the spec PR as a draft, touching only `docs/`: branch `spec/NNN-<slug>`, title `docs(spec-NNN): <description>` and `Refs #<story>` in the body (ADR-004). Reviewing the PR is reviewing the spec.
3. **Approve.** Any member of the [team](#team), the author included, approves after the "ready to approve" verdict, with an **Approve** review on the PR or by asking the agent (ADR-012); an AI agent does not change the status on its own. With the approval, the **Status** becomes "approved", the **Approved by** field gets the login and the date, the PR leaves draft and the owner merges it.
4. **Issue and branch.** With the merge, the `spec-issues.yml` workflow creates the issue (`feat: <spec title>` or `fix: ...`, with the links to the spec and the story, the `AC-N` as a checklist and the "Out of scope") and links it as a sub-issue of the story. If it cannot (e.g. a **Type** other than `feat` or `fix`, or a **User story** field that is empty or does not match the story's issue), the reason goes to the run log. The `implement-spec` skill finds the issue, moves it to "in-progress" on the board, creates the `<N>-<slug>` branch and fills in the **Issue** field in its first commit (`docs(#N): link SPEC-NNN to the issue`).
5. **Implement.** With the `implement-spec` skill: each `AC-N` gets a test written before the code, with the criterion code in its name (`AC-2 · rejects a period over 31 days`).
6. **Close.** The spec becomes "implemented" and gets an `## Implementation` section with the criterion × test table. The `code-reviewer` agent checks the diff against the spec and the ADRs, and the agent commits, pushes and opens the PR with `Closes #<N>` (and `Closes #<story>` in the story's last spec). With the merge, the issues close and go to "done" on the board (ADR-011).

A small task (text tweak, bug with an obvious cause, refactoring) needs neither a story nor a spec: it follows the normal flow in `AGENTS.md`, with the issue and the `implement-change` skill.

## When to update the architecture

A change that creates, removes or replaces a container, an external system or a relationship between them updates the C4 diagram of the right level in `architecture/`, in the same PR as the code (ADR-013). A container with business rules the folders do not show gets a component diagram (level 3). Levels, rules and index in [`architecture/README.md`](architecture/README.md).

## When to write an ADR

A decision that affects more than one part of the system, depends on another team or system, goes against a requirement or would be expensive to reverse becomes an ADR, in the same PR as the code (`record-decision` skill). An accepted ADR is not rewritten: if the decision changes, create another one and mark the old one "superseded by ADR-NNN". Index in `adr/README.md`.

## Team

Who accepts ADRs and approves specs (ADR-012). One member is enough, and it may be the author, without waiting for a colleague to read it; the **Accepted by** field (ADR) or **Approved by** (spec) records the login and the date. The agent checks who asked with `gh api user --jq .login`. Joining or leaving this list is the owner's decision, in a PR that only changes this section.

<!-- FILL IN: the people who accept ADRs and approve specs. With only the owner, keep one row. -->

| Person          | Login    |
| --------------- | -------- |
| <name> (owner)  | @<login> |

Merging PRs and setting the priority of user stories remain the owner's.

## When to write a postmortem

A failure that reached users of the system (in any shared environment) or that took a long time to understand. Blameless, without personal data and without step-by-step exploitation.
