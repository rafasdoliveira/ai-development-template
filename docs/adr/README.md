# Decisões de arquitetura (ADRs)

Cada arquivo registra uma decisão: o contexto que a forçou, o que foi decidido, as alternativas recusadas e o custo. O motivo de usar ADRs está no [ADR-001](ADR-001-registrar-specs-decisoes-e-postmortems-no-repositorio.md).

Para criar um: use a skill `registrar-decisao`, ou copie `docs/modelos/adr.md` para `docs/adr/ADR-NNN-<slug>.md` com o próximo número livre e acrescente a linha na tabela abaixo. ADR aceito não é reescrito; se a decisão mudar, crie outro e marque o antigo como "substituída por ADR-NNN".

Os ADRs 001 a 005 vêm do template e valem para todo projeto criado a partir dele. Os do projeto começam no 006.

| ADR                                                                      | Decisão                                                                  | Situação |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------ | -------- |
| [001](ADR-001-registrar-specs-decisoes-e-postmortems-no-repositorio.md)  | Registrar specs, decisões e postmortems no repositório                   | aceita   |
| [002](ADR-002-agents-md-como-fonte-unica-do-contexto-de-ia.md)           | Manter o `AGENTS.md` como fonte única do contexto dos agentes de IA      | aceita   |
| [003](ADR-003-commits-sem-coautoria-de-ia.md)                            | Não marcar coautoria de IA em commits, PRs e issues                      | aceita   |
| [004](ADR-004-issue-criada-a-partir-da-spec-aprovada.md)                 | Criar a issue da implementação a partir da spec aprovada                 | aceita   |
| [005](ADR-005-convencoes-verificadas-por-scripts-node-sem-dependencias.md) | Verificar as convenções com scripts Node sem dependências e hooks do git | aceita   |
