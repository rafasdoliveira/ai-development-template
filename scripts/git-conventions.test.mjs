import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  checkBranch,
  checkCommitMessage,
  checkMessageSecrets,
  checkPush,
  checkSpecPr,
  checkTarget,
  checkTitle,
  titleParts,
} from './git-conventions.mjs'

describe('checkBranch', () => {
  for (const name of [
    'develop',
    'main',
    '21-export-sales-as-csv',
    'spec/001-export-sales',
    'hotfix/fix-login',
    'revert-12-21-export-sales',
    'dependabot/npm_and_yarn/vite-8.0.1',
  ]) {
    it(`accepts "${name}"`, () => {
      // Act
      const result = checkBranch(name)

      // Assert
      assert.equal(result.ok, true)
    })
  }

  for (const name of ['feature/login', '21_export', 'export-sales', '21-Export', 'spec/1-x']) {
    it(`rejects "${name}"`, () => {
      // Act
      const result = checkBranch(name)

      // Assert
      assert.equal(result.ok, false)
    })
  }
})

describe('checkTitle', () => {
  for (const [title, source] of [
    ['fix(#21): search ignores accents in names', '21-search'],
    ['feat(#21, #22)!: change the export format', '21-export'],
    ['docs(spec-001): export sales as csv', 'spec/001-export-sales'],
    ['chore(deps): bump vite to 8.0.1', 'dependabot/npm_and_yarn/vite-8.0.1'],
    ['chore(release): v0.2.0', 'develop'],
    ['Revert "fix(#21): search ignores accents in names"', 'revert-30-21-search'],
  ]) {
    it(`accepts "${title}"`, () => {
      // Act
      const result = checkTitle(title, source)

      // Assert
      assert.equal(result.ok, true)
    })
  }

  for (const [title, source, reason] of [
    ['fix: search ignores accents', '21-search', 'without an issue'],
    ['bugfix(#21): search ignores accents', '21-search', 'with an invalid type'],
    ['fix(#21): search ignores accents.', '21-search', 'ending with a period'],
    ['chore(deps): bump vite', '21-search', 'with deps outside Dependabot'],
    ['chore(release): v0.2.0', 'hotfix/x', 'releasing outside develop'],
    [`fix(#21): ${'a'.repeat(100)}`, '21-search', 'that is too long'],
  ]) {
    it(`rejects a title ${reason}`, () => {
      // Act
      const result = checkTitle(title, source)

      // Assert
      assert.equal(result.ok, false)
    })
  }
})

describe('titleParts', () => {
  it('marks a breaking change by the !', () => {
    // Act
    const parts = titleParts('feat(#3)!: change the login route', '3-route')

    // Assert
    assert.deepEqual(parts, { type: 'feat', breaking: true, spec: false, release: false })
  })

  it('recognizes the spec PR', () => {
    // Act
    const parts = titleParts('docs(spec-002): customer signup', 'spec/002-signup')

    // Assert
    assert.deepEqual(parts, { type: 'docs', breaking: false, spec: true, release: false })
  })

  it('recognizes the release PR', () => {
    // Act
    const parts = titleParts('chore(release): v1.0.0', 'develop')

    // Assert
    assert.equal(parts.release, true)
  })

  it('recognizes the Dependabot PR type', () => {
    // Act
    const parts = titleParts('ci(deps): bump the actions group', 'dependabot/github_actions/x')

    // Assert
    assert.deepEqual(parts, { type: 'ci', breaking: false, spec: false, release: false })
  })

  it('returns null for a title outside the pattern', () => {
    // Act
    const parts = titleParts('assorted tweaks', '3-tweaks')

    // Assert
    assert.equal(parts, null)
  })
})

describe('checkTarget', () => {
  for (const [base, source] of [
    ['develop', '21-search'],
    ['main', 'develop'],
    ['main', 'hotfix/fix-login'],
  ]) {
    it(`accepts ${source} → ${base}`, () => {
      // Act
      const result = checkTarget(base, source)

      // Assert
      assert.equal(result.ok, true)
    })
  }

  for (const [base, source] of [
    ['main', '21-search'],
    ['20-another-issue', '21-search'],
  ]) {
    it(`rejects ${source} → ${base}`, () => {
      // Act
      const result = checkTarget(base, source)

      // Assert
      assert.equal(result.ok, false)
    })
  }
})

describe('checkSpecPr', () => {
  it('ignores a PR that is not a spec PR', () => {
    // Act
    const result = checkSpecPr('21-search', 'fix(#21): search', ['src/a.ts'])

    // Assert
    assert.equal(result.ok, true)
  })

  it('accepts a spec PR that only touches docs/', () => {
    // Act
    const result = checkSpecPr('spec/003-search', 'docs(spec-003): search', [
      'docs/specs/SPEC-003-search.md',
      'docs/specs/README.md',
    ])

    // Assert
    assert.equal(result.ok, true)
  })

  it('rejects a spec PR with a file outside docs/', () => {
    // Act
    const result = checkSpecPr('spec/003-search', 'docs(spec-003): search', [
      'docs/specs/SPEC-003-search.md',
      'src/search.ts',
    ])

    // Assert
    assert.match(result.error, /src\/search\.ts/)
  })

  it('rejects a branch number different from the title', () => {
    // Act
    const result = checkSpecPr('spec/003-search', 'docs(spec-004): search', [])

    // Assert
    assert.equal(result.ok, false)
  })

  it('rejects a spec title outside a spec branch', () => {
    // Act
    const result = checkSpecPr('21-search', 'docs(spec-003): search', [])

    // Assert
    assert.equal(result.ok, false)
  })
})

describe('checkPush', () => {
  const SHA = 'a'.repeat(40)
  const EMPTY = '0'.repeat(40)
  const line = (local, sha, remote) => `${local} ${sha} ${remote} ${SHA}\n`

  for (const [description, input] of [
    ['an issue branch', line('refs/heads/21-search', SHA, 'refs/heads/21-search')],
    ['develop', line('refs/heads/develop', SHA, 'refs/heads/develop')],
    ['a spec branch', line('refs/heads/spec/003-search', SHA, 'refs/heads/spec/003-search')],
    ['empty input', ''],
  ]) {
    it(`accepts a push of ${description}`, () => {
      // Act
      const result = checkPush(input)

      // Assert
      assert.equal(result.ok, true)
    })
  }

  for (const [description, input] of [
    ['straight to main', line('refs/heads/main', SHA, 'refs/heads/main')],
    ['from another branch to main', line('refs/heads/21-search', SHA, 'refs/heads/main')],
    ['with Windows line endings', line('refs/heads/main', SHA, 'refs/heads/main').replace('\n', '\r\n')],
    ['that deletes develop', line('(delete)', EMPTY, 'refs/heads/develop')],
  ]) {
    it(`rejects a push ${description}`, () => {
      // Act
      const result = checkPush(input)

      // Assert
      assert.equal(result.ok, false)
    })
  }
})

describe('checkCommitMessage', () => {
  for (const message of [
    'fix(#21): search ignores accents in names\n',
    'feat(#21)!: change the format\n\nBody explaining why.\n',
    'docs: fix the readme\n',
    'Merge branch "develop" into 21-search\n',
    'fixup! fix(#21): search ignores accents\n',
    '# git instruction line\nfix(#21): search ignores accents\n',
  ]) {
    it(`accepts ${JSON.stringify(message.split('\n')[0])}`, () => {
      // Act
      const result = checkCommitMessage(message)

      // Assert
      assert.equal(result.ok, true)
    })
  }

  for (const [message, reason] of [
    ['tweak the search\n', 'no type'],
    ['bugfix(#21): search\n', 'an invalid type'],
    ['fix(#21): search ignores accents.\n', 'a period at the end'],
    ['fix(#21): search\n\nCo-Authored-By: Agent <agent@example.com>\n', 'co-authorship'],
    ['fix(#21): search\n\nGenerated with Claude Code\n', 'an agent mark'],
    ['Merge branch x\n\nco-authored-by: Agent <agent@example.com>\n', 'co-authorship in a merge'],
  ]) {
    it(`rejects a message with ${reason}`, () => {
      // Act
      const result = checkCommitMessage(message)

      // Assert
      assert.equal(result.ok, false)
    })
  }

  it('ignores the diff git appends on commit --verbose', () => {
    // Arrange
    const message =
      'fix(#21): search\n# ------------------------ >8 ------------------------\n' +
      '+Co-Authored-By: only in the diff\n'

    // Act
    const result = checkCommitMessage(message)

    // Assert
    assert.equal(result.ok, true)
  })
})

describe('checkMessageSecrets', () => {
  // Built in parts so the pre-commit hook does not block this file
  const token = ['gh', 'p_', 'a'.repeat(36)].join('')

  for (const [message, reason] of [
    [`fix(#21): search\n\n${token}\n`, 'a known token'],
    [`fix(#21): search\n\n# ${token}\n`, 'a known token in a # line, which git commit -F keeps'],
    ['fix(#21): search\n\nDATABASE_URL=postgres://localhost\n', 'a line of a .env'],
    ['fix(#21): search\r\n\r\nexport API_KEY="x"\r\n', 'an exported line of a .env'],
  ]) {
    it(`rejects ${reason}`, () => {
      // Act
      const result = checkMessageSecrets(message)

      // Assert
      assert.equal(result.ok, false)
      assert.doesNotMatch(result.error, /ghp_|postgres/)
    })
  }

  it('accepts a variable cited in the middle of a sentence', () => {
    // Act
    const result = checkMessageSecrets('fix(#21): search\n\n- run with NODE_ENV=test in ci\n')

    // Assert
    assert.equal(result.ok, true)
  })
})
