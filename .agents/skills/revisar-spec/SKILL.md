---
name: revisar-spec
description: Revisa uma spec de docs/specs/ contra o modelo docs/modelos/spec.md, os contratos das integrações e os ADRs, e diz se ela está pronta para aprovação. Use quando pedirem para revisar, conferir ou aprovar uma spec (SPEC-NNN), antes de implementar uma, ou quando alguém terminar de escrever uma spec.
---

# Revisar spec

Só leia e aponte problemas. Não edite a spec nem troque a **Situação**, a não ser que peçam.

## Entradas

- Caminho da spec (`docs/specs/SPEC-NNN-<slug>.md`). Sem caminho, revise a spec alterada mais recentemente em `docs/specs/`.

## Regras

- Julgue pelo texto da spec, não pelo que o autor provavelmente quis dizer. Critério que precisa de interpretação é um problema.
- Confira no código e no contrato o que a spec cita: endpoints e integrações (no contrato ou no código do outro sistema, nunca no `.env`), permissões, rotas, telas e componentes (em `docs/agentes/mapa-do-codigo.md` e no código). Endpoint que não existe só é aceito em "Pendências de outros times".
- Confira o `docs/agentes/estado-atual.md` do assunto: a spec não pode pedir algo que lá consta como impossível sem tratar disso em "Riscos e perguntas" ou "Pendências de outros times".
- Spec que contraria um ADR aceito de `docs/adr/` sem propor um ADR que o substitua é bloqueante.

## Passos

1. Leia `docs/modelos/spec.md` e a spec inteira.
2. **Cabeçalho:** número igual ao do arquivo e livre em `docs/specs/README.md`; situação, dono, data, tipo (`feat` ou `fix`, um só), área, origem e ADRs relacionados. Valor do modelo sem escolher (`feat | fix`) é ajuste obrigatório.
3. **Problema:** fala do problema, não da solução; diz de quem é e como se sabe que existe.
4. **Contratos e integrações:** todo endpoint da tabela existe com o método citado; o que falta está em "Pendências de outros times".
5. **Critérios de aceite**, um por um:
   - formato Dado / Quando / Então;
   - o "então" é observável (texto exato, rota, dado enviado, status, item visível ou escondido);
   - um comportamento por critério;
   - vira um teste automático sem interpretação. Diga a camada mais baixa que o prova (função pura, validação, cliente/service, componente ou tela, rota).
6. **Cobertura:** há ao menos um caso de erro (recusa da API, sem permissão, dado inválido, falha de rede) e um de borda (lista vazia, limite, período, fuso, tela estreita). Sugira os que faltam como novos `CA-N`, com o texto pronto.
7. **Dados sensíveis:** a spec não pede expor dados pessoais onde não deve, guardá-los no navegador ou mostrar detalhe técnico de erro (seção "Dados sensíveis e segurança" do `AGENTS.md`).
8. **Fora de escopo:** tem pelo menos um item.
9. **Riscos e perguntas:** cada pergunta aberta diz quais `CA-N` bloqueia. Se bloquear o `CA-1`, a spec não está pronta.
10. **Decisões:** se a spec exige uma decisão que vale além dela, indique o ADR a escrever.

## Saída

```
## SPEC-NNN · <título>

**Veredito:** pronta para aprovar | ajustar antes de aprovar | bloqueada

### Bloqueantes
- <seção ou CA-N>: <problema> → <sugestão concreta de texto>

### Ajustes
- ...

### Testes previstos
| Critério | Camada | Arquivo provável |
| -------- | ------ | ---------------- |

### Checklist do modelo
- [x]/[ ] cada item da conferência do fim do modelo
```

Sem bloqueantes e com o checklist completo, o veredito é "pronta para aprovar". Nesse caso, diga o próximo passo: o dono troca a **Situação** para "aprovada" (e a linha em `docs/specs/README.md`), a spec entra na `develop` pelo PR próprio dela (branch `spec/NNN-<slug>`, título `docs(spec-NNN): <descrição>`, só `docs/`), o workflow `issues-das-specs.yml` cria a issue, e a implementação segue com a skill `implementar-spec` (ADR-004).
