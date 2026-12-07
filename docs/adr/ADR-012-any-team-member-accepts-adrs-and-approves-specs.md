# ADR-012 · Let any team member accept ADRs and approve specs, the author included

- **Status:** accepted
- **Date:** 2026-12-07
- **Deciders:** template owner
- **Proposed by:** @rafasdoliveira
- **Accepted by:** @rafasdoliveira, 2026-12-07
- **Related:** ADR-001, ADR-004, ADR-011

## Context

Until now only the owner accepted ADRs and approved specs (`AGENTS.md`, `docs/README.md` and the skills `record-decision`, `review-spec` and `write-spec`). In a team, everything waits for the owner. The Elos project first required a member other than the author to accept, and then dropped that rule: in a team of four, each with other tasks, the document waited for a colleague's reading before becoming an issue and code. A private repository on GitHub's free plan has no branch protection, so GitHub cannot require an approval: the rule is a convention, checked by the agent and in the review.

## Decision

- The team members are listed in `docs/README.md`, "Team" section, with their GitHub login. Joining or leaving the list is the owner's decision, in a PR that only changes that section. With a single person, the list has only the owner.
- Any member accepts an ADR or approves a spec, **the author included**. A spec still needs the "ready to approve" verdict of the `review-spec` skill first.
- The approval is given with an **Approve** review on the PR of the ADR or spec, or by asking the agent. The agent checks the login with `gh api user --jq .login` and only accepts when it is on the list.
- The acceptance is recorded in the document: **Proposed by** and **Accepted by** in an ADR, **Author** and **Approved by** in a spec, with the login and the date. When an agent writes the document, the author is the person who asked (the `gh` login of the session). Rejecting follows the same rule: the ADR becomes "rejected" and the spec goes back to "draft", always with the reason on the PR.
- An AI agent still never accepts or approves on its own. Merging PRs and setting the priority of user stories remain the owner's (ADR-011).

## Alternatives considered

- **Only the owner (as before):** one person decides everything, and becomes the bottleneck.
- **A member other than the author (Elos' first rule):** every decision gets a second opinion, but the flow stops when colleagues are busy.
- **Two members:** safer, but slow in a small team, and most decisions are scoped to one module.
- **Require approval through GitHub (branch protection or mandatory CODEOWNERS):** GitHub would enforce the rule, but it is not available for private repositories on the free plan.

## Consequences

- **We gain:** decisions and specs move without depending only on the owner, and who accepted what stays recorded with login and date.
- **We pay:** a decision may go in without anyone else reading it; the owner's review at the merge becomes the only point where another person reads the document; a bad decision only shows later, and fixing it costs a new ADR or a revised spec.
- **Revisit when:** a decision accepted without another reader has to be reverted, the team grows, or the repository gets branch protection.
- **Rule in the code:** "Team" section and step "Approve" in `docs/README.md`; templates `docs/templates/adr.md` and `docs/templates/spec.md`; "Specs and decisions" and "Don't" in `AGENTS.md`; skills `record-decision`, `review-spec` and `write-spec`.
