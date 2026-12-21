import { execFileSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { compareVersions, readTemplateVersion, TEMPLATE_REPOSITORY, TEMPLATE_VERSION_FILE, tagVersions } from './version.mjs'

// Updates a project from a release of the template (ADR-014). It compares three sides: the template
// at the version the project came from, the template at the target version and the project. How to
// use it is in docs/agents/template-updates.md.
const DEFAULT_SOURCE = `https://github.com/${TEMPLATE_REPOSITORY}.git`
const PROTECTED_BRANCHES = new Set(['develop', 'main'])

// The class of each template file; the first rule that matches wins:
// - common: the same in every project, so the script updates it;
// - filled: the project fills it in or adapts it, so the script only shows what changed;
// - project: belongs to the project, ignored.
export const CLASSES = [
  ['project', /^(README\.md|VERSION|\.template-version|\.env\.example)$/],
  // A link, created by scripts/setup.mjs
  ['project', /^\.claude\/skills$/],
  ['project', /^(\.agents\/autonomy\.json|\.github\/board\.json|docs\/metrics\/[^/]+\.json)$/],
  ['project', /^docs\/specs\/SPEC-|^docs\/postmortems\/(?!README\.md$)|^docs\/adr\/ADR-(?!0[01]\d-)/],
  ['common', /^docs\/agents\/(tools|template-updates)\.md$/],
  ['common', /^docs\/(templates|metrics)\/|^docs\/adr\/ADR-0[01]\d-/],
  ['filled', /^(AGENTS\.md|\.gitignore|\.geminiignore)$/],
  ['filled', /^(\.agents\/permissions\.json|\.claude\/settings\.json|\.codex\/.+|\.gemini\/.+)$/],
  ['filled', /^\.githooks\/pre-commit$/],
  ['filled', /^\.github\/(dependabot\.yml|labels\.json|workflows\/ci\.yml)$/],
  ['filled', /^scripts\/labels\.mjs$/],
  ['filled', /^docs\/(README\.md|agents\/.+|architecture\/.+|(adr|specs|postmortems)\/README\.md)$/],
  ['common', /^(CLAUDE\.md|GEMINI\.md|\.editorconfig|\.gitattributes)$/],
  ['common', /^(scripts|profiles|\.agents\/skills|\.claude\/agents|\.githooks)\//],
  ['common', /^\.github\/(ISSUE_TEMPLATE\/|workflows\/|pull_request_template\.md$|release\.yml$)/],
]

export function classOf(file) {
  return CLASSES.find(([, pattern]) => pattern.test(file))?.[0] ?? null
}

// ------------------------------------------------------------- comparison (pure, tested)

const normalize = (text) => text?.replaceAll('\r\n', '\n')

// base, target: Map of path to { text, executable }, the template at each version. project: path to
// text, or undefined. Returns only what needs something: { file, action }
export function plan(base, target, project) {
  const steps = []
  for (const file of [...new Set([...base.keys(), ...target.keys()])].sort()) {
    const before = normalize(base.get(file)?.text)
    const after = normalize(target.get(file)?.text)
    if (before === after) continue
    const kind = classOf(file)
    if (kind === 'project') continue
    const current = normalize(project(file))
    if (current === after) continue

    if (kind === null) steps.push({ file, action: 'unclassified' })
    else if (kind === 'filled') steps.push({ file, action: 'review' })
    else if (current !== before) steps.push({ file, action: 'conflict' })
    else if (after === undefined) steps.push({ file, action: 'remove' })
    else steps.push({ file, action: before === undefined ? 'add' : 'update' })
  }
  return steps
}

export function isPending(steps) {
  return steps.some(({ action }) => action === 'conflict' || action === 'unclassified')
}

const TITLES = {
  add: 'New in the template',
  update: 'Updated in the template, unchanged in the project',
  remove: 'Removed from the template, unchanged in the project',
  conflict: 'Conflicts: changed on both sides, handle by hand',
  unclassified: 'Without a class: update scripts/sync-template.mjs first and run again',
  review: 'Filled in by the project: check whether the change applies',
}

export function summary(steps) {
  return Object.entries(TITLES)
    .map(([action, title]) => [title, steps.filter((step) => step.action === action)])
    .filter(([, list]) => list.length > 0)
    .map(([title, list]) => `${title}:\n${list.map(({ file }) => `  ${file}\n`).join('')}`)
    .join('\n')
}

export function readArguments(args) {
  const options = { from: null, to: null, source: DEFAULT_SOURCE, write: false, resolved: false }
  const rest = [...args]
  while (rest.length > 0) {
    const arg = rest.shift()
    if (arg === '--write') options.write = true
    else if (arg === '--resolved') options.resolved = true
    else if (['--from', '--to', '--source'].includes(arg)) {
      const value = rest.shift()
      if (!value || value.startsWith('-')) throw new Error(`${arg} needs a value`)
      options[arg.slice(2)] = value
    } else throw new Error(`Unknown option ${arg}`)
  }
  if (options.from && !/^(\d+\.\d+\.\d+|[0-9a-f]{7,40})$/.test(options.from)) {
    throw new Error('--from needs a version (0.2.0) or a commit of the template')
  }
  if (options.to && !/^\d+\.\d+\.\d+$/.test(options.to)) throw new Error('--to needs a version, as X.Y.Z')
  if (options.resolved && !options.write) throw new Error('--resolved only makes sense with --write')
  return options
}

// ------------------------------------------------------------- git and files

function git(folder, ...args) {
  return execFileSync('git', ['-C', folder, ...args], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

function commitOf(clone, reference) {
  const isVersion = reference.includes('.')
  try {
    return git(clone, 'rev-parse', '--verify', '--quiet', `${isVersion ? `refs/tags/v${reference}` : reference}^{commit}`).trim()
  } catch {
    throw new Error(`The template has no ${isVersion ? 'release' : 'commit'} ${reference}`)
  }
}

function readTemplate(clone, commit) {
  git(clone, 'checkout', '--quiet', '--detach', commit)
  const files = new Map()
  for (const entry of git(clone, 'ls-files', '-s', '-z').split('\0').filter(Boolean)) {
    const [, mode, file] = /^(\d+) \S+ \d\t(.*)$/s.exec(entry)
    // Links and submodules are left out
    if (!mode.startsWith('100')) continue
    files.set(file, { text: readFileSync(path.join(clone, file), 'utf8'), executable: mode === '100755' })
  }
  return files
}

function checkCanWrite(root) {
  const branch = git(root, 'branch', '--show-current').trim()
  if (!branch || PROTECTED_BRANCHES.has(branch)) {
    throw new Error('Use the branch of the update issue: --write does not run on develop, main or a detached HEAD')
  }
  if (git(root, 'status', '--porcelain').trim()) {
    throw new Error('There are uncommitted changes: commit or stash them before --write')
  }
}

function apply(root, steps, target) {
  for (const { file, action } of steps) {
    const full = path.join(root, file)
    if (action === 'remove') unlinkSync(full)
    if (action !== 'add' && action !== 'update') continue
    const { text, executable } = target.get(file)
    mkdirSync(path.dirname(full), { recursive: true })
    writeFileSync(full, text)
    if (executable) chmodSync(full, 0o755)
  }
}

export function sync(root, options) {
  if (options.write) checkCanWrite(root)
  const origin = options.from ?? readTemplateVersion(root)
  if (!origin) {
    throw new Error(`No ${TEMPLATE_VERSION_FILE}: say where the project came from with --from <version or commit>`)
  }

  const temporary = mkdtempSync(path.join(tmpdir(), 'sync-template-'))
  try {
    const clone = path.join(temporary, 'template')
    execFileSync('git', ['clone', '--quiet', '--no-checkout', '--', options.source, clone], {
      stdio: ['ignore', 'ignore', 'pipe'],
    })
    const latest = tagVersions(git(clone, 'tag').split(/\r?\n/)).sort(compareVersions).at(-1)
    const to = options.to ?? latest
    if (!to) throw new Error('The template has no release yet')

    const [from, until] = [commitOf(clone, origin), commitOf(clone, to)]
    const [base, target] = [readTemplate(clone, from), readTemplate(clone, until)]
    const read = (file) => {
      const full = path.join(root, file)
      return existsSync(full) ? readFileSync(full, 'utf8') : undefined
    }
    const steps = plan(base, target, read)

    const byHand = steps.filter(({ action }) => ['conflict', 'review', 'unclassified'].includes(action))
    const diff = byHand.length > 0 ? git(clone, 'diff', from, until, '--', ...byHand.map(({ file }) => file)) : ''

    const moved = options.write && (options.resolved || !isPending(steps))
    if (options.write) {
      apply(root, steps, target)
      // With conflicts left, the origin stays recorded and the next run does not need --from
      writeFileSync(path.join(root, TEMPLATE_VERSION_FILE), `${moved ? to : origin}\n`)
    }
    return { origin, to, steps, diff, moved }
  } finally {
    rmSync(temporary, { recursive: true, force: true, maxRetries: 5 })
  }
}

function main() {
  const options = readArguments(process.argv.slice(2))
  const { origin, to, steps, diff, moved } = sync(process.cwd(), options)
  const write = (text) => process.stdout.write(text)

  write(`Template: from ${origin} to ${to}.\n\n`)
  write(steps.length > 0 ? `${summary(steps)}\n` : 'No template file needs a change.\n')
  if (diff) write(`What changed in the template in the files to handle by hand:\n\n${diff}\n`)
  if (!options.write) write('Nothing was written. Use --write to update the common files.\n')
  else if (moved) write(`${TEMPLATE_VERSION_FILE} is now ${to}. Run the project checks and commit.\n`)
  else {
    write(
      `${TEMPLATE_VERSION_FILE} stays at ${origin}: commit the update, handle the conflicts, commit them and ` +
        'run again with --write --resolved.\n',
    )
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main()
  } catch (error) {
    process.stderr.write(`${(error.stderr?.toString() || error.message).trim()}\n`)
    process.exit(1)
  }
}
