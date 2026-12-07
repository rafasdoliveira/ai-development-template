import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, it } from 'node:test'

import {
  applyClaude,
  applyMode,
  AUTONOMY_FILE,
  effectiveMode,
  MODES,
  readMode,
  replaceBlock,
} from './autonomy.mjs'
import { checkPermissions, readExamples, readSettings } from './permissions.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const COPIED = ['.claude', '.codex', '.gemini', '.geminiignore', '.agents/permissions.json']

let root

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), 'autonomy-'))
  for (const item of COPIED) cpSync(path.join(ROOT, item), path.join(root, item), { recursive: true })
})

afterEach(() => {
  rmSync(root, { recursive: true, force: true })
})

const settingsText = () => readFileSync(path.join(root, '.claude/settings.json'), 'utf8')

describe('applyMode', () => {
  for (const mode of Object.keys(MODES)) {
    it(`makes the three tools agree on every example of the ${mode} mode`, () => {
      // Arrange
      applyMode(root, mode)

      // Act
      const mismatches = checkPermissions(readSettings(root), readExamples(root))

      // Assert
      assert.deepEqual(mismatches, [])
    })
  }

  it('goes from autonomous back to supervised without leftovers', () => {
    // Arrange
    applyMode(root, 'supervised')
    const supervised = settingsText()
    applyMode(root, 'autonomous')

    // Act
    applyMode(root, 'supervised')

    // Assert
    assert.equal(settingsText(), supervised)
  })

  it('changes nothing when the mode is applied twice', () => {
    // Arrange
    applyMode(root, 'autonomous')

    // Act
    const changed = applyMode(root, 'autonomous')

    // Assert
    assert.deepEqual(changed, [])
  })

  it('records the mode in .agents/autonomy.json', () => {
    // Act
    applyMode(root, 'autonomous')

    // Assert
    assert.equal(readMode(root), 'autonomous')
  })

  it('rejects an unknown mode', () => {
    // Act
    const apply = () => applyMode(root, 'yolo')

    // Assert
    assert.throws(apply, /supervised, autonomous/)
  })
})

describe('readMode', () => {
  it('is null while nobody chose, and the default rules apply', () => {
    // Arrange
    writeFileSync(path.join(root, AUTONOMY_FILE), '{ "mode": null }\n')

    // Act
    const mode = readMode(root)

    // Assert
    assert.deepEqual([mode, effectiveMode(root)], [null, 'supervised'])
  })
})

describe('applyClaude', () => {
  it('keeps the entries no mode manages', () => {
    // Arrange
    const settings = { permissions: { deny: ['Bash(rm -rf *)', 'Bash(git push)'], ask: [], allow: [] } }

    // Act
    const { permissions } = applyClaude(settings, 'autonomous')

    // Assert
    assert.ok(permissions.deny.includes('Bash(rm -rf *)'))
    assert.ok(!permissions.deny.includes('Bash(git push)'))
    assert.ok(permissions.allow.includes('PowerShell(git push *)'))
  })
})

describe('replaceBlock', () => {
  it('appends the block when the file has none', () => {
    // Act
    const text = replaceBlock('# rules\n', 'supervised', 'rule()')

    // Assert
    assert.match(text, /^# rules\n\n# >>> autonomy: supervised\n[\s\S]*rule\(\)\n# <<< autonomy\n$/)
  })

  it('replaces the block in place, keeping what comes after it', () => {
    // Arrange
    const before = replaceBlock('# rules\n', 'supervised', 'old()') + '\n# profile\n'

    // Act
    const text = replaceBlock(before, 'autonomous', 'new()')

    // Assert
    assert.ok(text.includes('new()') && !text.includes('old()') && text.endsWith('# profile\n'))
  })

  it('rejects an opening marker without the closing one', () => {
    // Act
    const replace = () => replaceBlock('# >>> autonomy: supervised\nrule()\n', 'autonomous', 'x')

    // Assert
    assert.throws(replace, /without/)
  })
})
