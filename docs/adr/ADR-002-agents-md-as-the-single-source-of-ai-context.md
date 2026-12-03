# ADR-002 · Keep AGENTS.md as the single source of the AI agents' context

- **Status:** accepted
- **Date:** 2026-12-03
- **Deciders:** template owner

## Context

Each AI tool reads a different file: Claude Code reads `CLAUDE.md`, Gemini CLI reads `GEMINI.md`, and Codex, Cursor and Copilot read `AGENTS.md`. With one file per tool, the instructions drifted apart with every change. By default Codex only reads the first 32 KiB of the file (64 KiB with `project_doc_max_bytes = 65536`) and silently cuts the rest. Skills have the same problem: Claude Code reads them from `.claude/skills/`, and Codex from `.agents/skills/`.

## Decision

- `AGENTS.md` is the only source of rules. `CLAUDE.md` and `GEMINI.md` contain only `@AGENTS.md`.
- `AGENTS.md` stays below 48 KB (CI checks it); the details of a topic go to `docs/agents/`, with a row in the "References" table saying when to read them.
- Skills live in `.agents/skills/`; `.claude/skills` is a symbolic link to it, created by `node scripts/setup.mjs`. A tool without skill support reads the `SKILL.md` listed in "References" and follows it as a script.
- Subagents live in `.claude/agents/`; in other tools, the agent file works as a checklist.
- Permissions remain per tool (`.claude/settings.json`, `.codex/`, `.gemini/`) and are kept equivalent in all three: the agent does not push, does not read `.env` and asks for confirmation before committing and before creating or changing anything on GitHub.

## Alternatives considered

- **One file per tool:** the instructions drifted apart with every change.
- **Generating the files with a script:** one more piece to maintain, with no gain over the `@AGENTS.md` import.
- **Copying the skills to `.claude/skills`:** two copies that drift apart; the link keeps a single one.

## Consequences

- **We gain:** a new rule goes into one file and applies to every tool.
- **We pay:** the size limit forces details into `docs/agents/`, which the agent only reads if "References" says so; a new permission must be written three times; on Windows, the link requires Developer Mode.
- **Revisit when:** the tools start reading the same permissions file, or Claude Code reads `.agents/skills/` directly.
- **Rule in the code:** `CLAUDE.md`, `GEMINI.md`, `.codex/config.toml` (`project_doc_max_bytes`), `scripts/setup.mjs`, the "AGENTS.md size" step of `ci.yml`, `docs/agents/tools.md` and the "AI agents" section of `AGENTS.md`.
