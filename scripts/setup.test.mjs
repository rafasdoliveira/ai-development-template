import assert from 'node:assert/strict'
import { cpSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, it } from 'node:test'

import { AUTONOMY_FILE, readMode } from './autonomy.mjs'
import {
  chooseAutonomy,
  enableHooks,
  LINK,
  linkSkills,
  parseAnswer,
  readAutonomyFlag,
  TARGET,
} from './setup.mjs'

let root

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), 'setup-'))
})

afterEach(() => {
  rmSync(root, { recursive: true, force: true })
})

function createFolders() {
  mkdirSync(path.join(root, '.agents', 'skills'), { recursive: true })
  mkdirSync(path.join(root, '.claude'), { recursive: true })
}

describe('linkSkills', () => {
  it('does nothing without the folders', () => {
    // Act
    const result = linkSkills(root)

    // Assert
    assert.equal(result.status, 'missing-folders')
  })

  it('replaces the text file git checks out on Windows with the link', () => {
    // Arrange
    createFolders()
    writeFileSync(path.join(root, LINK), TARGET)
    const created = []

    // Act
    const result = linkSkills(root, {
      git: () => '',
      createLink: (link) => {
        created.push(link)
        mkdirSync(link)
      },
    })

    // Assert
    assert.deepEqual([result.status, created], ['fixed', [path.join(root, LINK)]])
  })

  it('puts the original file back when it cannot create the link', () => {
    // Arrange
    createFolders()
    writeFileSync(path.join(root, LINK), TARGET)

    // Act
    const result = linkSkills(root, {
      git: () => '',
      createLink: () => {
        throw new Error('EPERM')
      },
    })

    // Assert
    assert.equal(result.status, 'no-permission')
    assert.equal(readFileSync(path.join(root, LINK), 'utf8'), TARGET)
  })

  it('leaves alone a .claude/skills that is not the expected link', () => {
    // Arrange
    createFolders()
    mkdirSync(path.join(root, LINK))

    // Act
    const result = linkSkills(root, { git: () => '', createLink: () => {} })

    // Assert
    assert.equal(result.status, 'unknown')
    assert.equal(lstatSync(path.join(root, LINK)).isDirectory(), true)
  })
})

describe('enableHooks', () => {
  it('sets core.hooksPath when there is none', () => {
    // Arrange
    mkdirSync(path.join(root, '.githooks'))
    const calls = []
    const git = (_root, ...args) => {
      calls.push(args.join(' '))
      if (args[1] === '--get') throw new Error('no value')
      return ''
    }

    // Act
    const result = enableHooks(root, { git })

    // Assert
    assert.equal(result.status, 'fixed')
    assert.ok(calls.includes('config core.hooksPath .githooks'))
  })

  it('does not overwrite another hook manager', () => {
    // Arrange
    mkdirSync(path.join(root, '.githooks'))

    // Act
    const result = enableHooks(root, { git: () => '.husky/_' })

    // Assert
    assert.equal(result.status, 'other')
  })
})

describe('parseAnswer', () => {
  for (const [answer, expected] of [
    ['', 'supervised'],
    ['1', 'supervised'],
    [' S ', 'supervised'],
    ['2', 'autonomous'],
    ['auto', 'autonomous'],
    ['autonomous', 'autonomous'],
    ['3', null],
    ['yes', null],
  ]) {
    it(`reads ${JSON.stringify(answer)} as ${expected}`, () => {
      // Act
      const mode = parseAnswer(answer)

      // Assert
      assert.equal(mode, expected)
    })
  }
})

describe('readAutonomyFlag', () => {
  it('reads the mode after --autonomy', () => {
    // Act
    const flag = readAutonomyFlag(['--autonomy', 'autonomous'])

    // Assert
    assert.deepEqual(flag, { mode: 'autonomous' })
  })

  it('rejects --autonomy without a mode', () => {
    // Act
    const flag = readAutonomyFlag(['--autonomy'])

    // Assert
    assert.match(flag.error, /Missing the mode/)
  })
})

describe('chooseAutonomy', () => {
  const ROOT = fileURLToPath(new URL('..', import.meta.url))

  function copyTools() {
    for (const item of ['.claude/settings.json', '.codex', '.gemini', '.geminiignore']) {
      cpSync(path.join(ROOT, item), path.join(root, item), { recursive: true })
    }
    mkdirSync(path.join(root, '.agents'), { recursive: true })
    writeFileSync(path.join(root, AUTONOMY_FILE), '{ "mode": null }\n')
  }

  it('asks until the answer is valid and applies the mode', async () => {
    // Arrange
    copyTools()
    const answers = ['maybe', '2']
    const questions = []
    const ask = async (question) => {
      questions.push(question)
      return answers.shift()
    }

    // Act
    const result = await chooseAutonomy(root, { ask })

    // Assert
    assert.equal(result.status, 'fixed')
    assert.equal(questions.length, 2)
    assert.equal(readMode(root), 'autonomous')
  })

  it('does not ask without a terminal and leaves the choice open', async () => {
    // Arrange
    copyTools()

    // Act
    const result = await chooseAutonomy(root, { ask: null })

    // Assert
    assert.equal(result.status, 'pending')
    assert.equal(readMode(root), null)
  })

  it('does not ask again once the project chose', async () => {
    // Arrange
    copyTools()
    await chooseAutonomy(root, { mode: 'supervised' })
    const ask = async () => assert.fail('asked again')

    // Act
    const result = await chooseAutonomy(root, { ask })

    // Assert
    assert.equal(result.status, 'ok')
  })

  it('rejects an unknown mode from the flag', async () => {
    // Arrange
    copyTools()

    // Act
    const result = await chooseAutonomy(root, { mode: 'full' })

    // Assert
    assert.equal(result.status, 'unknown')
  })
})
