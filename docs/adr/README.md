# Decisões de arquitetura (ADRs)

Cada arquivo registra uma decisão: o contexto que a forçou, o que foi decidido, as alternativas recusadas e o custo. O motivo de usar ADRs está no [ADR-001](ADR-001-registrar-specs-decisoes-e-postmortems-no-repositorio.md).

Para criar um: use a skill `registrar-decisao`, ou copie `docs/modelos/adr.md` para `docs/adr/ADR-NNN-<slug>.md` com o próximo número livre e acrescente a linha na tabela abaixo. ADR aceito não é reescrito; se a decisão mudar, crie outro e marque o antigo como "substituída por ADR-NNN".

Os ADRs 001 a 019 são reservados ao template e valem para todo projeto criado a partir dele; os do projeto começam no 020. Assim, um ADR novo do template pode chegar a um projeto que já existe sem colidir com os dele.

| ADR                                                                      | Decisão                                                                  | Situação |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------ | -------- |
| [001](ADR-001-registrar-specs-decisoes-e-postmortems-no-repositorio.md)  | Registrar specs, decisões e postmortems no repositório                   | aceita   |
| [002](ADR-002-agents-md-como-fonte-unica-do-contexto-de-ia.md)           | Manter o `AGENTS.md` como fonte única do contexto dos agentes de IA      | aceita   |
| [003](ADR-003-commits-sem-coautoria-de-ia.md)                            | Não marcar coautoria de IA em commits, PRs e issues                      | aceita   |
| [004](ADR-004-issue-criada-a-partir-da-spec-aprovada.md)                 | Criar a issue da implementação a partir da spec aprovada                 | aceita   |
| [005](ADR-005-convencoes-verificadas-por-scripts-node-sem-dependencias.md) | Verificar as convenções com scripts Node sem dependências e hooks do git | aceita   |
| [006](ADR-006-permissoes-conferidas-por-exemplos.md)                     | Conferir a equivalência das permissões por exemplos simulados nas três ferramentas | aceita   |
| [007](ADR-007-perfis-por-stack-como-dados.md)                            | Descrever cada stack como dados e gerar as regras de cada ferramenta por script | aceita   |
| [008](ADR-008-versao-no-projeto-e-release-pela-main.md)                  | Ler a versão do arquivo do projeto e publicar o release quando o CI da main passa | aceita   |
