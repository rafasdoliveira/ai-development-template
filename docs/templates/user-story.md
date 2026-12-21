<!-- A user story is not a file in the repository: it is an issue with the user-story label and the title "US-NNN: <summary>" (ADR-010). Copy into the issue body the part from "## Story" up to the "---" line, replace the texts between < > and delete the comments. Get the number with `node scripts/user-stories.mjs next`; if the title goes without it, the user-stories.yml workflow numbers it. With an agent, use the write-user-story skill. -->

## Story

As a <role>, I want <action>, so that <benefit>.

<!-- One role and one benefit. The role is who actually uses it ("customer who orders from the phone"), not "user". The action says what the person wants to achieve, not the screen or the button. The benefit says why it matters to them; if it repeats the action, it is not the benefit yet. -->

## Context

<How we know the need exists (customer request, conversation with a date, complaint, usage data) and what the person does today without it.>

<!-- Cite the related stories (US-NNN, #N) and, if the story will produce more than one spec, say how it splits. -->

## Acceptance criteria

- [ ] <what the user can do or see, in business language>
- [ ] <include what happens when it goes wrong: what the person sees if data is missing, if they are not allowed, if there is nothing>

<!-- From the user's point of view ("I see the order total before paying"), without screens, endpoints, fields or tables: that belongs to the spec, which details each criterion as AC-N (Given / When / Then). Three to seven criteria; more than that is usually two stories. -->

## Specs

- (none yet)

<!-- One line per spec born from this story, added by the write-spec skill: "- SPEC-NNN · <title> (draft | approved | implemented)". A story may have several specs; each one covers part of the criteria above, and together they cover all of them. -->

## Out of scope

- <what looks like part of this story and does not go in now>

---

Checklist before creating the issue (INVEST):

- [ ] **Independent:** it can be delivered without waiting for another story; any dependency is in the Context
- [ ] **Negotiable:** it states the need, not the solution; no screens, technology or fields
- [ ] **Valuable:** the benefit belongs to the user, not to the team or the system
- [ ] **Estimable:** its size can be told (XS to XL); if not, the Context is missing information
- [ ] **Small:** it fits in an iteration and has up to seven criteria; if bigger, split it
- [ ] **Testable:** every criterion has a result someone can check
- [ ] "Out of scope" has at least one item
