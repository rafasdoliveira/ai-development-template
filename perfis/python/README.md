# Perfil Python

Python com pip, uv ou Poetry, testes com pytest e lint com Ruff.

```bash
node scripts/aplicar-perfil.mjs python
```

## O que entra

- **Permissões** (Claude Code, Codex e Gemini CLI): libera pytest, Ruff, mypy e as consultas do Alembic; pede confirmação para instalar ou remover pacotes e para `alembic upgrade`; bloqueia publicar o pacote, `alembic downgrade` e ler bancos locais (`*.db`, `*.sqlite3`) e o `.pypirc`.
- **`.gitignore`:** ambientes virtuais, caches e saídas de build.
- **pre-commit:** `ruff check` e `ruff format --check`, se o Ruff estiver instalado.
- **Dependabot:** ecossistema `pip` (lê `requirements*.txt` e `pyproject.toml`; com uv, troque por `uv`).
- **CI:** job `projeto-python` com instalação, Ruff e pytest. Usa a versão do `requires-python` do `pyproject.toml`; sem ele, troque `python-version-file` por `python-version`.

## Depois de aplicar

1. Se o projeto não usa Alembic, Ruff ou mypy, tire os comandos do `perfil.json` antes de aplicar (ou deixe: regra de comando que não existe não atrapalha).
2. Ajuste a instalação do job de CI ao gerenciador do projeto (`uv sync`, `poetry install`).
3. Preencha a tabela "Comandos" do `AGENTS.md`. Sugestão:

| Para                    | Comando                            |
| ----------------------- | ---------------------------------- |
| Instalar dependências   | `pip install -r requirements.txt`  |
| Rodar localmente        | `<comando do servidor>`            |
| Testes (execução única) | `pytest`                           |
| Um arquivo de teste     | `pytest <arquivo>`                 |
| Lint                    | `ruff check .`                     |
| Formatação              | `ruff format .`                    |
| Checagem de tipos       | `mypy .`                           |
