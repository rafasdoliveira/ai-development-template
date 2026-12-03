# ADR-001 · Registrar specs, decisões e postmortems no repositório

- **Situação:** aceita
- **Data:** 2026-12-03
- **Decisores:** dono do template
- **Relacionadas:** ADR-004

## Contexto

Quando os critérios de aceite ficam só no checklist da issue, eles não são versionados com o código, mudam sem revisão e não têm ligação com os testes que os provam. Decisões guardadas fora do git (cofre de notas, conversas) não são lidas pelos agentes de IA que trabalham no repositório nem revisadas em PR. Nos projetos de origem do template, o documento de estado dos agentes acumulou em parágrafos longos o que cada tela faz, o que difere do combinado e por quê, misturando estado, requisito e decisão.

## Decisão

- **Specs** em `docs/specs/SPEC-NNN-<slug>.md`, pelo modelo `docs/modelos/spec.md`: o problema, os critérios de aceite numerados (`CA-N`, Dado / Quando / Então), o que fica fora e as perguntas abertas. Funcionalidade nova ou mudança de comportamento que não cabe numa issue simples começa por uma spec, revisada pela skill `revisar-spec` e aprovada pelo dono antes da implementação.
- Cada `CA-N` vira pelo menos um teste, escrito antes do código, com o código do critério no nome (skill `implementar-spec`).
- **ADRs** em `docs/adr/`, pelo modelo `docs/modelos/adr.md`. ADR aceito não é reescrito: uma decisão nova o substitui.
- **Postmortems** em `docs/postmortems/`, pelo modelo `docs/modelos/postmortem.md`.
- O `AGENTS.md` continua sendo a regra operacional; o ADR guarda o motivo, e a spec, o comportamento esperado.

## Alternativas consideradas

- **Critérios só na issue:** a issue não é versionada com o código, e o critério não fica ligado ao teste.
- **Decisões só num cofre de notas ou wiki:** fora do git, sem revisão em PR e fora do alcance dos agentes.

## Consequências

- **Ganhamos:** requisito, decisão e teste versionados juntos e revisados no mesmo PR; o agente sabe quando a tarefa terminou (todo `CA-N` com teste passando).
- **Pagamos:** escrever e revisar a spec antes de codar; spec ou ADR desatualizado engana mais que um inexistente.
- **Rever quando:** a equipe adotar outra ferramenta de requisitos que fique versionada com o código.
- **Regra no código:** `docs/README.md`, índices em `docs/specs/README.md` e `docs/adr/README.md`, skills `escrever-spec`, `revisar-spec`, `implementar-spec` e `registrar-decisao`, agente `revisor-codigo` e a seção "Specs e decisões" do `AGENTS.md`.
