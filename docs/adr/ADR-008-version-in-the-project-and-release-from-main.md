# ADR-008 · Read the version from the project file and publish the release when CI on main passes

- **Status:** accepted
- **Date:** 2026-12-03
- **Deciders:** template owner
- **Related:** ADR-005, #1

## Context

`develop` is the working branch and `main` only receives what goes to production. Each delivery to `main` must become an identifiable version, with a tag and notes, without depending on someone remembering the steps. Each stack keeps the version in a different place (`package.json`, `pyproject.toml`, `pom.xml`, Gradle, `Cargo.toml`, `.csproj`), and the template cannot pick one.

## Decision

- The version follows SemVer and lives in a project file. `scripts/version.mjs` finds the file by itself among the known formats (or a plain `VERSION`); with more than one file and different versions, the right file is named in `.github/version.json`.
- It is bumped on `develop`, before the release. The release is a PR from `develop` to `main` titled `chore(release): vX.Y.Z`, merged with a merge commit.
- On every PR to `main` (release or hotfix), `pr-conventions.yml` checks that the version has no tag, is not lower than the latest and, on a release, matches the title.
- When CI on `main` finishes green, `release.yml` (through `workflow_run`) creates the `vX.Y.Z` tag on the commit that passed and the GitHub Release with notes generated from the PRs, grouped by the type labels. If the tag already exists, it does nothing.

## Alternatives considered

- **release-please:** opens a PR on `main` with the version and the CHANGELOG; with `develop` as the working branch, that commit has to go back to `develop` on every release, and the back-merge often conflicts.
- **semantic-release (version computed from the commits):** the version stops being in the reviewed code, and many builds read the version from the manifest.
- **Tags created by hand:** depends on remembering the steps, and the tag may land on a commit that did not pass CI.

## Consequences

- **We gain:** every delivery to `main` becomes a tag and a release with notes, only after green CI, without a manual step; the version in the code is the same as the tag, on any stack.
- **We pay:** someone must bump the version before the release PR (the PR turns red and says why if they forget); `workflow_run` only works from the file on the default branch; each format's reader covers the common case, and a project whose version is computed at build time points to a `VERSION` in `.github/version.json`.
- **Revisit when:** the project needs pre-releases (`-rc.N`) or deploying on release.
- **Rule in the code:** `scripts/version.mjs` and its tests, `.github/workflows/release.yml` and `pr-conventions.yml`, `.github/release.yml`, `VERSION` and the "Versions and releases" section of `AGENTS.md`.
