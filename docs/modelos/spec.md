<!-- Salve como docs/specs/SPEC-NNN-<slug>.md (slug em minúsculas, sem acento e com hífens), com o próximo número livre, e acrescente a linha em docs/specs/README.md. -->

# SPEC-NNN · <título curto, com verbo>

- **Situação:** rascunho | em revisão | aprovada | implementada
- **Dono:** <quem decide sobre esta funcionalidade>
- **Data:** AAAA-MM-DD
- **Issue:** — <!-- criada pelo workflow issues-das-specs.yml quando a spec aprovada chega à develop; a skill implementar-spec preenche aqui: #número -->
- **Tipo:** feat | fix <!-- escolha um -->
- **Área:** <parte do sistema afetada: módulo, feature, app ou pacote>
- **Origem:** <de onde vem o pedido: especificação do cliente, ticket, conversa (com data); ou "interna">
- **ADRs relacionados:** <ADR-NNN, ou "nenhum">

## Problema

<Qual problema, de quem, e como sabemos que ele existe. Duas a quatro frases, sem falar de solução.>

## Quem usa

<Perfis e permissões, frequência de uso, dispositivos.>

## Contratos e integrações

<Endpoints, eventos ou tabelas que a funcionalidade usa, conferidos no contrato (OpenAPI, schema). O que ela precisa e o contrato ainda não oferece vai em "Pendências de outros times".>

| Método | Caminho | Uso |
| ------ | ------- | --- |

## Critérios de aceite

Um critério por comportamento, no formato Dado / Quando / Então, com o resultado observável: texto exato da tela ou da mensagem, rota, dado enviado ou gravado, item visível ou escondido, status da resposta.

- **CA-1** · Dado <situação>, quando <ação>, então <resultado observável>.
- **CA-2** · …

## Fora de escopo

<O que parece fazer parte, mas não entra agora. Protege a entrega do "já que estamos aqui".>

## Riscos e perguntas

<O que ninguém decidiu ainda e quais `CA-N` cada pergunta bloqueia. Pergunta respondida fica com a data e a resposta ("decidido em AAAA-MM-DD: ...").>

## Pendências de outros times

<Opcional. O que falta em outro sistema ou time para a spec ficar completa, com a issue de lá quando existir. Sem pendências, apague a seção.>

---

Conferência antes de aprovar (ou rode a skill `revisar-spec`):

- [ ] Todo critério vira um teste automático sem interpretação
- [ ] Há pelo menos um caso de erro (recusa, sem permissão, dado inválido) e um de borda (lista vazia, limite, fuso, tela estreita)
- [ ] Todo endpoint ou integração citado existe no contrato, ou está em "Pendências de outros times"
- [ ] "Fora de escopo" tem pelo menos um item
- [ ] Nenhuma pergunta aberta bloqueia o `CA-1`
