import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { secretInText } from './block-secrets.mjs'

// Commit, branch and PR rules from the "Workflow" section of AGENTS.md. Used by the hooks in
// .githooks/ and by the pr-conventions.yml workflow. A new type goes here, with a test.
export const TYPES = [
  'feat',
  'fix',
  'docs',
  'style',
  'refactor',
  'perf',
  'test',
  'build',
  'ci',
  'chore',
  'revert',
]
export const WORK_BRANCH = 'develop'
export const PRODUCTION_BRANCH = 'main'
export const MAX_TITLE_LENGTH = 100

const ACCEPTED_TYPES = new Set(TYPES)
const PERMANENT_BRANCHES = new Set([WORK_BRANCH, PRODUCTION_BRANCH])
const ISSUE_BRANCH = /^\d+-[a-z0-9]+(-[a-z0-9]+)*$/
const HOTFIX_BRANCH = /^hotfix\/[a-z0-9]+(-[a-z0-9]+)*$/
// GitHub's "Revert" button creates the branch revert-<PR>-<branch> and the title Revert "<title>"
const REVERT_BRANCH = /^revert-\d+-.+$/
const REVERT_TITLE = /^Revert ".+"$/
// An approved spec reaches develop in a docs-only PR, before its issue exists (ADR-004)
const SPEC_BRANCH = /^spec\/(?<number>\d{3,})-[a-z0-9]+(-[a-z0-9]+)*$/
const SPEC_TITLE = /^docs\(spec-(?<number>\d{3,})\): (?<description>.+)$/
const TITLE = /^(?<type>[a-z]+)\((?<issues>#\d+(, #\d+)*)\)(?<breaking>!)?: (?<description>.+)$/
// Dependabot does not know an issue number: its title uses the deps (or deps-dev) scope
const DEPENDENCY_TITLE = /^[a-z]+\(deps(-dev)?\): .+$/
// The PR from develop to main carries the version, not an issue
const RELEASE_TITLE = /^chore\(release\): v\d+\.\d+\.\d+$/
const COMMIT_HEADER = /^(?<type>[a-z]+)(\((?<scope>[^()]+)\))?(?<breaking>!)?: (?<description>\S.*)$/
// Commits written by git itself (merge, revert, rebase fixups) are not checked
const GIT_COMMIT = /^(Merge |Revert "|fixup! |squash! |amend! )/
const CO_AUTHORSHIP = /^\s*co-authored-by\s*:/im
const AGENT_MARK =
  /(generated (with|by)\b.*\b(claude|codex|gemini|copilot|cursor|chatgpt|openai|anthropic))|🤖/i

const BRANCH_EXAMPLE = '21-export-sales-as-csv'
const TITLE_EXAMPLE = 'fix(#21): search ignores accents in names'

const ok = () => ({ ok: true })
const fail = (error) => ({ ok: false, error })

export function checkBranch(name) {
  if (PERMANENT_BRANCHES.has(name) || name.startsWith('dependabot/')) return ok()
  const patterns = [ISSUE_BRANCH, SPEC_BRANCH, HOTFIX_BRANCH, REVERT_BRANCH]
  if (patterns.some((pattern) => pattern.test(name))) return ok()
  return fail(
    `Expected "<issue>-<kebab-case-description>", e.g. "${BRANCH_EXAMPLE}". ` +
      `Create the branch with gh issue develop <N> --base ${WORK_BRANCH} --name <N>-<slug>.`,
  )
}

export function checkTitle(title, source = '') {
  if (REVERT_TITLE.test(title)) return ok()
  if (DEPENDENCY_TITLE.test(title)) {
    return source.startsWith('dependabot/')
      ? ok()
      : fail('The (deps) scope is only for Dependabot PRs. Use "<type>(#<issue>): <description>".')
  }
  if (RELEASE_TITLE.test(title)) {
    return source === WORK_BRANCH
      ? ok()
      : fail(
          `The "chore(release): vX.Y.Z" title is only for the PR from ${WORK_BRANCH} to ` +
            `${PRODUCTION_BRANCH}. Use "<type>(#<issue>): <description>".`,
        )
  }
  if (title.length > MAX_TITLE_LENGTH) {
    return fail(`The title has ${title.length} characters; the maximum is ${MAX_TITLE_LENGTH}.`)
  }
  const parts = TITLE.exec(title)?.groups ?? SPEC_TITLE.exec(title)?.groups
  if (!parts) return fail(`Expected "<type>(#<issue>): <description>", e.g. "${TITLE_EXAMPLE}".`)
  if (parts.type !== undefined && !ACCEPTED_TYPES.has(parts.type)) {
    return fail(`Invalid type "${parts.type}". Use one of: ${TYPES.join(', ')}.`)
  }
  if (parts.description.endsWith('.')) return fail('The description does not end with a period.')
  return ok()
}

// What the PR labels need from the title; null for a title outside the pattern
export function titleParts(title, source = '') {
  if (!checkTitle(title, source).ok || REVERT_TITLE.test(title)) return null
  if (RELEASE_TITLE.test(title)) return { type: 'chore', breaking: false, spec: false, release: true }
  const fromPr = TITLE.exec(title)?.groups
  if (fromPr) {
    return { type: fromPr.type, breaking: fromPr.breaking === '!', spec: false, release: false }
  }
  const fromDependency = /^(?<type>[a-z]+)\(/.exec(title)?.groups
  if (DEPENDENCY_TITLE.test(title) && ACCEPTED_TYPES.has(fromDependency?.type)) {
    return { type: fromDependency.type, breaking: false, spec: false, release: false }
  }
  return { type: 'docs', breaking: false, spec: true, release: false }
}

export function isHotfixBranch(source) {
  return HOTFIX_BRANCH.test(source)
}

export function checkTarget(base, source) {
  if (base === WORK_BRANCH) return ok()
  if (base === PRODUCTION_BRANCH) {
    if (source === WORK_BRANCH || HOTFIX_BRANCH.test(source)) return ok()
    return fail(
      `PRs to ${PRODUCTION_BRANCH} only come from ${WORK_BRANCH} or hotfix/*. ` +
        `Open the PR from "${source}" to ${WORK_BRANCH}.`,
    )
  }
  return fail(
    `The PR targets "${base}", but PRs go back to ${WORK_BRANCH}. Change the base to ` +
      `${WORK_BRANCH} (Edit button next to the PR title) before merging.`,
  )
}

// git hands pre-push one line per ref: "<local ref> <local sha> <remote ref> <remote sha>".
// main only receives code through the PR from develop or hotfix/* (ADR-011), and the
// permanent branches are not deleted by a push.
const EMPTY_SHA = /^0+$/

export function checkPush(input) {
  for (const line of input.split(/\r?\n/)) {
    const [, localSha, remoteRef] = line.trim().split(/\s+/)
    if (remoteRef === undefined) continue
    const branch = remoteRef.replace(/^refs\/heads\//, '')
    if (EMPTY_SHA.test(localSha) && PERMANENT_BRANCHES.has(branch)) {
      return fail(`The ${branch} branch is not deleted by a push.`)
    }
    if (branch === PRODUCTION_BRANCH) {
      return fail(
        `Pushing straight to ${PRODUCTION_BRANCH} is forbidden: it only receives the PR from ` +
          `${WORK_BRANCH} or hotfix/*.`,
      )
    }
  }
  return ok()
}

export function checkSpecPr(source, title, files) {
  const fromBranch = SPEC_BRANCH.exec(source)?.groups.number
  const fromTitle = SPEC_TITLE.exec(title)?.groups.number
  if (fromBranch === undefined && fromTitle === undefined) return ok()

  if (fromBranch === undefined) {
    return fail(
      `The "docs(spec-${fromTitle}): ..." title is only for the spec PR, on spec/${fromTitle}-<slug>.`,
    )
  }
  if (fromTitle === undefined) {
    return fail(`The PR from "${source}" needs the title "docs(spec-${fromBranch}): <description>".`)
  }
  if (fromBranch !== fromTitle) {
    return fail(`The branch is for spec ${fromBranch}, and the title for spec ${fromTitle}.`)
  }
  const outsideDocs = files.filter((file) => !file.startsWith('docs/'))
  if (outsideDocs.length > 0) {
    return fail(
      `A spec PR only touches docs/. Outside docs/: ${outsideDocs.join(', ')}. ` +
        'The code goes in the issue branch the workflow creates after the merge.',
    )
  }
  return ok()
}

// Without the diff that git commit --verbose appends
function withoutDiff(message) {
  const cut = message.indexOf('# ------------------------ >8 ------------------------')
  return cut === -1 ? message : message.slice(0, cut)
}

// git leaves its instruction lines, starting with #, in the message file
function messageLines(message) {
  return withoutDiff(message)
    .split(/\r?\n/)
    .filter((line) => !line.startsWith('#'))
}

// git commit -F publishes any file as the message. The # lines count too: with -F git keeps them.
// The error does not repeat the line, which may be the secret
export function checkMessageSecrets(message) {
  const text = withoutDiff(message)
  const reason = secretInText(text)
  if (reason) return fail(`Possible secret in the message (${reason}): remove it.`)
  if (/^\s*(export\s+)?[A-Z][A-Z0-9_]*=/m.test(text)) {
    return fail('A line looks like it came from a .env (NAME=value): remove it, or cite the variable inside a sentence.')
  }
  return ok()
}

export function checkCommitMessage(message) {
  const lines = messageLines(message)
  const header = lines.find((line) => line.trim() !== '') ?? ''
  const body = lines.join('\n')

  if (CO_AUTHORSHIP.test(body) || AGENT_MARK.test(body)) {
    return fail(
      'Remove the Co-Authored-By line and any AI agent mark: commits carry no co-authorship (ADR-003).',
    )
  }
  if (GIT_COMMIT.test(header)) return ok()
  if (header.length > MAX_TITLE_LENGTH) {
    return fail(`The first line has ${header.length} characters; the maximum is ${MAX_TITLE_LENGTH}.`)
  }
  const parts = COMMIT_HEADER.exec(header)?.groups
  if (!parts) return fail(`Expected "<type>(#<issue>): <description>", e.g. "${TITLE_EXAMPLE}".`)
  if (!ACCEPTED_TYPES.has(parts.type)) {
    return fail(`Invalid type "${parts.type}". Use one of: ${TYPES.join(', ')}.`)
  }
  if (parts.description.endsWith('.')) return fail('The description does not end with a period.')
  return ok()
}

function currentBranch() {
  return execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8' }).trim()
}

function report(what, value, result) {
  if (result.ok) return
  process.stderr.write(
    `${what} does not follow the convention: "${value}"\n${result.error}\nSee "Workflow" in AGENTS.md.\n`,
  )
  process.exit(1)
}

function main() {
  const [command, ...args] = process.argv.slice(2)

  if (command === 'branch') {
    const name = args[0] ?? currentBranch()
    // Detached HEAD (rebase, bisect): there is no branch to check
    if (name === 'HEAD') return
    return report('Branch name', name, checkBranch(name))
  }
  if (command === 'push' && args.length === 0) {
    const result = checkPush(readFileSync(0, 'utf8'))
    if (result.ok) return
    process.stderr.write(`Push rejected. ${result.error}\nSee ADR-011 and "Workflow" in AGENTS.md.
`)
    process.exit(1)
  }
  if (command === 'commit' && args.length === 1) {
    const message = readFileSync(args[0], 'utf8')
    // First, and without showing the message: report() prints its first line
    const secrets = checkMessageSecrets(message)
    if (!secrets.ok) return report('Commit message', '(not shown)', secrets)
    const first = messageLines(message).find((line) => line.trim() !== '') ?? ''
    return report('Commit message', first, checkCommitMessage(message))
  }
  if (command === 'title' && (args.length === 1 || args.length === 2)) {
    const [title, source] = args
    return report('PR title', title, checkTitle(title, source))
  }
  if (command === 'target' && args.length === 2) {
    const [base, source] = args
    return report('Target branch', base, checkTarget(base, source))
  }
  if (command === 'spec' && args.length === 3) {
    const [source, title, fileList] = args
    const files = readFileSync(fileList, 'utf8').split('\n').filter(Boolean)
    return report('Spec PR', source, checkSpecPr(source, title, files))
  }

  process.stderr.write(
    'Usage:\n' +
      '  node scripts/git-conventions.mjs branch [name]\n' +
      '  node scripts/git-conventions.mjs commit <message file>\n' +
      '  node scripts/git-conventions.mjs title "<PR title>" [source branch]\n' +
      '  node scripts/git-conventions.mjs target <base> <source branch>\n' +
      '  node scripts/git-conventions.mjs spec <source branch> "<PR title>" <file with the file list>\n',
  )
  process.exit(2)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main()
