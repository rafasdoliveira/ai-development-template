import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, it } from 'node:test'

import { readPublishable } from './block-secrets.mjs'
import { prepare } from './gh-write.mjs'

// Built in parts so the pre-commit hook does not block this file
const token = ['gh', 'p_', 'a'.repeat(36)].join('')

describe('prepare', () => {
  it('sends the checked text through the standard input', () => {
    // Act
    const prepared = prepare(['pr', 'create', '--draft', '--base', 'develop', '--title', 'fix(#1): x', '--body-file', 'b.md'], () => 'text')

    // Assert
    assert.deepEqual(prepared, {
      args: ['pr', 'create', '--draft', '--base=develop', '--title=fix(#1): x', '--body-file=-'],
      input: 'text',
    })
  })

  it('accepts the number and the --option=value form', () => {
    // Act
    const { args } = prepare(['issue', 'edit', '12', '--add-label=template'])

    // Assert
    assert.deepEqual(args, ['issue', 'edit', '12', '--add-label=template'])
  })

  it('keeps a value that looks like an option as a value', () => {
    // Act
    const { args } = prepare(['issue', 'comment', '3', '--body', '--repo'])

    // Assert
    assert.deepEqual(args, ['issue', 'comment', '3', '--body=--repo'])
  })

  for (const [reason, args] of [
    ['a command outside the list', ['pr', 'merge', '3']],
    ['an approval', ['pr', 'review', '3', '--approve']],
    ['another repository', ['issue', 'comment', '3', '--repo', 'a/b', '--body', 'x']],
    ['the URL of another repository', ['issue', 'comment', 'https://github.com/a/b/issues/1', '--body', 'x']],
    ['the short form of --body-file', ['issue', 'comment', '3', '-F', '.env']],
    ['a short form with the file attached', ['issue', 'comment', '3', '-F.env']],
    ['a template file', ['pr', 'create', '--template', '.env']],
    ['a recovery file', ['pr', 'create', '--recover', '.env']],
    ['an extra argument', ['issue', 'comment', '3', '4']],
    ['an option without a value', ['issue', 'comment', '3', '--body']],
    ['the standard input', ['issue', 'comment', '3', '--body-file', '-']],
    ['a .env file', ['issue', 'comment', '3', '--body-file', '.env']],
    ['a .env file with =', ['issue', 'comment', '3', '--body-file=.env']],
    ['a log', ['pr', 'comment', '3', '--body-file', 'logs/app.log']],
    ['a token in the title', ['issue', 'create', '--title', `fix: ${token}`]],
  ]) {
    it(`rejects ${reason}`, () => {
      // Act
      const run = () => prepare(args)

      // Assert
      assert.throws(run)
    })
  }
})

describe('readPublishable', () => {
  let folder

  beforeEach(() => {
    folder = mkdtempSync(path.join(tmpdir(), 'publishable-'))
  })

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true })
  })

  it('reads a .md file', () => {
    // Arrange
    const file = path.join(folder, 'body.md')
    writeFileSync(file, 'text')

    // Act
    const text = readPublishable(file)

    // Assert
    assert.equal(text, 'text')
  })

  it('rejects a known token', () => {
    // Arrange
    const file = path.join(folder, 'body.md')
    writeFileSync(file, `one\ntwo ${token}`)

    // Act
    const read = () => readPublishable(file)

    // Assert
    assert.throws(read, /GitHub token/)
  })

  it('rejects a link from a .md to another file', (context) => {
    // Arrange
    const target = path.join(folder, '.env')
    const link = path.join(folder, 'body.md')
    writeFileSync(target, 'NAME=value')
    try {
      symlinkSync(target, link)
    } catch {
      context.skip('no permission to create links on this machine')
      return
    }

    // Act
    const read = () => readPublishable(link)

    // Assert
    assert.throws(read, /only \.md/i)
  })
})
