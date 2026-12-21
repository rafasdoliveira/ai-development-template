import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { isHotfixBranch, titleParts, TYPES } from './git-conventions.mjs'
import { callApi, githubEnvironment, listAll } from './github.mjs'

const LABELS_FILE = '.github/labels.json'
const AREA_PREFIX = 'area: '
const AUTOMATIC_MARKS = new Set(['breaking', 'hotfix', 'release', 'spec'])
const AUTOMATIC_TYPES = new Set(TYPES)

// FILL IN: how the PR files become area labels. Each rule takes the path and returns the area
// name (without the prefix) or null. Every area used must be in .github/labels.json as
// "area: <name>", or it is not applied. Example for a project organized by feature:
//   (file) => /^src\/features\/([^/]+)\//.exec(file)?.[1] ?? null,
//   (file) => (file.startsWith('src/shared/') ? 'shared' : null),
export const AREA_RULES = [(file) => (file.startsWith('docs/') ? 'docs' : null)]

// The workflow only removes these from a PR; manual ones (agent, blocked...) stay as they are
export function isAutomatic(name) {
  return AUTOMATIC_TYPES.has(name) || AUTOMATIC_MARKS.has(name) || name.startsWith(AREA_PREFIX)
}

export function validateLabels(labels) {
  const errors = []
  const seen = new Set()
  for (const { name, color, description } of labels) {
    if (!name || name !== name.trim()) errors.push(`Invalid name: "${name}"`)
    if (seen.has(name)) errors.push(`Repeated label: "${name}"`)
    if (!/^[0-9a-f]{6}$/.test(color ?? '')) {
      errors.push(`Invalid color in "${name}": use 6 lowercase hex digits, without #`)
    }
    if (!description || description.length > 100) {
      errors.push(`Empty description or longer than 100 characters in "${name}"`)
    }
    seen.add(name)
  }
  for (const type of TYPES) {
    if (!seen.has(type)) errors.push(`Missing the label for type "${type}" (scripts/git-conventions.mjs)`)
  }
  for (const mark of AUTOMATIC_MARKS) {
    if (!seen.has(mark)) errors.push(`Missing the automatic label "${mark}"`)
  }
  return errors
}

function fileArea(file, rules) {
  for (const rule of rules) {
    const area = rule(file)
    if (area) return `${AREA_PREFIX}${area}`
  }
  return null
}

export function prLabels({ title, source, files }, rules = AREA_RULES) {
  const labels = new Set()
  const parts = titleParts(title, source)
  // The release PR brings everything that reached develop: the areas are already on each PR
  if (parts?.release) return [parts.type, 'release']
  if (parts) {
    labels.add(parts.type)
    if (parts.breaking) labels.add('breaking')
    if (parts.spec) labels.add('spec')
  }
  if (isHotfixBranch(source)) labels.add('hotfix')
  for (const file of files) {
    const area = fileArea(file, rules)
    if (area) labels.add(area)
  }
  return [...labels]
}

// A label outside the known ones is not applied: the API would create it without color or description
export function labelDiff(current, wanted, known) {
  const knownNames = new Set(known.map(({ name }) => name))
  const valid = wanted.filter((name) => knownNames.has(name))
  return {
    add: valid.filter((name) => !current.includes(name)),
    remove: current.filter((name) => isAutomatic(name) && !valid.includes(name)),
  }
}

export function syncPlan(fromFile, fromGitHub) {
  const existing = new Map(fromGitHub.map((label) => [label.name, label]))
  const fileNames = new Set(fromFile.map(({ name }) => name))
  return {
    create: fromFile.filter(({ name }) => !existing.has(name)),
    update: fromFile.filter(({ name, color, description }) => {
      const current = existing.get(name)
      return current && (current.color !== color || (current.description ?? '') !== description)
    }),
    onlyOnGitHub: fromGitHub.filter(({ name }) => !fileNames.has(name)).map(({ name }) => name),
  }
}

async function sync(known) {
  const { token, repository } = githubEnvironment()
  const fromGitHub = await listAll(`/repos/${repository}/labels`, token)
  const { create, update, onlyOnGitHub } = syncPlan(known, fromGitHub)

  for (const { name, color, description } of create) {
    await callApi(`/repos/${repository}/labels`, token, {
      method: 'POST',
      body: JSON.stringify({ name, color, description }),
    })
    process.stdout.write(`Created: ${name}\n`)
  }
  for (const { name, color, description } of update) {
    await callApi(`/repos/${repository}/labels/${encodeURIComponent(name)}`, token, {
      method: 'PATCH',
      body: JSON.stringify({ color, description }),
    })
    process.stdout.write(`Updated: ${name}\n`)
  }
  if (create.length + update.length === 0) process.stdout.write('Labels already in sync.\n')
  if (onlyOnGitHub.length > 0) {
    process.stdout.write(
      `Only on GitHub (not deleted; add them to labels.json or delete them by hand): ${onlyOnGitHub.join(', ')}\n`,
    )
  }
}

async function applyToPr(known, number, title, source, fileList) {
  const { token, repository } = githubEnvironment()
  const files = readFileSync(fileList, 'utf8').split('\n').filter(Boolean)
  const route = `/repos/${repository}/issues/${number}/labels`
  const current = (await listAll(route, token)).map(({ name }) => name)
  const wanted = prLabels({ title, source, files })
  // Only the ones that already exist on GitHub: a new label in labels.json is born in the sync,
  // after the merge, with color and description
  const fromGitHub = new Set(
    (await listAll(`/repos/${repository}/labels`, token)).map(({ name }) => name),
  )
  const existing = known.filter(({ name }) => fromGitHub.has(name))
  const { add, remove } = labelDiff(current, wanted, existing)

  if (add.length > 0) {
    await callApi(route, token, { method: 'POST', body: JSON.stringify({ labels: add }) })
  }
  for (const name of remove) {
    await callApi(`${route}/${encodeURIComponent(name)}`, token, { method: 'DELETE' })
  }
  process.stdout.write(
    add.length + remove.length === 0
      ? 'Labels already correct.\n'
      : `Added: ${add.join(', ') || 'none'} · Removed: ${remove.join(', ') || 'none'}\n`,
  )
}

async function main() {
  const [command, ...args] = process.argv.slice(2)
  const known = JSON.parse(readFileSync(LABELS_FILE, 'utf8'))

  if (command === 'validate') {
    const errors = validateLabels(known)
    if (errors.length === 0) return process.stdout.write('labels.json is valid.\n')
    process.stderr.write(`${errors.join('\n')}\n`)
    process.exit(1)
  }
  if (command === 'sync') return sync(known)
  if (command === 'pr' && args.length === 4) return applyToPr(known, ...args)

  process.stderr.write(
    'Usage:\n' +
      '  node scripts/labels.mjs validate\n' +
      '  node scripts/labels.mjs sync\n' +
      '  node scripts/labels.mjs pr <number> "<title>" <source branch> <file with the file list>\n',
  )
  process.exit(2)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    process.stderr.write(`${error.message}\n`)
    process.exit(1)
  })
}
