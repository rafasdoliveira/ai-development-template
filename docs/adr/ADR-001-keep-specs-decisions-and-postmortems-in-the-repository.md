# ADR-001 · Keep specs, decisions and postmortems in the repository

- **Status:** accepted
- **Date:** 2026-12-03
- **Deciders:** template owner
- **Related:** ADR-004

## Context

When acceptance criteria live only in the issue checklist, they are not versioned with the code, change without review and have no link to the tests that prove them. Decisions kept outside git (note vaults, conversations) are not read by the AI agents working in the repository nor reviewed in a PR. In the projects the template came from, the agents' state document piled up, in long paragraphs, what each screen does, what differs from what was agreed and why, mixing state, requirement and decision.

## Decision

- **Specs** in `docs/specs/SPEC-NNN-<slug>.md`, from the `docs/templates/spec.md` template: the problem, the numbered acceptance criteria (`AC-N`, Given / When / Then), what is out of scope and the open questions. A new feature or a behavior change that does not fit in a simple issue starts with a spec, reviewed by the `review-spec` skill and approved by the owner before implementation.
- Each `AC-N` becomes at least one test, written before the code, with the criterion code in its name (`implement-spec` skill).
- **ADRs** in `docs/adr/`, from the `docs/templates/adr.md` template. An accepted ADR is not rewritten: a new decision supersedes it.
- **Postmortems** in `docs/postmortems/`, from the `docs/templates/postmortem.md` template.
- `AGENTS.md` remains the operational rule; the ADR keeps the reason, and the spec, the expected behavior.

## Alternatives considered

- **Criteria only in the issue:** the issue is not versioned with the code, and the criterion is not tied to the test.
- **Decisions only in a note vault or wiki:** outside git, without PR review and out of the agents' reach.

## Consequences

- **We gain:** requirement, decision and test versioned together and reviewed in the same PR; the agent knows when the task is done (every `AC-N` with a passing test).
- **We pay:** writing and reviewing the spec before coding; an outdated spec or ADR misleads more than a missing one.
- **Revisit when:** the team adopts another requirements tool that stays versioned with the code.
- **Rule in the code:** `docs/README.md`, the indexes in `docs/specs/README.md` and `docs/adr/README.md`, the `write-spec`, `review-spec`, `implement-spec` and `record-decision` skills, the `code-reviewer` agent and the "Specs and decisions" section of `AGENTS.md`.
