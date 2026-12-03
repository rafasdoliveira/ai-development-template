---
name: iniciar-projeto
description: Adapta o template ao projeto, preenchendo os trechos PREENCHER do AGENTS.md, das permissões das ferramentas de IA, dos hooks, do CI e de docs/agentes/ a partir do código existente ou das respostas do dono. Use logo depois de criar um repositório a partir do template, ao trazer o template para um projeto que já existe, ou quando pedirem para "configurar", "inicializar" ou "adaptar" o AGENTS.md.
---

# Iniciar projeto

O template traz o processo (fluxo de issue, branch, PR, specs, ADRs, permissões) pronto. O que falta é o que depende do projeto, marcado com `PREENCHER` nos arquivos. Esta skill preenche esses trechos com fatos do código, nunca com suposições.

## 1. Inventário

1. Liste os trechos pendentes: `git grep -n "PREENCHER"`.
2. Descubra a stack lendo os arquivos de manifesto e configuração que existirem: `package.json`, `pnpm-workspace.yaml`, `pyproject.toml`, `requirements*.txt`, `pom.xml`, `build.gradle*`, `*.csproj`, `go.mod`, `Cargo.toml`, `Dockerfile`, `docker-compose*.yml`, configurações de lint, testes e formatação, e o `README.md`. Nunca leia `.env`; as variáveis estão no `.env.example`.
3. Leia a estrutura de pastas (até três níveis, sem dependências nem build) e alguns arquivos representativos de cada camada, para descobrir os padrões que o código já segue.
4. Se o repositório está vazio (projeto novo), pergunte ao dono: o que o sistema faz, a stack, a organização das pastas e os comandos. Não escolha a stack por ele.

## 2. Preencher o AGENTS.md

Para cada seção com `PREENCHER`, escreva o que o código mostra e apague o comentário:

- **Visão geral, Stack, Estrutura:** fatos verificáveis (versões dos manifestos, pastas que existem, regras de importação que o código respeita).
- **Comandos:** só comandos que existem (scripts do manifesto, Makefile, tarefas). Rode os de verificação uma vez para confirmar que funcionam; o de testes precisa terminar sozinho (sem modo watch).
- **Convenções, Testes, Dados sensíveis:** regras que o código já segue, em frases verificáveis. Se dois padrões convivem, pergunte ao dono qual vale e registre o outro em `docs/agentes/estado-atual.md`.
- **Verificação (passo 4) e Versões (passo 7):** os comandos na ordem e o que acontece depois do release. Se a versão do projeto mora num manifesto (`package.json`, `pyproject.toml`, `pom.xml`...), apague o `VERSION` do template; senão, ajuste o valor dele. Confira com `node scripts/versao.mjs mostrar`.

Mantenha o tom e o formato do resto do arquivo: listas curtas, regras concretas, sem repetir o que já está escrito. O arquivo precisa ficar abaixo de 48 KB; detalhe longo vai para `docs/agentes/<assunto>.md`, com uma linha na tabela "Referências".

## 3. Permissões, hooks e CI

Se existe um perfil para a stack em `perfis/` (`node scripts/aplicar-perfil.mjs --listar`), aplique-o primeiro: `node scripts/aplicar-perfil.mjs <perfil>`. Ele gera as permissões nas três ferramentas, o `.gitignore`, o pre-commit, o Dependabot e o job de CI, e confere as permissões no fim. Leia o `README.md` do perfil e ajuste ao projeto o que ele indicar (nomes dos scripts, gerenciador de pacotes, versão do runtime). Monorepo com mais de uma stack aplica mais de um perfil. Sem perfil para a stack, faça à mão o que segue e proponha ao dono criar um a partir de `perfis/_modelo/`.

- Nos três arquivos de permissões (`.claude/settings.json`, `.codex/rules/default.rules`, `.gemini/policies/project.toml`), libere os comandos de verificação (lint, testes, build) e peça confirmação para os que instalam ou removem pacotes, com um exemplo de cada em `.agents/permissoes.json`. Comando de teste que entra em modo watch sem uma flag vai para o bloqueio, como no exemplo do `AGENTS.md`. Se o projeto tem outros arquivos sensíveis (bancos locais, certificados, dumps), bloqueie a leitura nos três e no `.geminiignore`.
- No `.githooks/pre-commit`, acrescente as verificações rápidas do projeto (formatação, lint do stage).
- No `.github/workflows/ci.yml`, troque o job comentado `projeto` pelos passos reais. No `.github/dependabot.yml`, acrescente o ecossistema do projeto.
- No `scripts/labels.mjs`, ajuste `REGRAS_DE_AREA` para a organização do código e acrescente as labels `área: <nome>` no `.github/labels.json`.

Esses arquivos pedem confirmação para editar: mostre o diff ao dono.

## 4. Documentos de apoio

- `docs/agentes/mapa-do-codigo.md`: a tabela "Código do projeto", uma linha por arquivo ou pasta relevante.
- `docs/agentes/estado-atual.md`: o que está pela metade, mockado ou diferente do combinado, se houver.
- Decisões de arquitetura que já existem e não estão escritas (ex.: por que tal banco, por que monorepo): proponha ADRs a partir do 020 (001 a 019 são do template) com a skill `registrar-decisao`, com situação "proposta", para o dono aceitar.

## 5. Conferir

- `git grep -n "PREENCHER"` não devolve nada (ou só o que o dono decidiu deixar para depois, listado no resumo).
- `node --test "scripts/*.test.mjs"`, `node scripts/labels.mjs validar`, `node scripts/permissoes.mjs` e `node scripts/conferir-docs.mjs` passam.
- O tamanho do `AGENTS.md` está abaixo de 48 KB (`wc -c AGENTS.md`).

## Resumo final

- O que foi preenchido e de onde veio cada informação (arquivo lido ou resposta do dono).
- O que ficou pendente e por quê.
- ADRs propostos.
- Próximos passos do dono: rodar `node scripts/configurar.mjs` em cada clone, rodar o workflow "Sincronizar labels" uma vez, deixar a `develop` como branch padrão e, se quiser, exigir os checks do CI e das convenções do PR na proteção de branch.
