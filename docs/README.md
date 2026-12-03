# Documentation

| Folder         | What it holds                                                                     | Template                 |
| -------------- | --------------------------------------------------------------------------------- | ------------------------ |
| `specs/`       | **What** a feature does: problem, acceptance criteria (`AC-N`) and scope          | `templates/spec.md`       |
| `adr/`         | **Why** the system is built one way: decisions, alternatives and costs            | `templates/adr.md`        |
| `postmortems/` | **What** failed, the cause and where to fix it                                    | `templates/postmortem.md` |
| `agents/`      | Support for AI agents: current state, code map and tools                          | —                        |
| `templates/`   | Templates for the documents above                                                 | —                        |

The day-to-day rules (structure, conventions, tests, issue and PR flow) are in [`AGENTS.md`](../AGENTS.md).

## Flow of a feature with a spec

1. **Write.** With the `write-spec` skill, or by copying `templates/spec.md` to `specs/SPEC-NNN-<slug>.md` with the next free number (index in `specs/README.md`). It starts as **Status: draft**. The spec turns the request into verifiable criteria and says what the contracts (API, integrations) do not allow yet.
2. **Review.** Run the `review-spec` skill. Fix the blockers until the verdict is "ready to approve".
3. **Approve.** The owner changes the **Status** to "approved". Only the owner approves; an AI agent does not change the status on its own. The approved spec reaches `develop` in a docs-only PR, without an issue: branch `spec/NNN-<slug>` and title `docs(spec-NNN): <description>` (ADR-004). Reviewing the PR is reviewing the spec.
4. **Issue and branch.** With the merge, the `spec-issues.yml` workflow creates the issue (`feat: <spec title>` or `fix: ...`, with the spec link, the `AC-N` as a checklist and the "Out of scope"). If it cannot (e.g. a **Type** other than `feat` or `fix`), the reason goes to the run log. The `implement-spec` skill finds the issue, creates the `<N>-<slug>` branch and fills in the **Issue** field in its first commit (`docs(#N): link SPEC-NNN to the issue`).
5. **Implement.** With the `implement-spec` skill: each `AC-N` gets a test written before the code, with the criterion code in its name (`AC-2 · rejects a period over 31 days`).
6. **Close.** The spec becomes "implemented" and gets an `## Implementation` section with the criterion × test table. The `code-reviewer` agent checks the diff against the spec and the ADRs before the PR.

A small task (text tweak, bug with an obvious cause, refactoring) needs no spec: it follows the normal flow in `AGENTS.md`, with the issue and the `implement-change` skill.

## When to write an ADR

A decision that affects more than one part of the system, depends on another team or system, goes against a requirement or would be expensive to reverse becomes an ADR, in the same PR as the code (`record-decision` skill). An accepted ADR is not rewritten: if the decision changes, create another one and mark the old one "superseded by ADR-NNN". Index in `adr/README.md`.

## When to write a postmortem

A failure that reached users of the system (in any shared environment) or that took a long time to understand. Blameless, without personal data and without step-by-step exploitation.
