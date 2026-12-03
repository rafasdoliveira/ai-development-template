---
name: implementar-spec
description: Implementa uma spec aprovada de docs/specs/ critério por critério, com o teste de cada CA-N escrito antes do código, da issue e da branch até a atualização da spec. Use quando pedirem para implementar, desenvolver ou "fazer" uma spec, uma SPEC-NNN ou uma issue que aponte para uma spec.
---

# Implementar spec

O "pronto" desta tarefa é: todo `CA-N` da spec tem um teste que passa, nada fora da spec foi implementado e a verificação do `AGENTS.md` está verde. As regras de código estão no `AGENTS.md`; o passo a passo de código está na skill `implementar-mudanca`. Esta skill diz a ordem quando há spec.

## Entradas

- Caminho da spec (`docs/specs/SPEC-NNN-<slug>.md`) ou número da issue. Com uma issue, procure a spec citada no corpo (`**Spec:** SPEC-NNN`) ou no campo **Issue** da spec. Sem spec, pare: proponha escrevê-la (skill `escrever-spec`), ou siga a skill `implementar-mudanca` se a tarefa for pequena.

## 1. Conferir se a spec pode ser implementada

1. Leia a spec inteira.
2. **Situação** precisa ser "aprovada". Se for "rascunho" ou "em revisão", rode a skill `revisar-spec` e mostre o resultado. Implemente só se o veredito for "pronta para aprovar" **e** o dono confirmar a aprovação; então troque a situação para "aprovada".
3. Liste as perguntas abertas de "Riscos e perguntas" e os `CA-N` que cada uma bloqueia. Critério bloqueado não é implementado: fica no relatório como pendente. Não invente a resposta.

## 2. Issue e branch

Siga os passos 1 e 2 do "Fluxo de trabalho" do `AGENTS.md`, com estes detalhes:

- Se o campo **Issue** já tem número, confira com `gh issue view <N>` e use-o.
- Senão, procure a issue que o workflow `issues-das-specs.yml` criou quando a spec aprovada chegou à `develop` (ADR-004): `gh issue list --state all --search "SPEC-NNN in:body"`. Se a spec ainda não está na `develop`, o caminho normal é o PR da spec antes do código (branch `spec/NNN-<slug>`, título `docs(spec-NNN): <descrição>`, só `docs/`): proponha esse PR ao usuário e pare.
- Só sem issue nenhuma e com a spec já na `develop` (o workflow recusou a spec, e o motivo está no log dele), crie à mão (o comando pede confirmação): título `<tipo>: <título da spec em minúsculas>`, labels `<tipo>,spec,agent`, corpo com `## Contexto` começando por `- **Spec:** SPEC-NNN, em <caminho do arquivo>`, `## O que fazer` resumindo o problema, `## Critérios de aceite` com cada `CA-N` como checklist e `## Fora do escopo` copiado da spec.
- Crie a branch com `gh issue develop <N> --base develop --name <N>-<slug> --checkout`. Se houver alterações não commitadas de outra tarefa, avise antes.
- Preencha o campo **Issue** da spec com `#<N>` e a linha em `docs/specs/README.md`, e sugira ao usuário o commit `docs(#<N>): liga a SPEC-NNN à issue` antes do código.

## 3. Ler o contexto

- O item do assunto em `docs/agentes/estado-atual.md` e os arquivos da área em `docs/agentes/mapa-do-codigo.md`.
- Cada ADR em **ADRs relacionados** e o índice `docs/adr/README.md`. Se a spec contraria um ADR aceito, pare e avise.
- Os contratos da seção "Contratos e integrações". Diferença entre a spec e o contrato: pare e relate; não contorne.
- O código que já existe na área e o compartilhado: o que existe é usado, não recriado.

## 4. Planejar e mostrar o plano

Monte a tabela e mostre-a antes de escrever código:

| Critério | Camada | Arquivo de teste | Arquivo de código |
| -------- | ------ | ---------------- | ----------------- |
| CA-1     |        |                  |                   |

- Escolha a camada mais baixa que prova o critério: regra de cálculo na função, não clicando na tela; texto e comportamento visível no componente ou na tela.
- Um critério pode precisar de mais de um teste (regra + tela). Um teste nunca cobre dois critérios.
- Se a implementação exigir uma decisão que vale além da spec (padrão novo, dependência nova, contorno de lacuna de outro sistema), escreva um ADR com situação "proposta" (skill `registrar-decisao`) e pare até o dono aceitá-lo.
- Peça confirmação do plano nos casos do passo 2 da skill `implementar-mudanca`.

## 5. Implementar, um critério por vez

Para cada `CA-N`, na ordem da spec:

1. **Teste primeiro.** O nome do teste começa com o código do critério e diz o resultado: `CA-2 · recusa período acima de 31 dias`. Siga o padrão AAA do `AGENTS.md`. O agente `escritor-testes` pode escrever o teste do critério (passe o `CA-N` e o arquivo); ele não escreve o código.
2. **Rode e veja falhar** pelo motivo certo (a asserção, não um import quebrado).
3. **Implemente o mínimo** para passar.
4. **Rode de novo e veja passar.**
5. Critério que não vira teste automático (impressão, som, hardware, aparência) recebe verificação manual descrita no relatório, nunca um teste vazio ou que não prova nada.

Durante a implementação:

- Nada do "Fora de escopo" nem melhorias "já que estamos aqui". O que for necessário e estiver fora da spec vai para o relatório (e, se for o caso, para uma issue nova).
- Textos da interface exatamente como a spec escreve, quando ela escreve.

## 6. Fechar

1. Verificação do passo 4 do "Fluxo de trabalho" do `AGENTS.md`, tudo verde.
2. Peça ao agente `revisor-codigo` (Claude Code) para revisar o diff contra a spec e os ADRs, e corrija o que ele apontar. Em outra ferramenta, faça a conferência descrita em `.claude/agents/revisor-codigo.md`.
3. Atualize a spec:
   - **Situação:** "implementada" (ou mantenha "aprovada" se ficou critério pendente), também em `docs/specs/README.md`;
   - acrescente ao final a seção `## Implementação`, com a branch e a tabela `Critério | Teste | Situação` (✅ passou, ⏸ bloqueado por pergunta, 👁 verificação manual), mais notas da verificação manual.
4. Atualize `docs/agentes/estado-atual.md` e `docs/agentes/mapa-do-codigo.md` no que a entrega mudou, de forma curta, apontando para a spec em vez de repetir os critérios.
5. Não faça commit sem pedido nem push.

## Relatório final

```
## SPEC-NNN · <título>

| Critério | Teste | Situação |
| -------- | ----- | -------- |

**Pendentes:** <CA-N bloqueados e a pergunta que os bloqueia, ou "nenhum">
**Fora da spec, mas necessário:** <itens, ou "nada">
**ADRs:** <criados ou propostos, ou "nenhum">
**Verificação:** lint, tipos e testes <resultado>; manual <o que foi conferido ou "não se aplica">
**Issue e branch:** #<N>, <N>-<slug>
```

Depois, entregue os comandos do passo 6 do "Fluxo de trabalho" do `AGENTS.md` (push e `gh pr create`), com o título `<tipo>(#<N>): <título da spec>` e o corpo no modelo do PR, contendo "Implementa SPEC-NNN: CA-1, CA-2, ..." e `Closes #<N>`.
