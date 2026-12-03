# ADR-006 · Check permission parity with examples simulated in the three tools

- **Status:** accepted
- **Date:** 2026-12-03
- **Deciders:** template owner
- **Related:** ADR-002, #1

## Context

Each AI tool has its own permission format: JSON with patterns in Claude Code, Starlark rules and a TOML profile in Codex, a TOML policy with priorities in Gemini CLI. ADR-002 kept one file per tool and accepted the cost of "changing it in all three", but nothing checked that this happened. On the first check, Claude Code blocked `rm -r` in Bash and only asked in PowerShell, where `rm` is an alias of `Remove-Item` and accepts `-r`.

## Decision

- `.agents/permissions.json` lists examples of commands and files with the expected decision (`block`, `ask`, `allow`).
- `scripts/permissions.mjs` reads the three tools' files, simulates each one's decision for each example (in Claude Code, in Bash and in PowerShell) and fails listing the example and each tool's decision when any of them differs. CI runs the script.
- In Codex, a command without a rule counts as "unset", because the decision would depend on each person's approval mode: every command example needs an explicit rule there.
- A new permission goes into the three tools and gets an example in the same PR.

## Alternatives considered

- **Generating the three files from a single one:** removes the work of writing it three times, but each format has its own features (regex in Gemini, per-position alternatives in Codex, two shells in Claude Code) that a common format would lose, and each file's comments would become generated code.
- **Checking only in PR review:** that was the previous state; the PowerShell mismatch went unnoticed.

## Consequences

- **We gain:** a mismatch shows up in CI, with the example that reveals it; the examples document what each permission means.
- **We pay:** the simulation reproduces each tool's decision rule and must follow changes to them; whatever has no example is not checked.
- **Revisit when:** the tools adopt a common permission format, or one of them offers a way to test its own rules from the command line.
- **Rule in the code:** `scripts/permissions.mjs` and its tests, `.agents/permissions.json`, the "Equivalent permissions" step of `ci.yml`, `docs/agents/tools.md` and the "AI agents" section of `AGENTS.md`.
