import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

import { callApi, githubEnvironment, listAll } from './github.mjs'

// Numbers the user stories (ADR-010). A user story is an issue with the user-story label and
// the title "US-NNN: <summary>"; the number is sequential, never reused, and is how specs,
// commits and conversations refer to the story. The write-user-story skill asks for the next
// number (next); the user-stories.yml workflow numbers any story opened without one (number).
export const STORY_LABEL = 'user-story'

const STORY_TITLE = /^(?<id>US-\d{3,}): (?<summary>\S.*)$/
// What a person may type before the summary: the form's "US-NNN:", "story:", "us:", "US-12 -"...
const LOOSE_PREFIX = /^\s*(story|user story|us(-(\d+|n+))?)\s*[:\-–]\s*/i

export function storyId(title) {
  return STORY_TITLE.exec(title)?.groups.id ?? null
}

function idNumber(id) {
  return Number(id.slice('US-'.length))
}

export function formatId(number) {
  return `US-${String(number).padStart(3, '0')}`
}

export function nextStoryId(titles) {
  const numbers = titles.map(storyId).filter((id) => id !== null).map(idNumber)
  return formatId(Math.max(0, ...numbers) + 1)
}

export function numberedTitle(title, id) {
  const summary = title.replace(LOOSE_PREFIX, '').trim()
  return `${id}: ${summary.charAt(0).toLowerCase()}${summary.slice(1)}`
}

// issues: the user stories, open and closed, as { number, title }. The ones without a US-NNN
// number get the next ones, in the order they were opened; a repeated number is a warning,
// because renaming a story people already cite would break the references
export function planNumbers(issues) {
  const sorted = [...issues].sort((a, b) => a.number - b.number)
  const renames = []
  const warnings = []
  const owners = new Map()
  let next = idNumber(nextStoryId(sorted.map(({ title }) => title)))

  for (const { number, title } of sorted) {
    const id = storyId(title)
    if (id === null) {
      const assigned = formatId(next++)
      renames.push({ number, title: numberedTitle(title, assigned) })
      continue
    }
    if (owners.has(id)) {
      warnings.push(`${id} is in #${owners.get(id)} and #${number}: renumber one of them by hand.`)
      continue
    }
    owners.set(id, number)
  }
  return { renames, warnings }
}

// The issue of a story, found by its US-NNN title
export function storyIssue(issues, id) {
  return issues.find(({ title }) => storyId(title ?? '') === id)?.number ?? null
}

// The lists filtered by label lag behind a story created seconds before, and its number would be
// given again. latest is the unfiltered list of issues from the API, which has it: from there come
// the issues with the label or already with a US-NNN title
export function mergeStories(byLabel, latest) {
  const stories = new Map(byLabel.map(({ number, title }) => [number, { number, title }]))
  for (const { number, title, labels = [], pull_request: pullRequest } of latest) {
    if (pullRequest) continue
    if (storyId(title) === null && !labels.some(({ name }) => name === STORY_LABEL)) continue
    stories.set(number, { number, title })
  }
  return [...stories.values()].sort((a, b) => a.number - b.number)
}

const LATEST_ISSUES = 'issues?state=all&sort=created&direction=desc&per_page=100'

function localStories() {
  const output = execFileSync(
    'gh',
    ['issue', 'list', '--label', STORY_LABEL, '--state', 'all', '--limit', '10000', '--json', 'number,title'],
    { encoding: 'utf8' },
  )
  const latest = execFileSync('gh', ['api', `repos/{owner}/{repo}/${LATEST_ISSUES}`], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
  return mergeStories(JSON.parse(output), JSON.parse(latest))
}

async function remoteStories(repository, token) {
  const issues = await listAll(`/repos/${repository}/issues?state=all&labels=${STORY_LABEL}`, token)
  const latest = await callApi(`/repos/${repository}/${LATEST_ISSUES}`, token)
  return mergeStories(
    issues.filter((issue) => !issue.pull_request),
    latest,
  )
}

async function main() {
  const [command, mode] = process.argv.slice(2)

  if (command === 'next' && mode === undefined) {
    process.stdout.write(`${nextStoryId(localStories().map(({ title }) => title))}\n`)
    return
  }
  if (command === 'number' && ['--dry-run', '--apply'].includes(mode)) {
    const { token, repository } = githubEnvironment()
    const { renames, warnings } = planNumbers(await remoteStories(repository, token))
    for (const warning of warnings) process.stdout.write(`${warning}\n`)
    if (renames.length === 0) process.stdout.write('Every user story has a number.\n')
    for (const { number, title } of renames) {
      if (mode === '--apply') {
        await callApi(`/repos/${repository}/issues/${number}`, token, {
          method: 'PATCH',
          body: JSON.stringify({ title }),
        })
      }
      process.stdout.write(`#${number}: ${mode === '--apply' ? 'renamed to' : 'would be'} "${title}"\n`)
    }
    return
  }

  process.stderr.write(
    'Usage:\n' +
      '  node scripts/user-stories.mjs next                       (next US-NNN, through gh)\n' +
      '  node scripts/user-stories.mjs number --dry-run|--apply   (reads GITHUB_TOKEN and GITHUB_REPOSITORY)\n',
  )
  process.exit(2)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    process.stderr.write(`${error.message}\n`)
    process.exit(1)
  })
}
