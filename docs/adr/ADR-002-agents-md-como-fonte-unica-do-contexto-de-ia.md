# ADR-002 · Manter o AGENTS.md como fonte única do contexto dos agentes de IA

- **Situação:** aceita
- **Data:** 2026-12-03
- **Decisores:** dono do template

## Contexto

Cada ferramenta de IA lê um arquivo diferente: Claude Code o `CLAUDE.md`, Gemini CLI o `GEMINI.md`, e Codex, Cursor e Copilot o `AGENTS.md`. Com um arquivo por ferramenta, as instruções divergiam a cada mudança. O Codex só lê os primeiros 32 KiB do arquivo por padrão (64 KiB com `project_doc_max_bytes = 65536`) e corta o resto sem aviso. Skills seguem o mesmo problema: o Claude Code as lê de `.claude/skills/`, e o Codex, de `.agents/skills/`.

## Decisão

- O `AGENTS.md` é a única fonte das regras. O `CLAUDE.md` e o `GEMINI.md` contêm só `@AGENTS.md`.
- O `AGENTS.md` fica abaixo de 48 KB (o CI confere); o detalhe de um assunto vai para `docs/agentes/`, com uma linha na tabela "Referências" dizendo quando ler.
- Skills ficam em `.agents/skills/`; o `.claude/skills` é um link simbólico para lá, criado pelo `node scripts/configurar.mjs`. Ferramenta sem suporte a skills lê o `SKILL.md` indicado em "Referências" e o segue como roteiro.
- Subagentes ficam em `.claude/agents/`; nas outras ferramentas, o arquivo do agente vale como checklist.
- As permissões continuam por ferramenta (`.claude/settings.json`, `.codex/`, `.gemini/`) e são mantidas equivalentes nas três: o agente não faz push, não lê `.env` e pede confirmação para commit e para o que cria ou altera algo no GitHub.

## Alternativas consideradas

- **Um arquivo por ferramenta:** as instruções divergiam a cada mudança.
- **Gerar os arquivos por script:** mais uma peça para manter, sem ganho sobre o import `@AGENTS.md`.
- **Copiar as skills para `.claude/skills`:** duas cópias que divergem; o link mantém uma só.

## Consequências

- **Ganhamos:** uma regra nova entra em um arquivo só e vale para todas as ferramentas.
- **Pagamos:** o limite de tamanho obriga a mover o detalhe para `docs/agentes/`, que o agente só lê se a "Referências" mandar; a permissão nova precisa ser escrita três vezes; no Windows, o link exige o Modo de Desenvolvedor.
- **Rever quando:** as ferramentas passarem a ler o mesmo arquivo de permissões, ou o Claude Code ler `.agents/skills/` direto.
- **Regra no código:** `CLAUDE.md`, `GEMINI.md`, `.codex/config.toml` (`project_doc_max_bytes`), `scripts/configurar.mjs`, o passo "Tamanho do AGENTS.md" do `ci.yml`, `docs/agentes/ferramentas.md` e a seção "Agentes de IA" do `AGENTS.md`.
