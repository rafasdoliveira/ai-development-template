# ADR-004 · Create the implementation issue from the approved spec

- **Status:** accepted
- **Date:** 2026-12-03
- **Deciders:** template owner
- **Related:** ADR-001

## Context

If the spec enters the repository together with the code, in the implementation PR, the approved spec only exists outside `develop` until the code is ready, and the issue depends on someone creating it by hand, copying the criteria. For the issue to come from the spec, the spec must reach `develop` before the code, in a PR that does not have an issue yet.

## Decision

- The approved spec reaches `develop` in a PR of its own, touching only `docs/`: the branch is `spec/NNN-<slug>` and the title is `docs(spec-NNN): <description>`, without an issue. `pr-conventions.yml` accepts this format only when the branch and the title have the same number and the PR touches nothing outside `docs/`.
- On a push to `develop` that changes `docs/specs/`, the `spec-issues.yml` workflow creates the issue of each spec with **Status: approved**, no number in the **Issue** field and no issue (open or closed) with `**Spec:** SPEC-NNN` in its body. The issue gets the title `<type>: <spec title>`, the type and `spec` labels, the spec link, the `AC-N` as a checklist and the "Out of scope".
- The workflow does not commit to `develop`: the `implement-spec` skill finds the issue by the `**Spec:** SPEC-NNN` mark and fills in the **Issue** field in the first commit of the `<N>-<slug>` branch.

## Alternatives considered

- **A docs issue before the spec PR:** keeps the "every change has an issue" rule, but creates two issues per spec, and the docs one says nothing beyond the PR title.
- **Issue created by the skill, with `gh`:** depends on someone running the skill, and the approved spec stays outside `develop` until the code is ready.
- **A `SPEC-NNN · <title>` issue title:** departs from the `<type>: <summary>` format of the other issues; the mark in the body is enough to avoid duplicates.

## Consequences

- **We gain:** the approved spec is versioned on `develop`, reviewed in its own PR, and the issue is born from it without a manual step, with the same criteria as the spec.
- **We pay:** one more PR per spec and an exception to the "every change has an issue" rule, limited to `docs/`.
- **Revisit when:** the team prefers opening the issue before the spec or using a Project to track spec status.
- **Rule in the code:** `scripts/spec-issues.mjs`, `checkSpecPr` in `scripts/git-conventions.mjs`, `.github/workflows/spec-issues.yml` and `pr-conventions.yml`, the flow in `docs/README.md` and the `implement-spec` skill.
