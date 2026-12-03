# Java profile

Java or Kotlin, with Maven (default) or Gradle.

```bash
node scripts/apply-profile.mjs java
```

## What it adds

- **Permissions** (Claude Code, Codex and Gemini CLI): allows compiling, testing, verifying and building with Maven and Gradle (wrapper or installed); asks before purging the local dependency repository; blocks publishing artifacts (`deploy`, `release:perform`, `publish`) and reading keystores.
- **`.gitignore`:** `target/`, `build/`, `.gradle/`, classes and jars (keeping the wrapper jars) and IDE files.
- **Dependabot:** the `maven` ecosystem (with Gradle, replace it with `gradle`).
- **CI:** the `java-project` job with JDK 21 (Temurin) and `mvnw -B verify`. Adjust the JDK version to the project's.

No pre-commit step: a Maven or Gradle build is too slow for every commit; the check stays in CI and in step 4 of the "Workflow".

## After applying

1. With Gradle, change the CI job cache (`gradle`) and command (`./gradlew build`), and the Dependabot ecosystem.
2. Fill in the "Commands" table in `AGENTS.md`. Suggestion for Maven:

| To                      | Command                                       |
| ----------------------- | --------------------------------------------- |
| Install dependencies    | `./mvnw -B dependency:go-offline`             |
| Run locally             | `./mvnw spring-boot:run` (or the project's)   |
| Tests (single run)      | `./mvnw test`                                 |
| One test file           | `./mvnw test -Dtest=<Class>`                  |
| Full check              | `./mvnw -B verify`                            |
