import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { NOTICE, readArguments, reviewBody, reviewCommand } from './record-review.mjs'

describe('readArguments', () => {
  it('reads the PR number and the file', () => {
    // Act
    const read = readArguments(['12', 'review.md'])

    // Assert
    assert.deepEqual(read, { number: '12', file: 'review.md' })
  })

  for (const args of [[], ['12'], ['0', 'a.md'], ['--approve', 'a.md'], ['12', 'a.md', '--approve'], ['12', '.env'], ['12', 'logs/app.log']]) {
    it(`rejects ${JSON.stringify(args)}`, () => {
      // Act
      const read = () => readArguments(args)

      // Assert
      assert.throws(read, /Usage/)
    })
  }
})

describe('reviewBody', () => {
  it('starts with the notice that it does not replace the owner', () => {
    // Act
    const body = reviewBody('**Blockers:** nothing\r\n')

    // Assert
    assert.equal(body, `${NOTICE}\n\n**Blockers:** nothing\n`)
  })

  it('rejects an empty result', () => {
    // Act
    const read = () => reviewBody(' \n')

    // Assert
    assert.throws(read, /empty/)
  })

  for (const mark of ['Co-Authored-By: Claude <noreply@anthropic.com>', '## Generated with Claude Code']) {
    it(`rejects the AI mark "${mark}"`, () => {
      // Act
      const read = () => reviewBody(`Nothing found.\n\n${mark}`)

      // Assert
      assert.throws(read, /ADR-003/)
    })
  }
})

describe('reviewBody with a secret', () => {
  it('rejects a known token, which would become public on the PR', () => {
    // Arrange
    const token = ['gh', 'p_', 'a'.repeat(36)].join('')

    // Act
    const read = () => reviewBody(`Found this:\n${token}`)

    // Assert
    assert.throws(read, /GitHub token/)
  })
})

describe('reviewCommand', () => {
  it('only comments', () => {
    // Act
    const command = reviewCommand('12')

    // Assert
    assert.deepEqual(command, ['pr', 'review', '12', '--comment', '--body-file', '-'])
  })
})
