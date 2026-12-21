import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { callApi, githubEnvironment, listAll } from './github.mjs'
import { STORY_LABEL, storyIssue } from './user-stories.mjs'

// Creates the issue of each approved spec that reaches develop (ADR-004) and links it as a
// sub-issue of the user story the spec comes from (ADR-010). Runs in the spec-issues.yml
// workflow; the spec format is the one in docs/templates/spec.md.
const SPEC_FILE = /^SPEC-\d{3,}-[a-z0-9-]+\.md$/
const SPEC_TYPES = new Set(['feat', 'fix'])
// "US-007 (#42)": the story number and its issue
const STORY_FIELD = /^(?<id>US-\d{3,}) \(#(?<issue>\d+)\)$/

function field(text, label) {
  const line = new RegExp(String.raw`^- \*\*${label}:\*\*[ \t]*(.*)$`, 'm').exec(text)
  return line ? line[1].replaceAll(/<!--.*?-->/g, '').trim() : ''
}

function section(text, heading) {
  const body = new RegExp(
    String.raw`^## ${heading}[ \t]*\n([\s\S]*?)(?=^## |^---$|(?![\s\S]))`,
    'm',
  ).exec(text)
  return body ? body[1].trim() : ''
}

export function readSpec(text, file) {
  const header = /^# (SPEC-\d{3,}) · (.+)$/m.exec(text)
  if (!header) return null

  const [, id, title] = header
  return {
    id,
    title: title.trim(),
    file,
    status: field(text, 'Status').toLowerCase(),
    issue: /^#(\d+)$/.exec(field(text, 'Issue'))?.[1] ?? null,
    story: STORY_FIELD.exec(field(text, 'User story'))?.groups ?? null,
    type: field(text, 'Type'),
    area: field(text, 'Area'),
    source: field(text, 'Source'),
    adrs: field(text, 'Related ADRs'),
    problem: section(text, 'Problem'),
    criteria: section(text, 'Acceptance criteria')
      .split('\n')
      .filter((line) => /^- \*\*AC-\d+\*\*/.test(line))
      .map((line) => line.replace(/^- /, '- [ ] ')),
    outOfScope: section(text, 'Out of scope'),
  }
}

// The spec's issue is the one whose body says "**Spec:** SPEC-NNN", with or without a link: so
// an issue opened by hand before the workflow also counts
export function specIssue(issues, id) {
  const mark = new RegExp(String.raw`\*\*Spec:\*\*\s*\[?${id}\b`)
  return issues.find(({ body }) => mark.test(body ?? ''))?.number ?? null
}

export function issueTitle(spec) {
  return `${spec.type}: ${spec.title.charAt(0).toLowerCase()}${spec.title.slice(1)}`
}

export function issueBody(spec, specUrl) {
  return [
    '## Context',
    '',
    `- **Spec:** [${spec.id}](${specUrl}), in \`${spec.file}\``,
    `- **User story:** ${spec.story.id} (#${spec.story.issue})`,
    `- **Area:** ${spec.area || '—'}`,
    `- **Source:** ${spec.source || '—'}`,
    `- **ADRs:** ${spec.adrs || '—'}`,
    '',
    'Issue created by the `spec-issues.yml` workflow when the approved spec reached `develop`.',
    '',
    '## What to do',
    '',
    spec.problem,
    '',
    `Implement it with the \`implement-spec\` skill (${spec.file}), which fills in the spec's **Issue** field in the branch's first commit.`,
    '',
    '## Acceptance criteria',
    '',
    ...spec.criteria,
    '',
    '## Out of scope',
    '',
    spec.outOfScope || '—',
  ].join('\n')
}

export function evaluateSpecs(specs, issues, baseUrl) {
  const pending = []
  const warnings = []

  for (const spec of specs) {
    if (spec.status !== 'approved' || spec.issue !== null) continue

    const existing = specIssue(issues, spec.id)
    if (existing !== null) {
      warnings.push(`${spec.id} already has issue #${existing}: fill in the spec's Issue field.`)
      continue
    }
    if (!SPEC_TYPES.has(spec.type)) {
      warnings.push(`${spec.id} created no issue: its Type is "${spec.type}", and must be feat or fix.`)
      continue
    }
    if (spec.story === null) {
      warnings.push(`${spec.id} created no issue: the User story field must be "US-NNN (#N)".`)
      continue
    }
    const storyNumber = storyIssue(issues.filter(isStory), spec.story.id)
    if (String(storyNumber) !== spec.story.issue) {
      const actual = storyNumber === null ? 'no user story has that number' : `it is #${storyNumber}`
      warnings.push(
        `${spec.id} created no issue: ${spec.story.id} is not issue #${spec.story.issue} (${actual}).`,
      )
      continue
    }
    if (spec.criteria.length === 0) {
      warnings.push(`${spec.id} created no issue: the spec has no "- **AC-N** · ..." criteria.`)
      continue
    }

    pending.push({
      id: spec.id,
      title: issueTitle(spec),
      body: issueBody(spec, `${baseUrl}/${spec.file}`),
      labels: [spec.type, 'spec'],
      story: spec.story.issue,
    })
  }

  return { pending, warnings }
}

// The API gives labels as objects; tests may give plain names
function isStory({ labels = [] }) {
  return labels.some((label) => (label.name ?? label) === STORY_LABEL)
}

export function readSpecFolder(folder) {
  return readdirSync(folder)
    .filter((name) => SPEC_FILE.test(name))
    .sort()
    .map((name) => readSpec(readFileSync(path.join(folder, name), 'utf8'), `docs/specs/${name}`))
    .filter((spec) => spec !== null)
}

// Open and closed (the API list includes PRs, which do not get in the way of the search)
async function listIssues(repository, token) {
  const issues = await listAll(`/repos/${repository}/issues?state=all`, token)
  return issues.map(({ number, title, body, labels }) => ({ number, title, body, labels }))
}

async function createIssue(repository, token, { title, body, labels }) {
  const created = await callApi(`/repos/${repository}/issues`, token, {
    method: 'POST',
    body: JSON.stringify({ title, body, labels }),
  })
  return created
}

// The sub-issues API takes the child issue's internal id, not its number
async function linkToStory(repository, token, story, issueId) {
  await callApi(`/repos/${repository}/issues/${story}/sub_issues`, token, {
    method: 'POST',
    body: JSON.stringify({ sub_issue_id: issueId }),
  })
}

async function main() {
  const [folder, baseUrl, mode] = process.argv.slice(2)
  if (!folder || !baseUrl || !['--dry-run', '--create'].includes(mode)) {
    process.stderr.write(
      'Usage: node scripts/spec-issues.mjs <specs folder> <base url> --dry-run|--create\n' +
        'Reads GITHUB_TOKEN and GITHUB_REPOSITORY (e.g. organization/repository) from the environment.\n',
    )
    process.exit(2)
  }
  const { token, repository } = githubEnvironment()

  const issues = await listIssues(repository, token)
  const { pending, warnings } = evaluateSpecs(readSpecFolder(folder), issues, baseUrl)
  for (const warning of warnings) process.stdout.write(`${warning}\n`)
  if (pending.length === 0) process.stdout.write('No approved spec without an issue.\n')

  for (const item of pending) {
    if (mode === '--dry-run') {
      process.stdout.write(`${item.id}: would create "${item.title}"\n${item.body}\n\n`)
      continue
    }
    const created = await createIssue(repository, token, item)
    const number = created.number
    process.stdout.write(`${item.id}: issue #${number} created ("${item.title}")\n`)
    try {
      await linkToStory(repository, token, item.story, created.id)
      process.stdout.write(`${item.id}: #${number} is a sub-issue of user story #${item.story}\n`)
    } catch (error) {
      // The issue exists now: failing here would make the next run try to create it again
      process.stdout.write(`${item.id}: could not link #${number} to #${item.story}: ${error.message}\n`)
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    process.stderr.write(`${error.message}\n`)
    process.exit(1)
  })
}
