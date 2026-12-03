# Modelo de perfil

Copie esta pasta para `perfis/<stack>/` (nome em minúsculas, sem acento) e preencha:

- **`perfil.json`**, com todos os campos opcionais:
  - `descricao`: aparece em `node scripts/aplicar-perfil.mjs --listar`;
  - `comandos`: prefixos de comando por decisão (`bloquear`, `perguntar`, `liberar`). O script gera a regra nos três formatos (Claude Code em Bash e PowerShell, Codex e Gemini CLI) e um exemplo de cada em `.agents/permissoes.json`. Um prefixo vale para ele mesmo e para ele seguido de argumentos (`cargo test` cobre `cargo test --all`). Libere só verificação; peça confirmação para o que muda dependências; bloqueie o que publica ou destrói;
  - `arquivosBloqueados`: globs de arquivos que os agentes não podem ler nem editar, em qualquer pasta (`*.db` vale para `dados/local.db`);
  - `gitignore`, `preCommit`: linhas acrescentadas ao `.gitignore` e ao `.githooks/pre-commit`. O pre-commit roda em todo commit: só o que é rápido;
  - `dependabot`: ecossistemas do Dependabot (`npm`, `pip`, `maven`, `gradle`, `nuget`, `gomod`, `cargo`, `docker`...);
- **`ci.yml`** (opcional): um job, com dois espaços de recuo, acrescentado ao fim do `.github/workflows/ci.yml`. Prefira comandos que funcionem sem configuração (`--if-present`, `if [ -f ... ]`);
- **`README.md`**: o que o perfil faz, o que ajustar depois de aplicar e uma sugestão para a tabela "Comandos" do `AGENTS.md`.

Teste em um clone limpo: `node scripts/aplicar-perfil.mjs <stack>` termina com "Permissões conferidas", e rodar de novo não muda nada.
