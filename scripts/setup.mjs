import { execFileSync } from 'node:child_process'
import {
  chmodSync,
  existsSync,
  lstatSync,
  readdirSync,
  readFileSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { createInterface } from 'node:readline/promises'
import { fileURLToPath } from 'node:url'

import { applyMode, describeModes, isMode, MODES, readMode } from './autonomy.mjs'

// Runs once per clone (node scripts/setup.mjs). Idempotent: running it again breaks nothing.
// Enables the hooks in .githooks/ and creates the link .claude/skills -> ../.agents/skills.
// While the project has not chosen how autonomous the AI agents are (.agents/autonomy.json),
// it asks; --autonomy <mode> chooses without asking, or changes the choice (ADR-011).
export const HOOKS_FOLDER = '.githooks'
export const LINK = '.claude/skills'
export const TARGET = '../.agents/skills'

export const NO_PERMISSION_WARNING =
  `Could not create the ${LINK} link: on Windows, turn on Developer Mode ` +
  '(Settings → System → For developers) and run node scripts/setup.mjs again.'

function defaultGit(root, ...args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()
}

export function enableHooks(root, { git = defaultGit } = {}) {
  if (!existsSync(path.join(root, HOOKS_FOLDER))) return { status: 'missing-folders' }
  let current = ''
  try {
    current = git(root, 'config', '--get', 'core.hooksPath')
  } catch {
    // No core.hooksPath set: git uses .git/hooks
  }
  if (current === HOOKS_FOLDER) return { status: 'ok' }
  if (current !== '') {
    return {
      status: 'other',
      message:
        `core.hooksPath already points to "${current}" (e.g. Husky). The hooks in ${HOOKS_FOLDER}/ ` +
        'were not enabled: call them from there (see docs/agents/tools.md).',
    }
  }
  git(root, 'config', 'core.hooksPath', HOOKS_FOLDER)
  for (const hook of readdirSync(path.join(root, HOOKS_FOLDER))) {
    try {
      chmodSync(path.join(root, HOOKS_FOLDER, hook), 0o755)
    } catch {
      // On Windows git does not depend on the executable bit
    }
  }
  return { status: 'fixed', message: `Hooks enabled: core.hooksPath = ${HOOKS_FOLDER}.` }
}

// Symbolic link only: a Windows junction would work without Developer Mode, but git sees it as
// a folder, and a git add -A would commit the skills inside .claude/skills
function defaultCreateLink(link) {
  symlinkSync(TARGET, link, 'dir')
}

// On Windows, git without core.symlinks checks the link out as a text file holding the path,
// and Claude Code silently has no skills
export function linkSkills(root, { git = defaultGit, createLink = defaultCreateLink } = {}) {
  const link = path.join(root, LINK)
  if (!existsSync(path.join(root, '.agents', 'skills')) || !existsSync(path.dirname(link))) {
    return { status: 'missing-folders' }
  }

  let info
  try {
    info = lstatSync(link)
  } catch {
    info = null
  }
  if (info?.isSymbolicLink()) return { status: 'ok' }
  if (info && !(info.isFile() && readFileSync(link, 'utf8').trim() === TARGET)) {
    return { status: 'unknown', message: `${LINK} is not the expected link; left unchanged.` }
  }

  if (info) unlinkSync(link)
  try {
    createLink(link)
  } catch {
    // Put back the file as git checked it out, so git status stays clean
    if (info) writeFileSync(link, TARGET)
    return { status: 'no-permission', message: NO_PERMISSION_WARNING }
  }
  try {
    // So the next git checkout already brings the link
    git(root, 'config', 'core.symlinks', 'true')
  } catch {
    // Outside a git repository: the link was already created
  }
  return { status: 'fixed', message: `${LINK} created as a link to ${TARGET}.` }
}

const MODE_NAMES = Object.keys(MODES)

export const AUTONOMY_QUESTION =
  'How should the AI agents work in this project? (ADR-011)\n' +
  describeModes()
    .map((line, i) => `  ${i + 1}) ${line}.\n`)
    .join('') +
  `Choose 1 or 2 (Enter keeps 1, ${MODE_NAMES[0]}): `

// "1", "s", "supervised", "2", "a", "autonomous"...; an empty answer keeps the first mode
export function parseAnswer(answer) {
  const text = answer.trim().toLowerCase()
  if (text === '') return MODE_NAMES[0]
  const byNumber = MODE_NAMES[Number(text) - 1]
  if (/^\d+$/.test(text)) return byNumber ?? null
  return MODE_NAMES.find((mode) => mode === text || mode.startsWith(text)) ?? null
}

// mode: the --autonomy value, if any. ask: asks a question and returns the answer, or null when
// there is nobody to ask (no terminal, e.g. an agent or CI running the setup)
export async function chooseAutonomy(root, { mode = null, ask = null } = {}) {
  if (mode !== null) {
    if (!isMode(mode)) {
      return { status: 'unknown', message: `Unknown mode "${mode}": use ${MODE_NAMES.join(' or ')}.` }
    }
    const changed = applyMode(root, mode)
    return changed.length === 0
      ? { status: 'ok', message: `already ${mode}.` }
      : { status: 'fixed', message: `${mode} applied (${changed.join(', ')}). Commit these files.` }
  }

  const recorded = readMode(root)
  if (recorded !== null) {
    return { status: 'ok', message: `${recorded} (change it with node scripts/setup.mjs --autonomy <mode>).` }
  }
  if (ask === null) {
    return {
      status: 'pending',
      message:
        'not chosen yet; the supervised rules apply. A person chooses it with ' +
        `node scripts/setup.mjs --autonomy <${MODE_NAMES.join('|')}>.`,
    }
  }

  let chosen = null
  while (chosen === null) {
    chosen = parseAnswer(await ask(AUTONOMY_QUESTION))
  }
  return chooseAutonomy(root, { mode: chosen })
}

function terminalQuestion() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) return null
  return async (question) => {
    const terminal = createInterface({ input: process.stdin, output: process.stdout })
    try {
      return await terminal.question(question)
    } finally {
      terminal.close()
    }
  }
}

export function readAutonomyFlag(args) {
  const index = args.indexOf('--autonomy')
  if (index === -1) return { mode: null }
  const mode = args[index + 1]
  return mode === undefined || mode.startsWith('--') ? { error: 'Missing the mode after --autonomy.' } : { mode }
}

export function setup(root = process.cwd()) {
  let failed = false
  for (const [name, step] of [
    ['hooks', enableHooks],
    ['skills', linkSkills],
  ]) {
    try {
      const { status, message } = step(root)
      process.stdout.write(`${name}: ${message ?? status}\n`)
      if (status === 'no-permission' || status === 'unknown') failed = true
    } catch (error) {
      process.stderr.write(`${name}: ${error.message}\n`)
      failed = true
    }
  }
  return failed ? 1 : 0
}

async function main() {
  const root = process.cwd()
  const flag = readAutonomyFlag(process.argv.slice(2))
  if (flag.error) {
    process.stderr.write(`${flag.error}\nUsage: node scripts/setup.mjs [--autonomy <${MODE_NAMES.join('|')}>]\n`)
    return 2
  }
  let code = setup(root)
  try {
    const { status, message } = await chooseAutonomy(root, { mode: flag.mode, ask: terminalQuestion() })
    process.stdout.write(`autonomy: ${message}\n`)
    if (status === 'unknown') code = 1
  } catch (error) {
    process.stderr.write(`autonomy: ${error.message}\n`)
    code = 1
  }
  return code
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = await main()
