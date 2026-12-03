---
name: implementar-mudanca
description: Fluxo completo para implementar funcionalidades, corrigir bugs e refatorar código, do entendimento da tarefa até a verificação final com lint, tipos e testes. Use sempre que a tarefa envolver escrever ou alterar código, incluindo pedidos como "implemente", "crie a tela", "adicione o endpoint", "corrija o bug", "refatore" ou "faça funcionar", mesmo que o usuário não mencione testes ou verificação.
---

# Implementar mudança

Ordem de trabalho para qualquer alteração de código. As regras do projeto (estrutura, convenções, testes, segurança) estão no `AGENTS.md` e não são repetidas aqui: esta skill diz em que ordem trabalhar e o que precisa estar verde antes de dizer que a tarefa terminou.

Se a tarefa tem uma spec em `docs/specs/` (ou a issue aponta para uma SPEC-NNN), siga a skill `implementar-spec`, que usa esta como passo a passo de código. Se é uma funcionalidade nova ou mudança de comportamento com várias regras, sem spec, proponha ao usuário escrever uma (skill `escrever-spec`) antes de começar.

## 0. Issue e branch

Antes de alterar qualquer arquivo, garanta a issue e a branch da tarefa, seguindo os passos 1 e 2 do "Fluxo de trabalho" no `AGENTS.md`:

- Se já estiver numa branch `<N>-<slug>` ligada à issue da tarefa, siga em frente e guarde o número `<N>`.
- Senão, procure a issue (`gh issue list --state open --search ...`). Se o usuário citou um número, confira com `gh issue view <N>`.
- Sem issue, proponha título, tipo e critérios de aceite no padrão do `AGENTS.md` e crie com `gh issue create` (o comando pede confirmação). Depois crie a branch com `gh issue develop <N> --base develop --name <N>-<slug> --checkout`.
- Se o `gh` não estiver instalado ou autenticado, ou o usuário preferir não criar a issue agora, não bloqueie a tarefa: informe e siga; registre no resumo final que a issue e a branch ficaram pendentes.
- Se houver alterações não commitadas de outra tarefa no working tree, avise antes de trocar de branch.

## 1. Entender antes de mexer

- Leia o código envolvido e o vizinho: os padrões que já existem são seguidos, não reinventados.
- Confira o `docs/agentes/estado-atual.md` e os ADRs do assunto (`docs/adr/README.md`).
- Se a tarefa usa uma integração (API, fila, banco de outro sistema), confira o contrato antes de escrever código. Não invente campos nem endpoints.
- Se a tarefa depende de algo que ainda não existe (endpoint, componente compartilhado, permissão), pare e informe o usuário, a menos que a tarefa seja justamente criar essa peça. Não improvise uma versão local.
- Se o pedido for ambíguo a ponto de levar a implementações diferentes, pergunte antes de começar. Se for só um detalhe, decida e mencione a decisão no resumo.

## 2. Planejar mudanças não triviais

Apresente um plano curto (arquivos afetados e o que muda em cada um) e espere confirmação quando a alteração:

- criar um módulo novo ou código compartilhado entre partes do sistema;
- mexer em autenticação, autorização, sessão ou dados sensíveis;
- alterar configuração global, bootstrap, roteamento ou esquema de banco;
- exigir uma dependência nova.

## 3. Implementar

- Mudanças pequenas e focadas no escopo da issue. Não aproveite para refatorar código não relacionado: proponha uma issue nova e mencione no resumo.
- Não adicione dependências por conta própria; se uma for necessária, explique por quê.
- Sem logs de depuração esquecidos no código.
- Comentários só para o porquê que o código não mostra (ver "Comentários no código" no `AGENTS.md`).

## 4. Testes

- Siga a seção "Testes" do `AGENTS.md`, incluindo o padrão AAA.
- Comportamento novo precisa de teste novo.
- Em correção de bug, escreva primeiro um teste que reproduz o bug e confirme que ele falha; depois corrija e confirme que passa.
- Nunca apague, pule ou afrouxe um teste existente só para fazê-lo passar.
- Para escrever ou completar os testes dos arquivos alterados, peça ao agente `escritor-testes` (Claude Code); em outra ferramenta, siga `.claude/agents/escritor-testes.md` como checklist. Bug que ele relatar é corrigido no código, nunca afrouxando o teste.

## 5. Verificação obrigatória

Rode os comandos do passo 4 do "Fluxo de trabalho" do `AGENTS.md`, na ordem, e corrija o que falhar antes de seguir.

- Não declare a tarefa concluída com algum deles falhando.
- Não silencie erros desativando lint, ignorando tipos ou pulando testes sem explicar o motivo ao usuário.
- Se algo falhar por causa externa à sua mudança (teste que já falhava antes, por exemplo), não tente consertar escondido: relate.

## 6. Finalizar

Antes do resumo, peça ao agente `revisor-codigo` (Claude Code) para revisar o diff e corrija o que ele apontar; em outra ferramenta, faça a conferência descrita em `.claude/agents/revisor-codigo.md`. Se a tarefa tomou uma decisão que vale além dela, escreva o ADR (skill `registrar-decisao`) no mesmo PR.

Termine com um resumo curto contendo:

- O que foi alterado e por quê (arquivos principais).
- Resultado da verificação (o que passou, o que falhou, o que não pôde ser rodado).
- Decisões tomadas por conta própria e pontos que merecem atenção.
- Se a mudança alterou arquitetura, estrutura ou convenções, o trecho do `AGENTS.md` ou de `docs/agentes/` atualizado no mesmo PR.
- A issue (`#<N>`) e a branch da tarefa.
- Próximos passos que dependem do usuário: commit, push e PR.

Só faça commit se o usuário pedir, no padrão `<tipo>(#<N>): <descrição>` e sem `Co-Authored-By` nem outra marca de agente de IA. Nunca faça push: entregue ao usuário os comandos do passo 6 do "Fluxo de trabalho" (`git push -u origin <branch>` e `gh pr create --base develop` com `Closes #<N>` no corpo, no modelo `.github/pull_request_template.md`), já preenchidos com a branch, o número da issue e o resumo. Se houver decisões relevantes, sugira registrá-las em comentário na issue.
