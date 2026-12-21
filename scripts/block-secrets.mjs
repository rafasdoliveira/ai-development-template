import { execFileSync } from 'node:child_process'
import { readFileSync, realpathSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// Runs in the pre-commit hook. A false positive is fixed here, with a test, never with --no-verify.
const FORBIDDEN_FILES = [
  {
    reason: '.env file',
    test: (name) => /^\.env([._].+)?$/.test(name) && name !== '.env.example',
  },
  { reason: 'private key', test: (name) => /\.(pem|key|p12|pfx)$/.test(name) },
  { reason: 'SSH key', test: (name) => /^id_(rsa|ed25519|ecdsa|dsa)$/.test(name) },
  { reason: 'local database', test: (name) => /\.(db|sqlite3?)$/.test(name) },
]

const SECRETS = [
  { reason: 'private key', regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { reason: 'AWS access key', regex: /\bAKIA[0-9A-Z]{16}\b/ },
  {
    reason: 'GitHub token',
    regex: /\b(gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,})\b/,
  },
  { reason: 'Google API key', regex: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { reason: 'Slack token', regex: /\bxox[abprs]-[0-9A-Za-z-]{10,}\b/ },
  { reason: 'SonarQube token', regex: /\bsq[apu]_[0-9a-f]{40}\b/ },
  { reason: 'OpenAI key', regex: /\bsk-(proj-)?[A-Za-z0-9_-]{32,}\b/ },
  { reason: 'Anthropic key', regex: /\bsk-ant-[A-Za-z0-9_-]{32,}\b/ },
  { reason: 'Stripe key', regex: /\b[rs]k_live_[0-9A-Za-z]{20,}\b/ },
  { reason: 'JWT', regex: /\beyJ[0-9A-Za-z_-]{10,}\.eyJ[0-9A-Za-z_-]{10,}\.[0-9A-Za-z_-]{10,}/ },
]

export function forbiddenFiles(files) {
  return files.flatMap((file) => {
    const rule = FORBIDDEN_FILES.find(({ test }) => test(path.basename(file)))
    return rule ? [{ file, reason: rule.reason }] : []
  })
}

// Only added lines count: removing an old secret must not block the commit
export function secretsInDiff(diff) {
  const findings = []
  let file = ''
  let line = 0

  for (const chunk of diff.split('\n')) {
    if (chunk.startsWith('+++ ')) {
      file = chunk.replace(/^\+\+\+ (b\/)?/, '')
      continue
    }
    const start = /^@@ -\d+(?:,\d+)? \+(\d+)/.exec(chunk)
    if (start) {
      line = Number(start[1])
      continue
    }
    if (!chunk.startsWith('+')) continue

    const secret = SECRETS.find(({ regex }) => regex.test(chunk))
    if (secret) findings.push({ file, line, reason: secret.reason })
    line += 1
  }

  return findings
}

export function secretInText(text) {
  return SECRETS.find(({ regex }) => regex.test(text))?.reason
}

export function refuseSecrets(text) {
  const reason = secretInText(text)
  if (reason) throw new Error(`Possible secret in the text (${reason}): remove it before publishing`)
}

export const isMarkdown = (file) => /\.md$/i.test(file)

// For the scripts that publish a file on GitHub: only .md, also behind a link, so .env, keys and
// logs, which the agents may not read, do not get out through them
export function readPublishable(file) {
  if (!isMarkdown(file) || !isMarkdown(realpathSync(file))) {
    throw new Error(`${file}: only .md files can be published`)
  }
  const text = readFileSync(file, 'utf8')
  refuseSecrets(text)
  return text
}

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
}

function checkStagedChanges() {
  const files = git('diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z')
    .split('\0')
    .filter(Boolean)
  const diff = git(
    'diff',
    '--cached',
    '--unified=0',
    '--no-color',
    '--diff-filter=ACMR',
    '--no-ext-diff',
  )
  return [...forbiddenFiles(files), ...secretsInDiff(diff)]
}

function main() {
  if (!process.argv.includes('--git')) {
    process.stderr.write('Usage: node scripts/block-secrets.mjs --git\n')
    process.exit(2)
  }

  const findings = checkStagedChanges()
  if (findings.length === 0) return

  process.stderr.write('Possible secret in the commit. Commit blocked:\n')
  for (const { file, line, reason } of findings) {
    process.stderr.write(`  ${file}${line ? `:${line}` : ''}  ${reason}\n`)
  }
  process.stderr.write(
    'Unstage it (git restore --staged <file>) and move the value to an environment variable.\n',
  )
  process.exit(1)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main()
