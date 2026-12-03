# ADR-007 · Descrever cada stack como dados e gerar as regras de cada ferramenta por script

- **Situação:** aceita
- **Data:** 2026-12-03
- **Decisores:** dono do template
- **Relacionadas:** ADR-005, ADR-006, #1

## Contexto

O template não assume stack, mas todo projeto acaba escrevendo as mesmas coisas para a sua: liberar os comandos de teste e lint para os agentes, pedir confirmação para instalar pacotes, bloquear a publicação, ignorar as saídas de build, configurar o Dependabot e um job de CI. Escrever as permissões à mão exige conhecer três formatos (JSON do Claude Code em dois shells, Starlark do Codex, TOML com prioridades do Gemini CLI), e foi assim que as divergências do ADR-006 apareceram.

## Decisão

- Cada stack tem uma pasta em `perfis/<stack>/` com um `perfil.json` (prefixos de comando por decisão, arquivos bloqueados, linhas de `.gitignore` e de pre-commit, ecossistemas do Dependabot), um `ci.yml` com um job e um `README.md` com o que ajustar depois.
- `scripts/aplicar-perfil.mjs` gera as regras nos formatos de cada ferramenta e os exemplos de `.agents/permissoes.json` a partir do `perfil.json`, acrescenta os trechos de texto entre marcadores `>>> perfil: <nome>` e `<<< perfil: <nome>`, e confere as permissões no fim. Rodar de novo não duplica nada; mais de um perfil pode ser aplicado no mesmo repositório.
- O template traz `node`, `python` e `java`, e `perfis/_modelo/` para criar os outros. A skill `iniciar-projeto` aplica o perfil antes de preencher o resto.
- Os arquivos de permissão do template continuam escritos à mão (ADR-006): o script só acrescenta as regras do perfil.

## Alternativas consideradas

- **Um template por stack:** cada mudança no processo teria de ser repetida em todos, e um monorepo com duas stacks não caberia em nenhum.
- **Trechos prontos em cada formato, para copiar:** quem cria um perfil precisaria conhecer os três formatos, e nada garantiria que as três versões dizem o mesmo.
- **Gerar todos os arquivos de permissão a partir de dados:** recusado no ADR-006 pelos recursos próprios de cada formato.

## Consequências

- **Ganhamos:** perfil novo é só dados; as regras geradas são equivalentes por construção e conferidas pelo mesmo script do CI.
- **Pagamos:** os perfis supõem os comandos mais comuns da stack (`npm test`, `pytest`, `mvnw verify`), e o projeto ajusta o que for diferente; remover um perfil é manual.
- **Rever quando:** as ferramentas de IA adotarem um formato de permissões comum.
- **Regra no código:** `scripts/aplicar-perfil.mjs` e os testes dele, `perfis/`, a skill `iniciar-projeto` e as seções "Comandos" e "Referências" do `AGENTS.md`.
