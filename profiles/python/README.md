# Python profile

Python with pip, uv or Poetry, tests with pytest and lint with Ruff.

```bash
node scripts/apply-profile.mjs python
```

## What it adds

- **Permissions** (Claude Code, Codex and Gemini CLI): allows pytest, Ruff, mypy and the Alembic queries; asks before installing or removing packages and before `alembic upgrade`; blocks publishing the package, `alembic downgrade` and reading local databases (`*.db`, `*.sqlite3`) and `.pypirc`.
- **`.gitignore`:** virtual environments, caches and build outputs.
- **pre-commit:** `ruff check` and `ruff format --check`, if Ruff is installed.
- **Dependabot:** the `pip` ecosystem (reads `requirements*.txt` and `pyproject.toml`; with uv, replace it with `uv`).
- **CI:** the `python-project` job with install, Ruff and pytest. It uses the `requires-python` version from `pyproject.toml`; without it, replace `python-version-file` with `python-version`.

## After applying

1. If the project does not use Alembic, Ruff or mypy, remove those commands from `profile.json` before applying (or leave them: a rule for a command that does not exist does no harm).
2. Adjust the CI job install step to the project's package manager (`uv sync`, `poetry install`).
3. Fill in the "Commands" table in `AGENTS.md`. Suggestion:

| To                      | Command                            |
| ----------------------- | ---------------------------------- |
| Install dependencies    | `pip install -r requirements.txt`  |
| Run locally             | `<server command>`                 |
| Tests (single run)      | `pytest`                           |
| One test file           | `pytest <file>`                    |
| Lint                    | `ruff check .`                     |
| Formatting              | `ruff format .`                    |
| Type check              | `mypy .`                           |
