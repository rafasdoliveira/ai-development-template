# Documentação

| Pasta          | O que guarda                                                                      | Modelo                  |
| -------------- | --------------------------------------------------------------------------------- | ----------------------- |
| `specs/`       | **O que** uma funcionalidade faz: problema, critérios de aceite (`CA-N`) e escopo | `modelos/spec.md`       |
| `adr/`         | **Por que** o sistema é construído de um jeito: decisões, alternativas e custos   | `modelos/adr.md`        |
| `postmortems/` | **O que** falhou, a causa e onde corrigir                                         | `modelos/postmortem.md` |
| `agentes/`     | Apoio aos agentes de IA: estado atual, mapa do código e ferramentas               | —                       |
| `modelos/`     | Modelos dos documentos acima                                                      | —                       |

As regras do dia a dia (estrutura, convenções, testes, fluxo de issue e PR) ficam no [`AGENTS.md`](../AGENTS.md).

## Fluxo de uma funcionalidade com spec

1. **Escrever.** Com a skill `escrever-spec`, ou copiando `modelos/spec.md` para `specs/SPEC-NNN-<slug>.md` com o próximo número livre (índice em `specs/README.md`). Começa com **Situação: rascunho**. A spec traduz o pedido em critérios verificáveis e diz o que os contratos (API, integrações) ainda não permitem.
2. **Revisar.** Rode a skill `revisar-spec`. Corrija os bloqueantes até o veredito ser "pronta para aprovar".
3. **Aprovar.** O dono troca a **Situação** para "aprovada". Só o dono aprova; agente de IA não muda a situação por conta própria. A spec aprovada entra na `develop` num PR só de `docs/`, sem issue: branch `spec/NNN-<slug>` e título `docs(spec-NNN): <descrição>` (ADR-004). A revisão do PR é a revisão da spec.
4. **Issue e branch.** Com o merge, o workflow `issues-das-specs.yml` cria a issue (`feat: <título da spec>` ou `fix: ...`, com o link da spec, os `CA-N` como checklist e o "Fora de escopo"). Se ele não puder (ex.: **Tipo** diferente de `feat` ou `fix`), o motivo fica no log da execução. A skill `implementar-spec` acha a issue, cria a branch `<N>-<slug>` e preenche o campo **Issue** no primeiro commit dela (`docs(#N): liga a SPEC-NNN à issue`).
5. **Implementar.** Com a skill `implementar-spec`: cada `CA-N` ganha um teste escrito antes do código, com o código do critério no nome (`CA-2 · recusa período acima de 31 dias`).
6. **Fechar.** A spec passa a "implementada" e ganha a seção `## Implementação` com a tabela critério × teste. O agente `revisor-codigo` confere o diff contra a spec e os ADRs antes do PR.

Tarefa pequena (ajuste de texto, bug de causa óbvia, refatoração) não precisa de spec: segue o fluxo normal do `AGENTS.md`, com a issue e a skill `implementar-mudanca`.

## Quando escrever um ADR

Decisão que afeta mais de uma parte do sistema, depende de outro time ou sistema, contraria um requisito ou seria cara de reverter vira ADR, no mesmo PR do código (skill `registrar-decisao`). ADR aceito não é reescrito: se a decisão mudar, crie outro e marque o antigo como "substituída por ADR-NNN". Índice em `adr/README.md`.

## Quando escrever um postmortem

Falha que chegou a quem usa o sistema (em qualquer ambiente compartilhado) ou que demorou a ser entendida. Sem culpados, dados pessoais nem passo a passo de exploração.
