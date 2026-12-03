import assert from 'node:assert/strict'
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, it } from 'node:test'

import { enableHooks, LINK, linkSkills, TARGET } from './setup.mjs'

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
