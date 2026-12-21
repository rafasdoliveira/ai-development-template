# ADR-014 · Record the template version in each project and update it by three-way comparison

- **Status:** accepted
- **Date:** 2026-12-21
- **Deciders:** template owner
- **Proposed by:** @rafasdoliveira
- **Accepted by:** @rafasdoliveira, 2026-12-21
- **Related:** ADR-005, ADR-007, ADR-008, #7, #8, #11

## Context

"Use this template" on GitHub copies the files into a single commit, without the history of the template: the project does not know which version it came from and cannot merge later ones. Fixes such as those of #7 are copied by hand or never arrive, and projects end up fixing the same defect on their own. Some template files are the same in every project, and others exist to be filled in, so copying everything over would erase the work of the project. The metrics (#8) also need the version to tell whether a new one helped.

## Decision

- **Origin:** the template ships a `.template-version` file with its own version (`0.3.0`), and the project inherits it. Projects are created from `main`, which only holds releases (ADR-008), so the version points to the `vX.Y.Z` tag. A project from before the file records its origin by hand, as a version or a commit of the template.
- **In the template,** the check of the release PR refuses a `.template-version` different from `VERSION`. In a project, the two are independent: `VERSION` or the manifest is the version of the project.
- **Three classes of files,** listed as data in `scripts/sync-template.mjs`; a file in no class is reported, and a test requires every file of the template to have one:
  - **common:** scripts, git hooks, workflows other than CI, skills, subagents, issue and PR templates, `docs/templates/`, profiles and the ADRs 001 to 019;
  - **filled in:** `AGENTS.md`, `ci.yml`, Dependabot, labels and their area rules, the permissions of the AI tools, `pre-commit`, `.gitignore`, `docs/README.md`, the indexes and `docs/agents/`;
  - **of the project:** `README.md`, `VERSION`, specs, its own ADRs, saved metrics, the autonomy mode and the board.
- **Comparison:** `scripts/sync-template.mjs` compares the template at the origin, the template at the target version and the project. A common file the project did not change is added, updated or removed. One changed on both sides is a conflict: it is reported with the difference and left alone. For a filled in file, only what changed in the template is shown. Files of the project are ignored.
- **Safety:** without `--write` nothing changes. With it, the script requires a clean working tree and a branch other than `develop` and `main`, and never commits. `.template-version` only moves to the target when no conflict is left or the person confirms they were handled (`--resolved`).
- The template is read from its public repository into a temporary folder, always from a release tag as the target. The update reaches the project through an issue and a PR like any other change.

## Alternatives considered

- **Merging the template as a git remote:** without common history, the first merge conflicts in every file, and filled in files conflict again in every update.
- **Publishing the scripts as an npm package:** updates would be simple, but only for the scripts, not for skills, workflows and documents, and it would break the rule of no dependencies (ADR-005).
- **Tools such as Copier or Cruft:** they solve the same problem, but require Python in every project and rewriting the template with variables.
- **Opening the update PRs automatically:** it needs a token with access to each project, and workflow changes would arrive without anyone asking for them.

## Consequences

- **We gain:** a fix in the template reaches the projects with one command, conflicts are visible, and the metrics can be read by template version.
- **We pay:** every new template file needs a class, two version files have to match in the template, and conflicts and filled in files are still handled by hand.
- **We pay:** an update brings scripts and hooks that run on the machine of whoever uses them, so the PR has to be read before the merge.
- **Not covered:** a project created from the Portuguese version, whose files have other names.
- **Revisit when:** most updates end in conflicts, which would mean that the classes are wrong.
- **Rule in the code:** `.template-version`, the `sync-template` script and its tests, and the release check in `scripts/version.mjs`.
