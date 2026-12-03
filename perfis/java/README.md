# Perfil Java

Java ou Kotlin, com Maven (padrão) ou Gradle.

```bash
node scripts/aplicar-perfil.mjs java
```

## O que entra

- **Permissões** (Claude Code, Codex e Gemini CLI): libera compilar, testar, verificar e gerar o build com Maven e Gradle (wrapper ou instalado); pede confirmação para limpar o repositório local de dependências; bloqueia publicar artefatos (`deploy`, `release:perform`, `publish`) e ler keystores.
- **`.gitignore`:** `target/`, `build/`, `.gradle/`, classes e jars (mantendo os jars dos wrappers) e arquivos da IDE.
- **Dependabot:** ecossistema `maven` (com Gradle, troque por `gradle`).
- **CI:** job `projeto-java` com JDK 21 (Temurin) e `mvnw -B verify`. Ajuste a versão do JDK à do projeto.

Sem passo de pre-commit: o build do Maven ou do Gradle é lento demais para cada commit; a verificação fica no CI e no passo 4 do "Fluxo de trabalho".

## Depois de aplicar

1. Com Gradle, troque no job de CI o cache (`gradle`) e o comando (`./gradlew build`), e o ecossistema do Dependabot.
2. Preencha a tabela "Comandos" do `AGENTS.md`. Sugestão para Maven:

| Para                    | Comando                                   |
| ----------------------- | ----------------------------------------- |
| Instalar dependências   | `./mvnw -B dependency:go-offline`         |
| Rodar localmente        | `./mvnw spring-boot:run` (ou o do projeto)|
| Testes (execução única) | `./mvnw test`                             |
| Um arquivo de teste     | `./mvnw test -Dtest=<Classe>`             |
| Verificação completa    | `./mvnw -B verify`                        |
