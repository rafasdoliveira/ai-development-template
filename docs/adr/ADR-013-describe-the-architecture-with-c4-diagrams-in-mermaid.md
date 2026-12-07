# ADR-013 · Describe the architecture with C4 diagrams in Mermaid, updated in the same PR

- **Status:** accepted
- **Date:** 2026-12-07
- **Deciders:** template owner
- **Proposed by:** @rafasdoliveira
- **Accepted by:** @rafasdoliveira, 2026-12-07
- **Related:** ADR-001, ADR-002

## Context

Specs say what a feature does and ADRs say why, but nothing in the repository says how the system is put together: which containers exist, which external systems they talk to and how. `docs/agents/code-map.md` lists files, which is too low a level for someone joining the project or for an agent deciding where a new piece goes. Diagrams drawn in external tools go stale, because they do not change in the PR that changes the code. The Elos project kept C4 diagrams in Mermaid inside `docs/` and updated them with the code.

## Decision

- `docs/architecture/` holds [C4 model](https://c4model.com) diagrams in Mermaid, one file per diagram, from `docs/templates/c4.md`: context (level 1) and containers (level 2) always, components (level 3) for a container whose rules the folders do not show, and deployment when there is an environment besides the local one. Level 4 (code) is not maintained by hand.
- A change that creates, removes or replaces a container, an external system or a relationship between them updates the diagram in the same PR. What is still a plan carries "(planned)" in its name.
- The names are the same at every level and in `docs/agents/code-map.md`; no secrets, internal addresses or personal data in the diagrams.
- The `code-reviewer` agent checks that a diff that changes containers or integrations updates the diagram.

## Alternatives considered

- **Diagrams in an external tool (Figma, draw.io, Miro):** nicer to draw, but outside the PR, so they go stale; they can still exist as an overview image linked from the README.
- **Structurizr DSL:** one model generating every view, but it needs a tool to render, and GitHub does not show it.
- **No diagrams, only `code-map.md`:** nothing to maintain, but nobody sees the whole without reading the code.

## Consequences

- **We gain:** an up-to-date picture of the system that GitHub renders, reviewed with the code that changes it.
- **We pay:** one more document to update in architectural PRs; Mermaid's C4 support is limited in layout and styling.
- **Revisit when:** Mermaid's C4 support is dropped, or the system grows enough to need a single model generating every view.
- **Rule in the code:** `docs/architecture/README.md`, `docs/templates/c4.md`, "Specs and decisions" and "3. During development" in `AGENTS.md`, `.claude/agents/code-reviewer.md`.
