import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, it } from 'node:test'

import {
  appendBlock,
  applyProfile,
  claudeRules,
  codexRules,
  geminiRules,
  listProfiles,
  profileExamples,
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

describe('applyProfile', () => {
  let root

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'apply-profile-'))
    for (const item of TEMPLATE_FILES) {
      cpSync(path.join(ROOT, item), path.join(root, item), { recursive: true })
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

  it('rejects a profile that does not exist, listing the available ones', () => {
    // Act
    const apply = () => applyProfile(root, 'cobol')

    // Assert
    assert.throws(apply, /Available: java, node, python/)
  })
})
