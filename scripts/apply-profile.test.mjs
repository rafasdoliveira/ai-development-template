import assert from 'node:assert/strict'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, it } from 'node:test'

import {
  appendBlock,
  applyProfile,
  claudeRules,
  codexRules,
  dependabotEntry,
  geminiRules,
  listProfiles,
  profileExamples,
  readArguments,
} from './apply-profile.mjs'
import { checkPermissions, readCodexRules, readSettings } from './permissions.mjs'
import { readToml } from './toml.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const TEMPLATE_FILES = [
  '.claude/settings.json',
  '.codex',
  '.gemini',
  '.geminiignore',
  '.agents/permissions.json',
  '.gitignore',
  '.githooks',
  '.github',
  'profiles',
]

// In a project, these already have the profile applied and jobs of its own: the tests start from
// minimal ones, so they pass before and after apply-profile runs in the repository
const MINIMAL_FILES = {
  '.githooks/pre-commit': '#!/bin/sh\n',
  '.github/dependabot.yml': 'version: 2\nupdates:\n',
  '.github/workflows/ci.yml': 'name: CI\njobs:\n',
}

const profile = {
  name: 'test',
  commands: { block: ['cargo publish'], ask: ['cargo  add'], allow: ['cargo test'] },
  blockedFiles: ['*.db'],
}

describe('rule generators', () => {
  it('generates the Claude Code rules in both shells, with and without arguments', () => {
    // Act
    const rules = claudeRules(profile)

    // Assert
    assert.deepEqual(rules.ask, [
      'Bash(cargo add)',
      'Bash(cargo add *)',
      'PowerShell(cargo add)',
      'PowerShell(cargo add *)',
    ])
    assert.ok(rules.deny.includes('Read(./**/*.db)'))
    assert.ok(rules.deny.includes('Edit(./*.db)'))
  })

  it('generates Codex rules that the .rules reader itself understands', () => {
    // Act
    const rules = readCodexRules(codexRules(profile))

    // Assert
    assert.deepEqual(rules, [
      { pattern: ['cargo', 'publish'], decision: 'forbidden' },
      { pattern: ['cargo', 'add'], decision: 'prompt' },
      { pattern: ['cargo', 'test'], decision: 'allow' },
    ])
  })

  it('generates Gemini CLI rules with the priority of each decision', () => {
    // Act
    const { rule } = readToml(geminiRules(profile))

    // Assert
    assert.deepEqual(
      rule.map(({ commandPrefix, decision, priority }) => [commandPrefix, decision, priority]),
      [
        ['cargo publish', 'deny', 900],
        ['cargo add', 'ask_user', 500],
        ['cargo test', 'allow', 100],
      ],
    )
  })

  it('generates an example of each command and each blocked file', () => {
    // Act
    const examples = profileExamples(profile)

    // Assert
    assert.deepEqual(examples, {
      commands: { block: ['cargo publish'], ask: ['cargo add'], allow: ['cargo test'] },
      files: { block: ['example.db', 'folder/example.db'] },
    })
  })
})

describe('appendBlock', () => {
  it('appends between markers and does not repeat', () => {
    // Arrange
    const once = appendBlock('a\n', 'node', 'b')

    // Act
    const twice = appendBlock(once, 'node', 'b')

    // Assert
    assert.match(once, /# >>> profile: node .*\nb\n# <<< profile: node\n$/)
    assert.equal(twice, null)
  })
})

describe('dependabotEntry', () => {
  it('groups the packages that only work together before the minor and patch ones', () => {
    // Act
    const entry = dependabotEntry('npm', 'apps/site', { react: ['react', '@types/react'] })

    // Assert
    assert.match(entry, /^    directory: \/apps\/site$/m)
    assert.match(
      entry,
      /    groups:\n      react:\n        patterns: \['react', '@types\/react'\]\n      minor-and-patch:\n        update-types: \[minor, patch\]$/,
    )
    assert.doesNotMatch(entry, /ignore/)
  })
})

describe('readArguments', () => {
  it('reads the profile and its options in any order', () => {
    // Act
    const read = readArguments(['--dir', './apps/site/', 'node', '--variant', 'pnpm', '--service', 'postgres'])

    // Assert
    assert.deepEqual(read, { name: 'node', dir: 'apps/site', variant: 'pnpm', services: ['postgres'] })
  })

  for (const [reason, args] of [
    ['a folder outside the repository', ['node', '--dir', '../other']],
    ['an absolute folder', ['node', '--dir', '/etc']],
    ['a folder with shell characters', ['node', '--dir', 'a;b']],
    ['an option without a value', ['node', '--dir']],
    ['an unknown option', ['node', '--folder', 'x']],
    ['two profiles', ['node', 'python']],
  ]) {
    it(`rejects ${reason}`, () => {
      // Act
      const read = () => readArguments(args)

      // Assert
      assert.throws(read)
    })
  }
})

describe('applyProfile', () => {
  let root

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'apply-profile-'))
    for (const item of TEMPLATE_FILES) {
      cpSync(path.join(ROOT, item), path.join(root, item), { recursive: true })
    }
    for (const [file, content] of Object.entries(MINIMAL_FILES)) {
      writeFileSync(path.join(root, file), content)
    }
  })

  afterEach(() => {
    rmSync(root, { recursive: true, force: true })
  })

  for (const name of listProfiles(ROOT)) {
    it(`the ${name} profile keeps the permissions equivalent and is idempotent`, () => {
      // Arrange
      applyProfile(root, name)
      const afterFirst = readFileSync(path.join(root, '.claude/settings.json'), 'utf8')

      // Act
      const { report } = applyProfile(root, name)

      // Assert
      const examples = JSON.parse(readFileSync(path.join(root, '.agents/permissions.json'), 'utf8'))
      assert.deepEqual(checkPermissions(readSettings(root), examples), [])
      assert.equal(readFileSync(path.join(root, '.claude/settings.json'), 'utf8'), afterFirst)
      assert.ok(report.every((line) => !line.endsWith('updated')))
    })
  }

  const read = (file) => readFileSync(path.join(root, file), 'utf8')

  it('puts the app folder in CI, the pre-commit and Dependabot', () => {
    // Arrange
    mkdirSync(path.join(root, 'landing-page'))

    // Act
    applyProfile(root, 'node', { dir: 'landing-page' })

    // Assert
    const ci = read('.github/workflows/ci.yml')
    assert.match(ci, /    defaults:\n      run:\n        working-directory: landing-page\n/)
    assert.match(ci, /node-version-file: landing-page\/\.nvmrc/)
    assert.match(ci, /cache-dependency-path: landing-page\/package-lock\.json/)
    assert.match(read('.githooks/pre-commit'), /\(\n  cd landing-page \|\| exit 1\n[\s\S]*\n\) \|\| exit 1\n/)
    assert.match(read('.github/dependabot.yml'), /directory: \/landing-page\n/)
  })

  it('uses the root when there is no app folder', () => {
    // Act
    applyProfile(root, 'node')

    // Assert
    const ci = read('.github/workflows/ci.yml')
    assert.doesNotMatch(ci, /working-directory/)
    assert.match(ci, /node-version-file: \.nvmrc/)
    assert.match(ci, /npm ci/)
  })

  it('detects pnpm by the lockfile', () => {
    // Arrange
    writeFileSync(path.join(root, 'pnpm-lock.yaml'), '')

    // Act
    applyProfile(root, 'node')

    // Assert
    const ci = read('.github/workflows/ci.yml')
    assert.match(ci, /pnpm install --frozen-lockfile/)
    assert.doesNotMatch(ci, /npm ci/)
  })

  it('adds the PostgreSQL service to the job', () => {
    // Act
    applyProfile(root, 'node', { services: ['postgres'] })

    // Assert
    assert.match(read('.github/workflows/ci.yml'), /    services:\n      postgres:\n        image: postgres:/)
  })

  it('leaves no placeholder in any profile', () => {
    // Act
    for (const name of listProfiles(ROOT)) applyProfile(root, name)

    // Assert
    assert.doesNotMatch(read('.github/workflows/ci.yml'), /\{\{dir\}\}/)
  })

  for (const [reason, options, message] of [
    ['folder', { dir: 'missing' }, /missing/],
    ['variant', { variant: 'bun' }, /Available: npm, pnpm/],
    ['service', { services: ['oracle'] }, /Available: postgres/],
  ]) {
    it(`rejects a ${reason} that does not exist before changing any file`, () => {
      // Arrange
      const before = read('.claude/settings.json')

      // Act
      const apply = () => applyProfile(root, 'node', options)

      // Assert
      assert.throws(apply, message)
      assert.equal(read('.claude/settings.json'), before)
    })
  }

  it('rejects a profile that does not exist, listing the available ones', () => {
    // Act
    const apply = () => applyProfile(root, 'cobol')

    // Assert
    assert.throws(apply, /Available: java, node, python/)
  })
})
