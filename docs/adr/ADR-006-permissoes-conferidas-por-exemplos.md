# ADR-006 · Conferir a equivalência das permissões por exemplos simulados nas três ferramentas

- **Situação:** aceita
- **Data:** 2026-12-03
- **Decisores:** dono do template
- **Relacionadas:** ADR-002, #1

## Contexto

Cada ferramenta de IA tem o próprio formato de permissões: JSON com padrões no Claude Code, regras em Starlark e perfil em TOML no Codex, política em TOML com prioridades no Gemini CLI. O ADR-002 manteve um arquivo por ferramenta e aceitou o custo de "mudar nas três", mas nada conferia que isso acontecia. Na primeira conferência, o Claude Code bloqueava `rm -r` no Bash e só perguntava no PowerShell, onde `rm` é apelido do `Remove-Item` e aceita `-r`.

## Decisão

- `.agents/permissoes.json` lista exemplos de comandos e arquivos com a decisão esperada (`bloquear`, `perguntar`, `liberar`).
- `scripts/permissoes.mjs` lê os arquivos das três ferramentas, simula a decisão de cada uma para cada exemplo (no Claude Code, em Bash e em PowerShell) e falha listando o exemplo e a decisão de cada ferramenta quando alguma diverge. O CI roda o script.
- No Codex, comando sem regra conta como "indefinido", porque a decisão dependeria do modo de aprovação de cada pessoa: todo exemplo de comando precisa de regra explícita lá.
- Permissão nova entra nas três ferramentas e ganha um exemplo no mesmo PR.

## Alternativas consideradas

- **Gerar os três arquivos a partir de um só:** tira o trabalho de escrever três vezes, mas cada formato tem recursos próprios (regex no Gemini, alternativas por posição no Codex, dois shells no Claude Code) que um formato comum perderia, e os comentários de cada arquivo viram código gerado.
- **Conferir só por revisão de PR:** foi o estado anterior; a divergência do PowerShell passou despercebida.

## Consequências

- **Ganhamos:** a divergência aparece no CI, com o exemplo que a mostra; os exemplos documentam o que cada permissão quer dizer.
- **Pagamos:** a simulação reproduz a regra de decisão de cada ferramenta e precisa acompanhar mudanças nelas; o que não tiver exemplo não é conferido.
- **Rever quando:** as ferramentas adotarem um formato de permissões comum, ou alguma oferecer um modo de testar as próprias regras pela linha de comando.
- **Regra no código:** `scripts/permissoes.mjs` e os testes dele, `.agents/permissoes.json`, o passo "Permissões equivalentes" do `ci.yml`, `docs/agentes/ferramentas.md` e a seção "Agentes de IA" do `AGENTS.md`.
