# Architecture decisions (ADRs)

Each file records a decision: the context that forced it, what was decided, the rejected alternatives and the cost. The reason for using ADRs is in [ADR-001](ADR-001-keep-specs-decisions-and-postmortems-in-the-repository.md).

To create one: use the `record-decision` skill, or copy `docs/templates/adr.md` to `docs/adr/ADR-NNN-<slug>.md` with the next free number and add the row to the table below. An accepted ADR is not rewritten; if the decision changes, create another one and mark the old one "superseded by ADR-NNN".

ADRs 001 to 019 are reserved for the template and apply to every project created from it; the project's own ADRs start at 020. This way a new template ADR can reach an existing project without colliding with its own.

| ADR                                                                        | Decision                                                                            | Status   |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | -------- |
| [001](ADR-001-keep-specs-decisions-and-postmortems-in-the-repository.md)   | Keep specs, decisions and postmortems in the repository                             | accepted |
| [002](ADR-002-agents-md-as-the-single-source-of-ai-context.md)             | Keep `AGENTS.md` as the single source of the AI agents' context                     | accepted |
| [003](ADR-003-no-ai-co-authorship.md)                                      | Do not mark AI co-authorship in commits, PRs and issues                             | accepted |
| [004](ADR-004-create-the-issue-from-the-approved-spec.md)                  | Create the implementation issue from the approved spec                              | accepted |
| [005](ADR-005-enforce-conventions-with-dependency-free-node-scripts.md)    | Enforce the conventions with dependency-free Node scripts and git hooks             | accepted |
| [006](ADR-006-check-permission-parity-with-examples.md)                    | Check permission parity with examples simulated in the three tools                  | accepted |
| [007](ADR-007-stack-profiles-as-data.md)                                   | Describe each stack as data and generate each tool's rules with a script            | accepted |
| [008](ADR-008-version-in-the-project-and-release-from-main.md)             | Read the version from the project file and publish the release when CI on main passes | accepted |
| [009](ADR-009-english-as-the-template-language.md)                         | Write the template in English                                                       | accepted |
| [010](ADR-010-numbered-user-stories-before-the-spec.md)                    | Record each need as a numbered user story (US-NNN) before its specs                 | accepted |
| [011](ADR-011-choose-supervised-or-autonomous-agents-at-setup.md)          | Choose at setup whether the agents work supervised or autonomously                  | accepted |
| [012](ADR-012-any-team-member-accepts-adrs-and-approves-specs.md)          | Let any team member accept ADRs and approve specs, the author included              | accepted |
| [013](ADR-013-describe-the-architecture-with-c4-diagrams-in-mermaid.md)    | Describe the architecture with C4 diagrams in Mermaid, updated in the same PR       | accepted |
| [014](ADR-014-update-projects-from-the-template-by-three-way-comparison.md) | Record the template version in each project and update it by three-way comparison | accepted |
