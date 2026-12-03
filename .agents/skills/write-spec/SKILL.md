---
name: write-spec
description: Writes a spec in docs/specs/ from a request, a conversation or a customer specification, following the docs/templates/spec.md template, with verifiable AC-N acceptance criteria. Use it when asked to write, create, draft or detail a spec, or when a new feature with several rules arrives without a spec.
---

# Write spec

The spec says **what** the feature does, in criteria that become tests without interpretation. It does not say how to implement it. The agent writes the draft; only the owner approves.

## Inputs

- The request (text, issue, excerpt from the customer specification, screenshot) and who owns the decision.

## 1. Understand

1. Read the whole request and the topic in `docs/agents/current-state.md`.
2. Check what already exists: the area's code, the specs in `docs/specs/README.md` (do not duplicate a spec) and the ADRs in `docs/adr/README.md` the topic touches.
3. Check in the contract (OpenAPI, schema, the other system's code) each endpoint or integration the feature needs. What does not exist goes to "Pending on other teams", never into a criterion as if it existed.
4. List what the request does not answer. Ask the user what blocks the main behavior; the rest goes to "Risks and questions", with the `AC-N` each question blocks.

## 2. Write

1. Copy `docs/templates/spec.md` to `docs/specs/SPEC-NNN-<slug>.md`, with the next free number from `docs/specs/README.md` (never reuse a number), and add the row to the index with **Status: draft**.
2. Fill in the header; pick a single **Type** (`feat` or `fix`). **Issue** stays `—`: the workflow creates the issue when the approved spec reaches `develop`.
3. **Problem:** whose it is and how we know it exists, without talking about the solution.
4. **Acceptance criteria**, one behavior per criterion, in the Given / When / Then format:
   - the "then" is observable: exact text on the screen or in the message, route, data sent or stored, response status, item visible or hidden. "Works correctly", "shows an error" or "displays the data" are not enough;
   - start with the main path (`AC-1`), then the variations, the errors (rejection, no permission, invalid data, network failure) and the edges (empty list, limit, time zone, narrow screen);
   - interface texts written as they must appear.
5. **Out of scope:** at least one item, something that looks like part of it and does not go in now.
6. If the spec requires a decision that applies beyond it (a new pattern, a workaround for a gap in another system, a rule that contradicts the specification), point out the ADR to write with the `record-decision` skill.

## 3. Check

Run the `review-spec` skill on the spec and fix the blockers. Do not change the **Status** to "approved": show the verdict to the owner and state the next step (they approve, and the spec reaches `develop` through its own PR, branch `spec/NNN-<slug>`, title `docs(spec-NNN): <description>`, `docs/` only).

## Output

The spec path, the number of criteria, the open questions with the `AC-N` they block, the items pending on other teams and the review verdict.
