# Current state

What is in transition, pending or different from what was agreed, by topic. Read the topic's item before starting a task on it (AGENTS.md, "References").

Rules for this file:

- Short: one to three lines per item, pointing to the spec, the ADR or the issue instead of repeating the content
- Only what the code does not show by itself: a mock in place of an endpoint that does not exist yet, a rule that differs from the specification, a half-done migration
- A resolved item leaves this file in the same PR that resolves it

<!-- FILL IN: one heading per topic. Example:

## Payments

- Checkout uses the `services/payments.mock.ts` mock until the API delivers `POST /payments` (backend#42).
- Partial refunds differ from the specification (rule 12): see ADR-007.
-->
