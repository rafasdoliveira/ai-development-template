---
name: write-user-story
description: Writes a numbered user story (US-NNN) as a GitHub issue with the user-story label and puts it on the project board, before any spec. Use it when asked for a user story, a story, a new feature or a user's need, or when someone asks for a spec and there is no story for it yet.
---

# Write user story

A user story says **who** needs **what** and **why**, in business language. It comes before the spec: every spec comes from a story and details part or all of its rules in `AC-N` criteria, and a story may have several specs (ADR-010). The story is an issue titled `US-NNN: <summary>`, so it shows on the board and follows the delivery from start to end.

## Inputs

- The request (text, conversation, excerpt from the customer specification) and the role of who uses it.

## 1. Understand

1. Read the whole request and the topic in `docs/agents/current-state.md`.
2. Look for a story that already covers the request: `gh issue list --state all --label user-story --search "<keywords>"`. If there is one, use it (or propose adding criteria to it) instead of creating another.
3. If the request does not say who uses it or the benefit, ask before writing. Rule details do not block the story: they go in the spec.
4. If the owner did not give the priority (P0 urgent, P1 next, P2 when possible), ask along with it. Priority is not the agent's decision.

## 2. Write

1. Read `docs/templates/user-story.md` and copy to a temporary file, outside the repository, the part from `## Story` up to the `---` line.
2. Fill it in following each section's comments and delete them:
   - one role and one benefit per story; two roles with different needs are two stories;
   - acceptance criteria from the user's point of view ("I see the order total before paying"), without screens, endpoints or tables: that belongs to the spec;
   - a story too big for one spec may produce several; say in the Context how it splits. "Specs" starts as `- (none yet)`.
3. Go through the INVEST checklist at the end of the template. An item that fails is fixed before creating the issue; a story that does not get small becomes two.

## 3. Number, create and put on the board

In **supervised** mode (`.agents/autonomy.json`, ADR-011), the tools ask for confirmation before creating the issue and moving the card: show the user the title and body first.

1. Get the next number: `node scripts/user-stories.mjs next` (e.g. `US-008`).
2. Create the issue with the filled-in file:
   `node scripts/gh-write.mjs issue create --title "US-NNN: <summary>" --label "user-story,agent" --body-file <file>`
   If `next` cannot run (no `gh`), create it with the title `US-NNN: <summary>` as is: the `user-stories.yml` workflow puts the number in. Check the final title with `gh issue view <N> --json title`.
3. Put the story on the board, in the "todo" column, with the owner's priority and the size estimated from the number of criteria (scale in "Board" in `AGENTS.md`): `node scripts/board.mjs move <N> todo --priority <P> --size <S>`. If the owner gave a deadline or an estimate, add `--target <YYYY-MM-DD>` and `--estimate <number>`.

## Output

The story id and link (`US-NNN`, `#N`), the story sentence, the criteria, the priority and size on the board, and the next step: write the spec (or the first of its specs) with the `write-spec` skill, which moves the story to "in-progress".
