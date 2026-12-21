import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { checkPermissions, readSettings } from './permissions.mjs'

// Applies a profile from profiles/<name>/ (ADR-007): from a profile.json, it generates the rules
// in each AI tool's format and appends the .gitignore, hook, Dependabot and CI snippets.
// Idempotent: each snippet sits between markers, and a profile already applied is not repeated.
export const PROFILES_FOLDER = 'profiles'
const SERVICES_FOLDER = '_services'
const CLAUDE_DECISIONS = { block: 'deny', ask: 'ask', allow: 'allow' }
const CODEX_DECISIONS = { block: 'forbidden', ask: 'prompt', allow: 'allow' }
const GEMINI_DECISIONS = {
  block: ['deny', 900],
  ask: ['ask_user', 500],
  allow: ['allow', 100],
}
const JUSTIFICATIONS = {
  block: 'Blocked by the profile: ask the user to run it manually.',
  ask: 'Installs, removes or changes dependencies: confirm with the user.',
  allow: 'Project check.',
}
const CODEX_FILES_TABLE = /^\[permissions\.[^\]]+\.filesystem\.":workspace_roots"\]\s*$/

const opening = (name) => `>>> profile: ${name}`
const closing = (name) => `<<< profile: ${name}`

// The app folder goes into YAML and sh: only a simple relative path is accepted
export function normalizeDir(dir) {
  const normalized = path.posix.normalize(dir.replaceAll('\\', '/')).replace(/\/$/, '')
  if (normalized === '.') return ''
  if (!/^[\w@][\w.@/-]*$/.test(normalized)) {
    throw new Error(`Invalid folder "${dir}": use a path inside the repository, e.g. apps/site`)
  }
  return normalized
}

export function readArguments(args) {
  const options = { name: undefined, dir: '', variant: undefined, services: [] }
  const rest = [...args]
  while (rest.length > 0) {
    const arg = rest.shift()
    if (!arg.startsWith('--')) {
      if (options.name) throw new Error(`One profile at a time: "${options.name}" or "${arg}"`)
      options.name = arg
      continue
    }
    if (!['--dir', '--variant', '--service'].includes(arg)) throw new Error(`Unknown option ${arg}`)
    const value = rest.shift()
    if (!value || value.startsWith('--')) throw new Error(`${arg} needs a value`)
    if (arg === '--dir') options.dir = normalizeDir(value)
    if (arg === '--variant') options.variant = value
    if (arg === '--service') options.services.push(value)
  }
  return options
}

// The variant asked for or, without one, the one whose lockfile is in the app folder or at the
// root; with no lockfile, the first of the profile. null in a profile without variants
export function chooseVariant(root, profile, { dir = '', variant } = {}) {
  const variants = Object.entries(profile.variants ?? {})
  if (variant !== undefined && !variants.some(([name]) => name === variant)) {
    const available = variants.map(([name]) => name).join(', ') || 'none'
    throw new Error(`Variant "${variant}" does not exist in ${profile.name}. Available: ${available}`)
  }
  if (variant !== undefined) return variant
  for (const folder of [dir, '']) {
    const found = variants.find(([, lockfiles]) =>
      lockfiles.some((lockfile) => existsSync(path.join(root, folder, lockfile))),
    )
    if (found) return found[0]
  }
  return variants[0]?.[0] ?? null
}

function readService(root, name) {
  const folder = path.join(root, PROFILES_FOLDER, SERVICES_FOLDER)
  const available = existsSync(folder)
    ? readdirSync(folder).filter((file) => file.endsWith('.yml')).map((file) => file.slice(0, -4))
    : []
  if (!available.includes(name)) {
    throw new Error(`Service "${name}" does not exist. Available: ${available.sort().join(', ')}`)
  }
  return readFileSync(path.join(folder, `${name}.yml`), 'utf8').trimEnd()
}

// {{dir}} becomes the app folder with a final slash, or nothing at the root; the folder of the
// commands and the services go right after runs-on
export function ciJob(ci, { dir = '', services = [] } = {}) {
  const extra = [
    ...(dir ? ['    defaults:', '      run:', `        working-directory: ${dir}`] : []),
    ...(services.length > 0 ? ['    services:', ...services] : []),
  ]
  return ci
    .replaceAll('{{dir}}', dir ? `${dir}/` : '')
    .replace(/^    runs-on: .*$/m, (line) => [line, ...extra].join('\n'))
}

function preCommitLines(profile, dir) {
  if (!dir) return profile.preCommit
  return ['(', `  cd ${dir} || exit 1`, ...profile.preCommit.map((line) => `  ${line}`), ') || exit 1']
}

export function readProfile(root, name, options = {}) {
  const folder = path.join(root, PROFILES_FOLDER, name)
  const file = path.join(folder, 'profile.json')
  if (!existsSync(file)) {
    throw new Error(`Profile "${name}" does not exist. Available: ${listProfiles(root).join(', ')}`)
  }
  const profile = JSON.parse(readFileSync(file, 'utf8'))
  const variant = chooseVariant(root, { ...profile, name }, options)
  const variantCi = path.join(folder, `ci.${variant}.yml`)
  const ci = existsSync(variantCi) ? variantCi : path.join(folder, 'ci.yml')
  return { ...profile, name, variant, ci: existsSync(ci) ? readFileSync(ci, 'utf8') : '' }
}

export function listProfiles(root) {
  const folder = path.join(root, PROFILES_FOLDER)
  if (!existsSync(folder)) return []
  return readdirSync(folder)
    .filter((name) => !name.startsWith('_') && existsSync(path.join(folder, name, 'profile.json')))
    .sort()
}

function* profileCommands(profile) {
  for (const [decision, prefixes] of Object.entries(profile.commands ?? {})) {
    if (!CLAUDE_DECISIONS[decision]) throw new Error(`Unknown decision in the profile: ${decision}`)
    for (const prefix of prefixes) yield { decision, prefix: prefix.trim().replaceAll(/\s+/g, ' ') }
  }
}

// One concrete example for each glob: *.db becomes example.db and folder/example.db
function globExamples(glob) {
  const concrete = glob.replaceAll('**/', '').replaceAll('*', 'example').replace(/\/$/, '/example')
  return glob.includes('/') ? [concrete] : [concrete, `folder/${concrete}`]
}

// ------------------------------------------------------------- generators (pure, tested)

export function claudeRules(profile) {
  const rules = { deny: [], ask: [], allow: [] }
  for (const { decision, prefix } of profileCommands(profile)) {
    for (const shell of ['Bash', 'PowerShell']) {
      rules[CLAUDE_DECISIONS[decision]].push(`${shell}(${prefix})`, `${shell}(${prefix} *)`)
    }
  }
  for (const glob of profile.blockedFiles ?? []) {
    for (const tool of ['Read', 'Edit']) {
      rules.deny.push(`${tool}(./${glob})`, `${tool}(./**/${glob})`)
    }
  }
  return rules
}

export function codexRules(profile) {
  return [...profileCommands(profile)]
    .map(({ decision, prefix }) =>
      [
        'prefix_rule(',
        `    pattern = ${JSON.stringify(prefix.split(' '))},`,
        `    decision = "${CODEX_DECISIONS[decision]}",`,
        `    justification = "${JUSTIFICATIONS[decision]}",`,
        `    match = [${JSON.stringify(prefix)}],`,
        ')',
      ].join('\n'),
    )
    .join('\n\n')
}

export function geminiRules(profile) {
  return [...profileCommands(profile)]
    .map(({ decision, prefix }) => {
      const [geminiDecision, priority] = GEMINI_DECISIONS[decision]
      return [
        '[[rule]]',
        'toolName = "run_shell_command"',
        `commandPrefix = ${JSON.stringify(prefix)}`,
        `decision = "${geminiDecision}"`,
        `priority = ${priority}`,
      ].join('\n')
    })
    .join('\n\n')
}

export function profileExamples(profile) {
  const examples = { commands: {}, files: {} }
  for (const { decision, prefix } of profileCommands(profile)) {
    ;(examples.commands[decision] ??= []).push(prefix)
  }
  for (const glob of profile.blockedFiles ?? []) {
    ;(examples.files.block ??= []).push(...globExamples(glob))
  }
  return examples
}

// Minor and patch come in one PR, and each major version in its own. The packages in groups only
// work together, so they share a PR in any version; they come first because the first group that
// matches a package keeps it
export function dependabotEntry(ecosystem, dir = '', groups = {}) {
  return [
    `  - package-ecosystem: ${ecosystem}`,
    `    directory: /${dir}`,
    '    target-branch: develop',
    '    schedule:',
    '      interval: weekly',
    '      day: monday',
    '    commit-message:',
    '      prefix: chore',
    '      include: scope',
    '    labels:',
    '      - chore',
    '      - dependencies',
    '    groups:',
    ...Object.entries(groups).flatMap(([name, patterns]) => [
      `      ${name}:`,
      `        patterns: [${patterns.map((pattern) => `'${pattern}'`).join(', ')}]`,
    ]),
    '      minor-and-patch:',
    '        update-types: [minor, patch]',
  ].join('\n')
}

// ------------------------------------------------------------- applying to the files

// Appends the block between markers, only once; returns null if the profile was already there
export function appendBlock(text, name, content, comment = '#') {
  if (text.includes(`${comment} ${opening(name)}`)) return null
  const separator = text.endsWith('\n') ? '' : '\n'
  return (
    `${text}${separator}\n${comment} ${opening(name)} (scripts/apply-profile.mjs)\n` +
    `${content.trimEnd()}\n${comment} ${closing(name)}\n`
  )
}

export function mergeLists(target, source) {
  for (const [key, values] of Object.entries(source)) {
    target[key] = [...new Set([...(target[key] ?? []), ...values])]
  }
  return target
}

function editText(root, relative, edit) {
  const file = path.join(root, relative)
  if (!existsSync(file)) return `${relative}: does not exist, skipped`
  const updated = edit(readFileSync(file, 'utf8'))
  if (updated === null) return `${relative}: already had the profile`
  writeFileSync(file, updated)
  return `${relative}: updated`
}

function editJson(root, relative, edit) {
  return editText(root, relative, (text) => {
    const before = JSON.stringify(JSON.parse(text))
    const data = edit(JSON.parse(text))
    return JSON.stringify(data) === before ? null : `${JSON.stringify(data, null, 2)}\n`
  })
}

function appendCodexFiles(text, profile) {
  const globs = profile.blockedFiles ?? []
  if (globs.length === 0) return null
  const headers = text.split('\n').filter((line) => /^\[/.test(line.trim()))
  if (!CODEX_FILES_TABLE.test(headers.at(-1)?.trim() ?? '')) {
    throw new Error('.codex/config.toml: the filesystem.":workspace_roots" table must be the last one')
  }
  const lines = globs.flatMap((glob) => [`"${glob}" = "deny"`, `"**/${glob}" = "deny"`])
  return appendBlock(text, profile.name, lines.join('\n'))
}

export function applyProfile(root, name, { dir = '', variant, services = [] } = {}) {
  // Everything that can be refused comes before the first file changes
  if (dir && !existsSync(path.join(root, dir))) throw new Error(`The folder ${dir} does not exist`)
  const profile = readProfile(root, name, { dir, variant })
  const job = ciJob(profile.ci, { dir, services: services.map((service) => readService(root, service)) })
  const report = [
    editJson(root, '.claude/settings.json', (settings) => {
      mergeLists((settings.permissions ??= {}), claudeRules(profile))
      return settings
    }),
    editText(root, '.codex/rules/default.rules', (text) =>
      profile.commands ? appendBlock(text, name, codexRules(profile)) : null,
    ),
    editText(root, '.codex/config.toml', (text) => appendCodexFiles(text, profile)),
    editText(root, '.gemini/policies/project.toml', (text) =>
      profile.commands ? appendBlock(text, name, geminiRules(profile)) : null,
    ),
    editText(root, '.geminiignore', (text) =>
      profile.blockedFiles?.length
        ? appendBlock(text, name, profile.blockedFiles.join('\n'))
        : null,
    ),
    editJson(root, '.agents/permissions.json', (examples) => {
      const fromProfile = profileExamples(profile)
      mergeLists((examples.commands ??= {}), fromProfile.commands)
      mergeLists((examples.files ??= {}), fromProfile.files)
      return examples
    }),
    editText(root, '.gitignore', (text) =>
      profile.gitignore?.length ? appendBlock(text, name, profile.gitignore.join('\n')) : null,
    ),
    editText(root, '.githooks/pre-commit', (text) =>
      profile.preCommit?.length ? appendBlock(text, name, preCommitLines(profile, dir).join('\n')) : null,
    ),
    editText(root, '.github/dependabot.yml', (text) =>
      profile.dependabot?.length
        ? appendBlock(text, name, profile.dependabot.map((ecosystem) => dependabotEntry(ecosystem, dir, profile.dependabotGroups?.[ecosystem])).join('\n'))
        : null,
    ),
    // The job goes at the end of ci.yml, where the job list is
    editText(root, '.github/workflows/ci.yml', (text) =>
      job ? appendBlock(text, name, job) : null,
    ),
  ]
  return { profile, report }
}

function main() {
  const root = process.cwd()
  const args = process.argv.slice(2)
  const listing = args[0] === '--list'
  const { name, ...options } = listing ? {} : readArguments(args)
  if (!name) {
    const profiles = listProfiles(root)
    process.stdout.write(
      'Usage: node scripts/apply-profile.mjs <profile> [--dir <app folder>] [--variant <name>] ' +
        '[--service <name>]\n\nProfiles:\n' +
        profiles.map((p) => `  ${p}: ${readProfile(root, p).description ?? ''}`).join('\n') +
        '\n',
    )
    process.exit(listing ? 0 : 2)
  }

  const { profile, report } = applyProfile(root, name, options)
  const variant = profile.variant ? ` (${profile.variant})` : ''
  process.stdout.write(`Profile ${profile.name}${variant}:\n${report.map((line) => `  ${line}`).join('\n')}\n`)

  const examples = JSON.parse(readFileSync(path.join(root, '.agents/permissions.json'), 'utf8'))
  const mismatches = checkPermissions(readSettings(root), examples)
  if (mismatches.length > 0) {
    process.stderr.write(
      `\n${mismatches.length} examples with a different decision across the tools: ` +
        'run node scripts/permissions.mjs to see them.\n',
    )
    process.exit(1)
  }
  process.stdout.write(
    '\nPermissions checked. Still to do: the "Commands" table and step 4 of AGENTS.md ' +
      `(suggestions in profiles/${profile.name}/README.md), and review the CI job that was appended.\n`,
  )
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main()
  } catch (error) {
    process.stderr.write(`${error.message}\n`)
    process.exit(1)
  }
}
