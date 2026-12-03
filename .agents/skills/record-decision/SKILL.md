---
name: record-decision
description: Writes an ADR in docs/adr/ or a postmortem in docs/postmortems/, from the templates in docs/templates/, and updates the index. Use it when a task makes a decision that applies beyond it, when asked to record, document or justify an architecture decision, or when a failure reaches users and needs to be analyzed.
---

# Record decision

## ADR

When: a decision that affects more than one part of the system, depends on another team or system, goes against a requirement or would be expensive to reverse (`docs/README.md`).

1. Check the `docs/adr/README.md` index: if an accepted ADR already covers the topic, the new decision **supersedes** it (a new ADR, and the old one becomes "superseded by ADR-NNN" in its status and in the index). An accepted ADR is never rewritten.
2. Copy `docs/templates/adr.md` to `docs/adr/ADR-NNN-<slug>.md`, with the next free number, and add the row to the index.
3. Write:
   - **Context:** the facts that forced the decision, understandable by someone who was not in the conversation;
   - **Decision:** in the present tense, concrete enough to check in the code;
   - **Alternatives:** at least one real one, with the reason it was rejected;
   - **Consequences:** what we gain, what we pay (at least one negative), when to revisit and where the rule shows up (file, test, hook, `AGENTS.md` section).
4. **Status:** "proposed". Only the owner changes it to "accepted"; an AI agent never accepts an ADR.
5. If the decision changes a day-to-day rule, update `AGENTS.md` in the same PR, citing the ADR.

## Postmortem

When: a failure that reached users of the system, in any shared environment, or that took a long time to understand.

1. Copy `docs/templates/postmortem.md` to `docs/postmortems/PM-NNN-<slug>.md`, with the next free number, and add the row to `docs/postmortems/README.md`.
2. Blameless: describe what the system allowed to happen, not who made the mistake.
3. No personal or customer data, passwords, tokens or step-by-step exploitation. Real error messages go in without the sensitive data.
4. Keep the proven fact (with its evidence) apart from the hypothesis.
5. Every cause has at least one action, with the place where it will be done and the issue.
6. State the condition for closing the postmortem.

## Output

The document path, its status and what needs the owner (accepting the ADR, prioritizing the postmortem actions).
