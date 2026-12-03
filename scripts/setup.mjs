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
import { fileURLToPath } from 'node:url'

// Runs once per clone (node scripts/setup.mjs). Idempotent: running it again breaks nothing.
// Enables the hooks in .githooks/ and creates the link .claude/skills -> ../.agents/skills.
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

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = setup()
