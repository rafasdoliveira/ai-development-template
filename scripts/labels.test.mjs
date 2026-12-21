import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

import { isAutomatic, labelDiff, prLabels, syncPlan, validateLabels } from './labels.mjs'

const fromRepository = JSON.parse(
  readFileSync(new URL('../.github/labels.json', import.meta.url), 'utf8'),
)

describe('validateLabels', () => {
  it('accepts the repository .github/labels.json', () => {
    // Act
    const errors = validateLabels(fromRepository)

    // Assert
    assert.deepEqual(errors, [])
  })

  it('reports an invalid color, a repeated label and an empty description', () => {
    // Arrange
    const labels = [
      ...fromRepository,
      { name: 'new', color: '#FFF', description: '' },
      { name: 'feat', color: 'aaaaaa', description: 'again' },
    ]

    // Act
    const errors = validateLabels(labels)

    // Assert
    assert.equal(errors.length, 3)
  })
})

describe('prLabels', () => {
  const rules = [(file) => /^src\/features\/([^/]+)\//.exec(file)?.[1] ?? null]

  it('applies the type, breaking and the file areas', () => {
    // Act
    const labels = prLabels(
      {
        title: 'feat(#4)!: new checkout',
        source: '4-new-checkout',
        files: ['src/features/checkout/a.ts', 'src/features/checkout/b.ts', 'README.md'],
      },
      rules,
    )

    // Assert
    assert.deepEqual(labels, ['feat', 'breaking', 'area: checkout'])
  })

  it('marks hotfix by the branch', () => {
    // Act
    const labels = prLabels({ title: 'fix(#9): login', source: 'hotfix/login', files: [] }, rules)

    // Assert
    assert.deepEqual(labels, ['fix', 'hotfix'])
  })

  it('gives a release PR only chore and release', () => {
    // Act
    const labels = prLabels(
      { title: 'chore(release): v1.2.0', source: 'develop', files: ['src/features/x/a.ts'] },
      rules,
    )

    // Assert
    assert.deepEqual(labels, ['chore', 'release'])
  })
})

describe('labelDiff', () => {
  it('adds only known labels and removes only leftover automatic ones', () => {
    // Arrange
    const known = [{ name: 'feat' }, { name: 'fix' }, { name: 'agent' }]

    // Act
    const diff = labelDiff(['fix', 'agent'], ['feat', 'area: new'], known)

    // Assert
    assert.deepEqual(diff, { add: ['feat'], remove: ['fix'] })
  })
})

describe('isAutomatic', () => {
  for (const [name, expected] of [
    ['feat', true],
    ['spec', true],
    ['area: docs', true],
    ['agent', false],
    ['blocked', false],
  ]) {
    it(`"${name}" is ${expected ? '' : 'not '}automatic`, () => {
      // Act
      const result = isAutomatic(name)

      // Assert
      assert.equal(result, expected)
    })
  }
})

describe('syncPlan', () => {
  it('creates new labels, updates changed ones and lists the ones only on GitHub', () => {
    // Arrange
    const fromFile = [
      { name: 'feat', color: '111111', description: 'Feature' },
      { name: 'fix', color: '222222', description: 'Fix' },
    ]
    const fromGitHub = [
      { name: 'feat', color: '999999', description: 'Feature' },
      { name: 'wontfix', color: 'ffffff', description: '' },
    ]

    // Act
    const plan = syncPlan(fromFile, fromGitHub)

    // Assert
    assert.deepEqual(
      [plan.create.map(({ name }) => name), plan.update.map(({ name }) => name), plan.onlyOnGitHub],
      [['fix'], ['feat'], ['wontfix']],
    )
  })
})
