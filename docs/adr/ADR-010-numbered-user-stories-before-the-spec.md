# ADR-010 · Record each need as a numbered user story (US-NNN) before its specs

- **Status:** accepted
- **Date:** 2026-12-07
- **Deciders:** template owner
- **Proposed by:** @rafasdoliveira
- **Accepted by:** @rafasdoliveira, 2026-12-07
- **Related:** ADR-001, ADR-004, ADR-011

## Context

A spec turns a direct request into `AC-N` criteria, but the request itself is not recorded anywhere: the user's need (who, what, why) gets lost between the conversation and the spec, and the board only sees the delivery when the implementation issue shows up, after the spec merge. A need is also often bigger than one spec, and nothing tied the specs of the same need together. The Elos project, built from an earlier version of this template, tried user stories as issues before the spec, numbered only by the issue number; that number mixes stories with every other issue and PR, so it says nothing about the story sequence. ADR-004 already foresaw revisiting the flow "when the team prefers to open the issue before the spec or use a Project for the state of the specs".

## Decision

- Every spec comes from a user story. The story is an issue with the `user-story` label, the title `US-NNN: <summary>` and the `.github/ISSUE_TEMPLATE/user-story.yml` form: "As a <role>, I want <action>, so that <benefit>", context, acceptance criteria in business language, the list of its specs and out of scope. The `write-user-story` skill writes it and puts it on the board (ADR-011).
- `US-NNN` is a sequence of its own, like `SPEC-NNN` and `ADR-NNN`: at least three digits, never reused. `node scripts/user-stories.mjs next` gives the next number; the `user-stories.yml` workflow numbers any story opened without it (the form's `US-NNN` placeholder included), in the order they were opened, and reports a repeated number without renaming.
- A story may have several specs. Each spec cites its story in the **User story** field as `US-NNN (#N)` and covers part or all of its criteria; the story lists its specs in the "Specs" section. The spec PR carries `Refs #<story>`, and the PR of the story's last spec carries `Closes #<story>`.
- `spec-issues.yml` does not create the implementation issue of a spec without a story, or whose `US-NNN` does not match the `#N`, and links the created issue as a sub-issue of the story.

## Alternatives considered

- **Story numbered by the issue number (as in Elos):** nothing to maintain, but the number is shared with every issue and PR, so "story 87" says nothing about order or count, and specs cite a number that does not look like a story.
- **Story as a file in a stories folder under `docs/`:** versioned with the code like specs, but it does not show up on the board, and the delivery would only be visible with the implementation issue.
- **File and mirror issue:** traceable on both sides, but the same text in two places ends up diverging.
- **One spec per story:** simpler to link, but forces big specs or tiny stories; the need and the rules have different sizes.

## Consequences

- **We gain:** the request becomes a card from the start, and the board shows story → specs → implementation; every spec has a verifiable origin with a readable id, and the implementation issues hang from the story.
- **We pay:** one more issue per feature and one more workflow; the story text lives on GitHub, outside the repository history; the workflow rejects an approved spec without a matching story; two stories opened at the same instant may need a manual renumbering (the workflow warns).
- **Revisit when:** the project replaces GitHub Projects with another management tool, or stories need to be versioned with the code.
- **Rule in the code:** `.github/ISSUE_TEMPLATE/user-story.yml`, `docs/templates/user-story.md`, `user-story` label in `.github/labels.json`, `scripts/user-stories.mjs` and `.github/workflows/user-stories.yml`, **User story** field in `docs/templates/spec.md` and `readSpec`/`evaluateSpecs` in `scripts/spec-issues.mjs`, skills `write-user-story`, `write-spec`, `review-spec` and `implement-spec`, "Specs and decisions" in `AGENTS.md`.
