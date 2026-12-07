<!-- Save as docs/adr/ADR-NNN-<slug>.md (lowercase slug with hyphens), with the next free number, and add the row to docs/adr/README.md. -->

# ADR-NNN · <the decision in one sentence, with a verb>

- **Status:** proposed | accepted | superseded by ADR-NNN | rejected
- **Date:** YYYY-MM-DD
- **Deciders:** <who decided>
- **Proposed by:** <@login of who proposed it; if an agent wrote it, who asked>
- **Accepted by:** — <!-- @login and date of who accepted: a team member, the author included (ADR-012) -->
- **Related:** <SPEC-NNN, ADR-NNN, issues (#N, other-repository#N)>

## Context

<What forced the decision: a technical, business, contract or requirement constraint. Facts, not opinions. Three to six sentences.>

## Decision

<What was decided, in the present tense ("The screen…", "Every query…"). Concrete enough for someone to check in the code.>

## Alternatives considered

- **<alternative>:** <why it was not chosen>.

## Consequences

- **We gain:** <what becomes easier>.
- **We pay:** <what becomes harder or more expensive>.
- **Revisit when:** <the condition that makes the decision unnecessary>.
- **Rule in the code:** <where the decision shows up: file, test, lint, hook, AGENTS.md section>.

---

Checklist before accepting:

- [ ] The context makes sense without having been in the conversation
- [ ] There is at least one real alternative, with the reason it was rejected
- [ ] There is at least one negative consequence
- [ ] The decision says where it is checked (test, lint, hook, AGENTS.md)
