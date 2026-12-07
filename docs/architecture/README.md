# Architecture (C4 model)

How the system is put together, in [C4 model](https://c4model.com) diagrams: from the context, for someone who does not know the project, down to the components of a container, for someone about to change it. The diagrams are Mermaid inside markdown, which GitHub renders without extra tools and which changes in the same PR as the code (ADR-013). The template is in [`docs/templates/c4.md`](../templates/c4.md).

<!-- FILL IN: when the project has code, create c1-context.md and c2-containers.md from the template and add them to the table below. Until then, this folder only holds this README. -->

## Levels

| Level           | Answers                                                                       | When it exists                                                                 | File                          |
| --------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ----------------------------- |
| 1 · Context     | Who uses the system and which external systems it talks to                    | Always                                                                         | `c1-context.md`               |
| 2 · Containers  | What runs separately (web, API, worker, database, queue), its technology and how they talk | Always                                                            | `c2-containers.md`            |
| 3 · Components  | The parts of one container and the dependencies between them                  | For a container with business rules or a structure the folders do not show     | `c3-<container>-components.md` |
| 4 · Code        | Classes and functions                                                         | Not maintained by hand: the code and `docs/agents/code-map.md` already show it | —                             |
| Deployment      | Where each container runs and how a change gets there (pipeline)              | Whenever there is an environment besides the local one                         | `deployment.md`               |

## Rules

- A diagram shows what exists. What is still a plan carries "(planned)" in its name and points to the spec or ADR that creates it
- A change that creates, removes or replaces a container, an external system or a relationship between them updates the diagram in the same PR. If the change is a decision (ADR), the ADR cites the diagram in **Rule in the code**
- The names are the same at every level and in `docs/agents/code-map.md`
- No secrets, internal addresses or personal data in the diagrams

## Diagrams

New diagram: copy the template, use the level's name and add the row here.

| Level | Diagram | Updated on |
| ----- | ------- | ---------- |
