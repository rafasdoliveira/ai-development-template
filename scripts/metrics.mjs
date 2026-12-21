import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { compareVersions, readTemplateVersion, readVersion } from './version.mjs'

// Measures whether the process is followed, whether the deliveries have quality and whether the
// template helps, from the PRs, issues and CI runs on GitHub. How to read it is in
// docs/metrics/README.md. It informs: no target fails CI, and there is no overall score, which
// would hide one bad indicator behind the others.
export const RESULTS_FOLDER = 'docs/metrics'
export const TEMPLATE_LABEL = 'template'
const SMALL_SAMPLE = 10

const percent = { unit: '%' }
export const INDICATORS = {
  criteriaTicked: { ...percent, question: 'Process', name: 'Criteria ticked in closed issues', min: 95 },
  featReviewed: { ...percent, question: 'Process', name: '`feat` PRs with a recorded review', min: 100 },
  mergedFailing: { ...percent, question: 'Process', name: 'PRs merged with a failing repository check', max: 0 },
  mergedFailingExternal: { ...percent, question: 'Process', name: 'PRs merged with a failing external check' },
  firstRunGreen: { ...percent, question: 'Quality', name: 'PRs whose first CI run is green', min: 90 },
  withTest: { ...percent, question: 'Quality', name: '`feat` and `fix` PRs with a test', min: 95 },
  fixPerFeat: { ...percent, question: 'Quality', name: '`fix` PRs for each `feat` PR' },
  linesPerPr: { unit: '', question: 'Quality', name: 'Lines per code PR (median)', max: 800 },
  // A count: one defect is already a fact, whatever the sample
  templateDefects: { unit: '', question: 'Template', name: 'Template defects fixed in the project', max: 0, count: true },
}

const GENERATED = /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|pnpm-lock\.yaml|yarn\.lock|poetry\.lock|uv\.lock|Cargo\.lock|go\.sum)$|\.(svg|png|jpe?g|gif|webp|ico|pdf|woff2?)$/i
const TEST_FILE = /(^|\/)(tests?|__tests__)\/|[.-](test|spec)\.\w+$|(^|\/)test_[^/]+\.py$|_test\.\w+$|Tests?\.(java|kt|cs)$/
const FAILURES = new Set(['FAILURE', 'ERROR', 'TIMED_OUT', 'STARTUP_FAILURE'])

// ------------------------------------------------------------- calculations (pure, tested)

export function isTestFile(file) {
  return TEST_FILE.test(file)
}

export function codeLines(files) {
  return files.filter((file) => !GENERATED.test(file.path)).reduce((sum, { lines }) => sum + lines, 0)
}

export function median(values) {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

export function countCriteria(body) {
  const text = (body ?? '').replaceAll('\r\n', '\n')
  const section = /^## Acceptance criteria[^\n]*\n([\s\S]*?)(?=^## |$(?![\s\S]))/m.exec(text)?.[1] ?? text
  const items = [...section.matchAll(/^\s*[-*] \[([ xX])\]/gm)]
  return { ticked: items.filter(([, mark]) => mark !== ' ').length, total: items.length }
}

export function failingChecks(checks) {
  const latest = new Map()
  for (const check of checks) {
    const key = `${check.own}/${check.name}`
    if (!latest.has(key) || (check.startedAt ?? '') > (latest.get(key).startedAt ?? '')) latest.set(key, check)
  }
  const failing = [...latest.values()].filter(({ conclusion }) => FAILURES.has(conclusion))
  return { own: failing.some(({ own }) => own), external: failing.some(({ own }) => !own) }
}

// null when CI never finished on the PR. A run that needed another attempt was not green at first
export function firstRunGreen({ branch, createdAt, mergedAt }, runs) {
  const [first] = runs
    .filter((run) => run.branch === branch && ['success', 'failure'].includes(run.conclusion))
    .filter((run) => run.createdAt >= createdAt && run.createdAt <= mergedAt)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  return first ? first.conclusion === 'success' && first.attempt === 1 : null
}

function typeOf({ title }) {
  return /^([a-z]+)(\([^)]*\))?!?:/.exec(title)?.[1]
}

export function measure({ pullRequests, issues, runs }) {
  const prs = pullRequests.filter(
    ({ branch, title }) => !branch.startsWith('dependabot/') && !title.startsWith('chore(release)'),
  )
  const ofType = (...types) => prs.filter((pr) => types.includes(typeOf(pr)))
  const round = (number) => Math.round(number * 10) / 10
  const share = (id, part, sample) => ({ id, value: sample ? round((100 * part) / sample) : null, sample })
  const shareOf = (id, list, test) => share(id, list.filter(test).length, list.length)

  const criteria = issues.map(({ body }) => countCriteria(body))
  const sum = (key) => criteria.reduce((total, item) => total + item[key], 0)
  const firstRuns = prs.map((pr) => firstRunGreen(pr, runs)).filter((green) => green !== null)
  const code = ofType('feat', 'fix', 'refactor', 'perf')

  return [
    share('criteriaTicked', sum('ticked'), sum('total')),
    shareOf('featReviewed', ofType('feat'), ({ reviews }) => reviews > 0),
    shareOf('mergedFailing', prs, ({ checks }) => failingChecks(checks).own),
    shareOf('mergedFailingExternal', prs, ({ checks }) => failingChecks(checks).external),
    shareOf('firstRunGreen', firstRuns, Boolean),
    shareOf('withTest', ofType('feat', 'fix'), ({ files }) => files.some((file) => isTestFile(file.path))),
    share('fixPerFeat', ofType('fix').length, ofType('feat').length),
    { id: 'linesPerPr', value: median(code.map(({ files }) => codeLines(files))), sample: code.length },
    {
      id: 'templateDefects',
      value: prs.filter(({ labels }) => labels.includes(TEMPLATE_LABEL)).length,
      sample: prs.length,
    },
  ]
}

export function verdict({ id, value, sample }) {
  const { min, max, count } = INDICATORS[id]
  if (value === null) return 'no data'
  if (min === undefined && max === undefined) return 'trend'
  if (!count && sample < SMALL_SAMPLE) return 'small sample'
  return (min === undefined || value >= min) && (max === undefined || value <= max) ? 'ok' : 'off target'
}

export function report({ version, template, since, until, results }, previous = null) {
  const show = (id, value) => (value === null || value === undefined ? '—' : `${value}${INDICATORS[id].unit}`)
  const target = ({ min, max, unit }) => {
    if (min !== undefined) return min === 100 && unit === '%' ? '100%' : `>= ${min}${unit}`
    if (max === undefined) return 'trend only'
    return max === 0 ? `0${unit}` : `<= ${max}${unit}`
  }
  const rows = results.map((result) => {
    const indicator = INDICATORS[result.id]
    const before = previous?.results.find(({ id }) => id === result.id)?.value
    return [
      indicator.question,
      indicator.name,
      show(result.id, result.value),
      result.sample,
      target(indicator),
      verdict(result),
      show(result.id, before),
    ]
  })
  const day = (date) => date.slice(0, 10)
  return [
    `Version ${version}${template ? ` (template ${template})` : ''}, from ${since ? day(since) : 'the beginning'} to ${day(until)}`,
    '',
    ...[
      ['Question', 'Indicator', 'Value', 'Sample', 'Target', 'Result', previous?.version ?? 'Previous'],
      Array(7).fill('---'),
      ...rows,
    ].map((cells) => `| ${cells.join(' | ')} |`),
    '',
  ].join('\n')
}

// The repository is checked because a project created from the template may inherit its files
export function previousResult(root, repository, version) {
  const folder = path.join(root, RESULTS_FOLDER)
  if (!existsSync(folder)) return null
  return (
    readdirSync(folder)
      .filter((file) => /^\d+\.\d+\.\d+\.json$/.test(file))
      .map((file) => JSON.parse(readFileSync(path.join(folder, file), 'utf8')))
      .filter((saved) => saved.repository === repository && compareVersions(saved.version, version) < 0)
      .sort((a, b) => compareVersions(a.version, b.version))
      .at(-1) ?? null
  )
}

export function readArguments(args) {
  const options = { since: null, save: false, json: false }
  const rest = [...args]
  while (rest.length > 0) {
    const arg = rest.shift()
    if (arg === '--save') options.save = true
    else if (arg === '--json') options.json = true
    else if (arg === '--since') {
      const day = rest.shift() ?? ''
      const date = new Date(`${day}T00:00:00Z`)
      // 2026-02-31 becomes March in some engines: the round trip catches it
      if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== day) {
        throw new Error('--since needs a date, as YYYY-MM-DD')
      }
      options.since = date.toISOString()
    } else throw new Error(`Unknown option ${arg}`)
  }
  return options
}

// ------------------------------------------------------------- reading GitHub, through gh

function gh(...args) {
  return JSON.parse(execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }))
}

const PULL_REQUESTS = `query($owner: String!, $name: String!, $cursor: String) {
  repository(owner: $owner, name: $name) {
    pullRequests(states: MERGED, first: 25, after: $cursor, orderBy: {field: UPDATED_AT, direction: DESC}) {
      pageInfo { hasNextPage endCursor }
      nodes {
        number title headRefName createdAt mergedAt updatedAt
        labels(first: 20) { nodes { name } }
        reviews { totalCount }
        files(first: 100) { totalCount nodes { path additions deletions } }
        commits(last: 1) { nodes { commit { statusCheckRollup { contexts(first: 100) { nodes {
          __typename
          ... on CheckRun { name conclusion startedAt checkSuite { workflowRun { databaseId } } }
          ... on StatusContext { context state createdAt }
        } } } } } }
      }
    }
  }
}`

const ISSUES = `query($owner: String!, $name: String!, $cursor: String) {
  repository(owner: $owner, name: $name) {
    issues(states: CLOSED, first: 100, after: $cursor, orderBy: {field: UPDATED_AT, direction: DESC}) {
      pageInfo { hasNextPage endCursor }
      nodes { closedAt updatedAt stateReason body }
    }
  }
}`

// From the latest update back: what was last updated before the period was also merged before it
function readPages(query, field, repository, since) {
  const [owner, name] = repository.split('/')
  const nodes = []
  for (let cursor = null; ; ) {
    const variables = ['-f', `owner=${owner}`, '-f', `name=${name}`, ...(cursor ? ['-f', `cursor=${cursor}`] : [])]
    const page = gh('api', 'graphql', '-f', `query=${query}`, ...variables).data.repository[field]
    nodes.push(...page.nodes)
    const older = since && page.nodes.some(({ updatedAt }) => updatedAt < since)
    if (!page.pageInfo.hasNextPage || older) return nodes
    cursor = page.pageInfo.endCursor
  }
}

function toCheck(node) {
  return node.__typename === 'CheckRun'
    ? { name: node.name, conclusion: node.conclusion, startedAt: node.startedAt, own: Boolean(node.checkSuite?.workflowRun) }
    : { name: node.context, conclusion: node.state, startedAt: node.createdAt, own: false }
}

function readFiles(repository, { number, files }) {
  const listed =
    files.totalCount > files.nodes.length
      ? gh('api', '--paginate', '--slurp', `repos/${repository}/pulls/${number}/files?per_page=100`)
          .flat()
          .map(({ filename, additions, deletions }) => ({ path: filename, additions, deletions }))
      : files.nodes
  return listed.map(({ path: file, additions, deletions }) => ({ path: file, lines: additions + deletions }))
}

function readGitHub(repository, since) {
  const inPeriod = (date) => !since || date >= since
  const pullRequests = readPages(PULL_REQUESTS, 'pullRequests', repository, since)
    .filter(({ mergedAt }) => inPeriod(mergedAt))
    .map((node) => ({
      number: node.number,
      title: node.title,
      branch: node.headRefName,
      createdAt: node.createdAt,
      mergedAt: node.mergedAt,
      labels: node.labels.nodes.map(({ name }) => name),
      reviews: node.reviews.totalCount,
      files: readFiles(repository, node),
      checks: (node.commits.nodes[0]?.commit.statusCheckRollup?.contexts.nodes ?? []).map(toCheck),
    }))
  const issues = readPages(ISSUES, 'issues', repository, since).filter(
    ({ closedAt, stateReason }) => inPeriod(closedAt) && !['NOT_PLANNED', 'DUPLICATE'].includes(stateReason),
  )
  const runs = gh('api', '--paginate', '--slurp', `repos/${repository}/actions/workflows/ci.yml/runs?event=pull_request&per_page=100`)
    .flatMap((page) => page.workflow_runs)
    .map((run) => ({
      branch: run.head_branch,
      conclusion: run.conclusion,
      createdAt: run.created_at,
      attempt: run.run_attempt,
    }))
  return { pullRequests, issues, runs }
}

function main() {
  const root = process.cwd()
  const { since: from, save, json } = readArguments(process.argv.slice(2))
  const repository = gh('repo', 'view', '--json', 'nameWithOwner').nameWithOwner
  const { version } = readVersion(root)
  const previous = previousResult(root, repository, version)
  const since = from ?? previous?.until ?? null
  const until = new Date().toISOString()
  const template = readTemplateVersion(root)
  const current = { version, template, repository, since, until, results: measure(readGitHub(repository, since)) }

  process.stdout.write(json ? `${JSON.stringify(current, null, 2)}\n` : report(current, previous))
  if (save) {
    const file = `${RESULTS_FOLDER}/${version}.json`
    mkdirSync(path.join(root, RESULTS_FOLDER), { recursive: true })
    writeFileSync(path.join(root, file), `${JSON.stringify(current, null, 2)}\n`)
    process.stderr.write(`Saved in ${file}.\n`)
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main()
  } catch (error) {
    process.stderr.write(`${error.message}\n`)
    process.exit(1)
  }
}
