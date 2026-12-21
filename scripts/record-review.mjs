import { execFileSync } from 'node:child_process'
import { readFileSync, realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { secretsInDiff } from './block-secrets.mjs'
import { checkCommitMessage } from './git-conventions.mjs'

// Records the result of the code review step on the PR, as a comment review. The agents may not
// run gh pr review: approving and requesting changes belong to people, and Codex rules, which only
// see the start of the command, cannot tell --comment from --approve after the PR number.
export const NOTICE = 'Automated review step. It does not approve the PR nor replace the review of the owner.'

// What is read here is published: only .md, so .env, keys and logs, which the agents may not read,
// do not reach the PR through this command
const isMarkdown = (file) => /\.md$/i.test(file)

export function readArguments([number, file, ...rest]) {
  if (!/^[1-9]\d*$/.test(number ?? '') || !isMarkdown(file ?? '') || rest.length > 0) {
    throw new Error('Usage: node scripts/record-review.mjs <PR number> <.md file with the result>')
  }
  return { number, file }
}

export function reviewBody(text) {
  const result = text.replaceAll('\r\n', '\n').trim()
  if (!result) throw new Error('The file is empty: with nothing found, say so and what was checked')
  const [secret] = secretsInDiff(result.replaceAll(/^/gm, '+ '))
  if (secret) throw new Error(`Possible secret in the review (${secret.reason}): remove it before publishing`)
  // The rules about AI marks are the ones of the commit message (ADR-003), under a valid title
  // and without the # of the headings, which git treats as comments
  const { ok, error } = checkCommitMessage(`docs(#1): review\n\n${result.replaceAll(/^#+/gm, '')}`)
  if (!ok) throw new Error(error)
  return `${NOTICE}\n\n${result}\n`
}

export function reviewCommand(number) {
  return ['pr', 'review', number, '--comment', '--body-file', '-']
}

function main() {
  const { number, file } = readArguments(process.argv.slice(2))
  if (!isMarkdown(realpathSync(file))) throw new Error(`${file} is a link to a file that is not .md`)
  const body = reviewBody(readFileSync(file, 'utf8'))
  execFileSync('gh', reviewCommand(number), { input: body, stdio: ['pipe', 'inherit', 'inherit'] })
  process.stdout.write(`Review recorded on PR #${number}.\n`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main()
  } catch (error) {
    process.stderr.write(`${error.message}\n`)
    process.exit(1)
  }
}
