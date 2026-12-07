<!-- Save as docs/specs/SPEC-NNN-<slug>.md (lowercase slug with hyphens), with the next free number, and add the row to docs/specs/README.md. -->

# SPEC-NNN · <short title, with a verb>

- **Status:** draft | in review | approved | implemented
- **Owner:** <who decides about this feature>
- **Author:** <@login of who wrote it; if an agent wrote it, who asked>
- **Approved by:** — <!-- @login and date of who approved: a team member, the author included (ADR-012) -->
- **Date:** YYYY-MM-DD
- **User story:** US-NNN (#N) <!-- the user story (user-story label) this spec comes from; without one, create it first with the write-user-story skill -->
- **Issue:** — <!-- created by the spec-issues.yml workflow when the approved spec reaches develop; the implement-spec skill fills it in here: #number -->
- **Type:** feat | fix <!-- pick one -->
- **Area:** <part of the system affected: module, feature, app or package>
- **Source:** <where the request comes from: customer specification, ticket, conversation (with date); or "internal">
- **Related ADRs:** <ADR-NNN, or "none">

## Problem

<Which problem, whose, and how we know it exists. Two to four sentences, without talking about the solution.>

## Users

<Roles and permissions, frequency of use, devices.>

## Contracts and integrations

<Endpoints, events or tables the feature uses, checked against the contract (OpenAPI, schema). What it needs and the contract does not offer yet goes in "Pending on other teams".>

| Method | Path | Use |
| ------ | ---- | --- |

## Acceptance criteria

One criterion per behavior, in the Given / When / Then format, with the observable result: exact text on the screen or in the message, route, data sent or stored, item visible or hidden, response status.

- **AC-1** · Given <situation>, when <action>, then <observable result>.
- **AC-2** · …

## Out of scope

<What looks like part of it, but does not go in now. Protects the delivery from "while we're at it".>

## Risks and questions

<What nobody has decided yet and which `AC-N` each question blocks. An answered question keeps the date and the answer ("decided on YYYY-MM-DD: ...").>

## Pending on other teams

<Optional. What is missing in another system or team for the spec to be complete, with the issue there when it exists. Without pending items, delete the section.>

---

Checklist before approving (or run the `review-spec` skill):

- [ ] The **User story** field points to the story (`US-NNN (#N)`), and every story criterion this spec takes on is covered by an `AC-N`; the ones left to another spec of the same story are listed in "Out of scope"
- [ ] Every criterion becomes an automated test without interpretation
- [ ] There is at least one error case (rejection, no permission, invalid data) and one edge case (empty list, limit, time zone, narrow screen)
- [ ] Every endpoint or integration cited exists in the contract, or is in "Pending on other teams"
- [ ] "Out of scope" has at least one item
- [ ] No open question blocks `AC-1`
