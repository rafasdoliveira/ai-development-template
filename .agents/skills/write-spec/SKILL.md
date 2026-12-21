---
name: write-spec
description: Writes a spec in docs/specs/ from a user story (US-NNN, an issue with the user-story label), following the docs/templates/spec.md template, with verifiable AC-N acceptance criteria, and opens the spec PR. Use it when asked to write, create, draft or detail a spec, or when a user story or a new feature with several rules arrives without a spec.
---

# Write spec

The spec says **what** the feature does, in criteria that become tests without interpretation. It does not say how to implement it. Every spec comes from a user story and details part or all of its criteria; a story may have several specs (ADR-010). The agent writes the draft and opens the PR; any team member approves it, the author included (ADR-012).

## Inputs

- The user story (`US-NNN` or its issue number) or the request, and who owns the decision.

## 1. Understand

1. **Story first.** With an id or number, check with `gh issue view <N>` that the issue has the `user-story` label and a `US-NNN: ...` title. Without one, search: `gh issue list --state all --label user-story --search "<keywords>"`. With no story, write it first with the `write-user-story` skill: a spec without a story does not start. Move the story to "in-progress": `node scripts/board.mjs move <story> in-progress --iteration current --start today` (if it is already there, from an earlier spec, skip it).
2. Read the whole story, its "Specs" section (what the other specs of the story already cover), the request and the topic in `docs/agents/current-state.md`.
3. Check what already exists: the area's code, the specs in `docs/specs/README.md` (do not duplicate a spec) and the ADRs in `docs/adr/README.md` the topic touches.
4. Check in the contract (OpenAPI, schema, the other system's code) each endpoint or integration the feature needs. What does not exist goes to "Pending on other teams", never into a criterion as if it existed.
5. List what the request does not answer. Ask the user what blocks the main behavior; the rest goes to "Risks and questions", with the `AC-N` each question blocks.

## 2. Write

1. Copy `docs/templates/spec.md` to `docs/specs/SPEC-NNN-<slug>.md`, with the next free number from `docs/specs/README.md` (never reuse a number), and add the row to the index with **Status: draft**.
2. Fill in the header: **User story** is `US-NNN (#N)`, both from the story's issue (the workflow rejects a pair that does not match); **Author** is the login of who asked for the spec (`gh api user --jq .login`); pick a single **Type** (`feat` or `fix`). **Issue** stays `—`: the workflow creates the issue, as a sub-issue of the story, when the approved spec reaches `develop`.
3. **Problem:** whose it is and how we know it exists, without talking about the solution.
4. **Acceptance criteria**, one behavior per criterion, in the Given / When / Then format:
   - the "then" is observable: exact text on the screen or in the message, route, data sent or stored, response status, item visible or hidden. "Works correctly", "shows an error" or "displays the data" are not enough;
   - start with the main path (`AC-1`), then the variations, the errors (rejection, no permission, invalid data, network failure) and the edges (empty list, limit, time zone, narrow screen);
   - interface texts written as they must appear;
   - every story criterion this spec takes on becomes one or more `AC-N`. What the story asks and this spec does not cover goes to "Out of scope", saying whether another spec of the same story takes it.
5. **Out of scope:** at least one item, something that looks like part of it and does not go in now.
6. If the spec requires a decision that applies beyond it (a new pattern, a workaround for a gap in another system, a rule that contradicts the specification), point out the ADR to write with the `record-decision` skill.
7. Add the spec to the story's "Specs" section: `node scripts/gh-write.mjs issue edit <story> --body-file <file>`, with the current body (`gh issue view <story> --json body --jq .body`) plus the line `- SPEC-NNN · <title> (draft)`, replacing `- (none yet)`.

## 3. Check

Run the `review-spec` skill on the spec and fix the blockers.

## 4. Open the spec PR

The spec reaches `develop` in a `docs/`-only PR (ADR-004), which is where the team reviews it. In **supervised** mode (`.agents/autonomy.json`, ADR-011), propose the commit and give the user the push and `node scripts/gh-write.mjs pr create` commands instead of running them:

1. Work on the `spec/NNN-<slug>` branch, from an up-to-date `develop` (`git switch develop`, `git pull`, `git switch -c spec/NNN-<slug>`).
2. Commit only the `docs/` files: `docs(spec-NNN): <description>`.
3. `git push -u origin spec/NNN-<slug>` and `node scripts/gh-write.mjs pr create --draft --base develop --title "docs(spec-NNN): <description>" --body-file <file>`. The body says `Refs #<story>` (not `Closes`: the story only closes with the implementation of its last spec), the review verdict and the open questions.
4. Do not change the **Status** to "approved" on your own. When a team member, who may be the author, approves the PR or says they approve (check the login with `gh api user --jq .login` against the list in `docs/README.md`, "Team" section; ADR-012), fill in **Approved by** with the login and the date, change the **Status** (in the spec, in `docs/specs/README.md` and in the story's "Specs" line), commit `docs(spec-NNN): approve the spec`, push and run `gh pr ready <PR>`. The merge is the owner's; with it, the workflow creates the implementation issue.

## Output

The spec path, its story (`US-NNN`, `#N`), the number of criteria, the open questions with the `AC-N` they block, the items pending on other teams, the review verdict and the link to the spec PR.
