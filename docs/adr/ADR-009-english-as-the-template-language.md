# ADR-009 · Write the template in English

- **Status:** accepted
- **Date:** 2026-12-03
- **Deciders:** template owner
- **Related:** #3

## Context

The template was first written in Portuguese, following the projects it came from: file and folder names, script identifiers and messages, skills, ADRs, labels and the spec format. Since it is meant to be reused by any team and on any stack, a Portuguese base limits who can adopt it, and mixing languages (English tool names and keywords next to Portuguese identifiers) made the scripts harder to read. Parts of the conventions are read by the scripts (spec fields, the `AC-N` criteria, label names, example decisions), so the language is part of the contract, not only of the prose.

## Decision

- Everything in the template is in English: file and folder names, code identifiers, comments, script output, workflow and job names, labels, issue and PR templates, skills, subagents, ADRs and documentation.
- The formats read by scripts use English keywords: spec fields (`Status`, `Type`, `Area`, `Source`, `Related ADRs`), sections (`Problem`, `Acceptance criteria`, `Out of scope`), statuses (`draft`, `approved`), criteria `AC-N` in Given / When / Then, label prefixes (`area: `, `priority: `) and permission decisions (`block`, `ask`, `allow`).
- A project created from the template may write its own specs, ADRs and code in another language, as long as it keeps the keywords the scripts read, or adjusts the scripts and their tests in the same PR.

## Alternatives considered

- **Keep Portuguese:** limits adoption outside Portuguese-speaking teams.
- **Two versions, one per language:** every process change would have to be made twice, and the copies would drift apart.
- **Configurable keywords per language:** more code to maintain for a need no project has yet.

## Consequences

- **We gain:** a template any team can read, and code with a single language in identifiers and messages.
- **We pay:** teams writing in another language mix it with the English keywords of the spec and the labels; existing projects created from the Portuguese version need a migration to receive template updates.
- **Revisit when:** a project needs the keywords in another language.
- **Rule in the code:** `scripts/spec-issues.mjs` (spec fields and sections), `scripts/labels.mjs` (`area: ` prefix), `scripts/permissions.mjs` (decisions), `docs/templates/` and `.github/labels.json`.
