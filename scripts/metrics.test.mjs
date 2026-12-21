import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, it } from 'node:test'

import {
  codeLines,
  countCriteria,
  failingChecks,
  firstRunGreen,
  isTestFile,
  measure,
  median,
  previousResult,
  readArguments,
  report,
  RESULTS_FOLDER,
  verdict,
} from './metrics.mjs'

const check = (name, conclusion, own = true, startedAt = '2026-01-01T10:00:00Z') => ({ name, conclusion, own, startedAt })

function pullRequest(changes = {}) {
  return {
    number: 1,
    title: 'feat(#1): export sales',
    branch: '1-export-sales',
    createdAt: '2026-01-01T10:00:00Z',
    mergedAt: '2026-01-01T12:00:00Z',
    labels: [],
    reviews: 0,
    files: [{ path: 'src/sales.ts', lines: 10 }],
    checks: [],
    ...changes,
  }
}

const value = (results, id) => results.find((result) => result.id === id)

describe('isTestFile', () => {
  for (const [file, expected] of [
    ['src/sales.test.ts', true],
    ['test/sales.e2e-spec.ts', true],
    ['tests/test_sales.py', true],
    ['src/test/java/SalesTest.java', true],
    ['src/sales.ts', false],
    ['src/latest/contest.ts', false],
  ]) {
    it(`${file} is ${expected ? '' : 'not '}a test`, () => {
      // Act
      const result = isTestFile(file)

      // Assert
      assert.equal(result, expected)
    })
  }
})

describe('codeLines', () => {
  it('leaves out lockfiles and images', () => {
    // Arrange
    const files = [
      { path: 'src/a.ts', lines: 30 },
      { path: 'apps/web/pnpm-lock.yaml', lines: 9000 },
      { path: 'public/logo.svg', lines: 400 },
    ]

    // Act
    const lines = codeLines(files)

    // Assert
    assert.equal(lines, 30)
  })
})

describe('median', () => {
  for (const [values, expected] of [
    [[], null],
    [[5, 1, 9], 5],
    [[1, 2, 3, 10], 2.5],
  ]) {
    it(`of ${JSON.stringify(values)} is ${expected}`, () => {
      // Act
      const result = median(values)

      // Assert
      assert.equal(result, expected)
    })
  }
})

describe('countCriteria', () => {
  it('counts only the acceptance criteria when the section exists', () => {
    // Arrange
    const body = '## What to do\n\n- [x] draft\n\n## Acceptance criteria\n\n- [x] a\n- [ ] b\n\n## Out of scope\n\n- [ ] c'

    // Act
    const criteria = countCriteria(body)

    // Assert
    assert.deepEqual(criteria, { ticked: 1, total: 2 })
  })

  it('counts every item without the section, with Windows line endings', () => {
    // Act
    const criteria = countCriteria('- [X] a\r\n- [ ] b\r\n')

    // Assert
    assert.deepEqual(criteria, { ticked: 1, total: 2 })
  })
})

describe('failingChecks', () => {
  it('separates the repository checks from the external ones', () => {
    // Arrange
    const checks = [check('CI', 'SUCCESS'), check('Vercel', 'FAILURE', false)]

    // Act
    const failing = failingChecks(checks)

    // Assert
    assert.deepEqual(failing, { own: false, external: true })
  })

  it('considers only the latest run of each check', () => {
    // Arrange
    const checks = [
      check('Title', 'SUCCESS', true, '2026-01-01T11:00:00Z'),
      check('Title', 'FAILURE', true, '2026-01-01T10:00:00Z'),
    ]

    // Act
    const failing = failingChecks(checks)

    // Assert
    assert.deepEqual(failing, { own: false, external: false })
  })
})

describe('firstRunGreen', () => {
  const run = (conclusion, createdAt, attempt = 1) => ({ branch: '1-export-sales', conclusion, createdAt, attempt })

  for (const [reason, runs, expected] of [
    ['the first run passed', [run('failure', '2026-01-01T11:00:00Z'), run('success', '2026-01-01T10:01:00Z')], true],
    ['the first run failed and the second passed', [run('success', '2026-01-01T11:00:00Z'), run('failure', '2026-01-01T10:01:00Z')], false],
    ['a cancelled run is skipped', [run('cancelled', '2026-01-01T10:01:00Z'), run('success', '2026-01-01T10:05:00Z')], true],
    ['it only passed when run again', [run('success', '2026-01-01T10:01:00Z', 2)], false],
    ['there is no run', [], null],
    ['the run belongs to an older PR of the branch', [run('failure', '2025-12-01T10:00:00Z')], null],
  ]) {
    it(`is ${expected} when ${reason}`, () => {
      // Act
      const green = firstRunGreen(pullRequest(), runs)

      // Assert
      assert.equal(green, expected)
    })
  }
})

describe('measure', () => {
  it('leaves out Dependabot and release PRs', () => {
    // Arrange
    const pullRequests = [
      pullRequest(),
      pullRequest({ branch: 'dependabot/npm/react', title: 'chore(deps): bump react' }),
      pullRequest({ branch: 'develop', title: 'chore(release): v0.2.0' }),
    ]

    // Act
    const results = measure({ pullRequests, issues: [], runs: [] })

    // Assert
    assert.equal(value(results, 'mergedFailing').sample, 1)
  })

  it('calculates each indicator', () => {
    // Arrange
    const pullRequests = [
      pullRequest({ reviews: 1, files: [{ path: 'a.ts', lines: 100 }, { path: 'a.test.ts', lines: 50 }] }),
      pullRequest({ branch: '2-x', title: 'fix(#2): sum', checks: [check('CI', 'FAILURE')], labels: ['template'] }),
      pullRequest({ branch: '3-x', title: 'docs(#3): guide', checks: [check('Vercel', 'FAILURE', false)] }),
    ]
    const issues = [{ body: '- [x] a\n- [ ] b' }]
    const runs = [{ branch: '1-export-sales', conclusion: 'success', createdAt: '2026-01-01T10:01:00Z', attempt: 1 }]

    // Act
    const results = measure({ pullRequests, issues, runs })

    // Assert
    assert.deepEqual(
      Object.fromEntries(results.map((result) => [result.id, [result.value, result.sample]])),
      {
        criteriaTicked: [50, 2],
        featReviewed: [100, 1],
        mergedFailing: [33.3, 3],
        mergedFailingExternal: [33.3, 3],
        firstRunGreen: [100, 1],
        withTest: [50, 2],
        fixPerFeat: [100, 1],
        linesPerPr: [80, 2],
        templateDefects: [1, 3],
      },
    )
  })

  it('has no value without a sample', () => {
    // Act
    const results = measure({ pullRequests: [], issues: [], runs: [] })

    // Assert
    assert.ok(results.filter(({ id }) => id !== 'templateDefects').every((result) => result.value === null))
  })
})

describe('verdict', () => {
  for (const [result, expected] of [
    [{ id: 'criteriaTicked', value: 96, sample: 50 }, 'ok'],
    [{ id: 'criteriaTicked', value: 40, sample: 50 }, 'off target'],
    [{ id: 'criteriaTicked', value: 40, sample: 9 }, 'small sample'],
    [{ id: 'criteriaTicked', value: null, sample: 0 }, 'no data'],
    [{ id: 'fixPerFeat', value: 40, sample: 50 }, 'trend'],
    [{ id: 'templateDefects', value: 1, sample: 3 }, 'off target'],
  ]) {
    it(`${result.id} at ${result.value} in ${result.sample} is "${expected}"`, () => {
      // Act
      const text = verdict(result)

      // Assert
      assert.equal(text, expected)
    })
  }
})

describe('report', () => {
  it('shows the value, the sample, the target and the previous version', () => {
    // Arrange
    const current = { version: '0.2.0', template: '0.3.0', since: '2026-01-01T00:00:00Z', until: '2026-02-01T00:00:00Z', results: [{ id: 'criteriaTicked', value: 96, sample: 50 }] }
    const previous = { version: '0.1.0', results: [{ id: 'criteriaTicked', value: 10, sample: 20 }] }

    // Act
    const text = report(current, previous)

    // Assert
    assert.match(text, /Criteria ticked in closed issues \| 96% \| 50 \| >= 95% \| ok \| 10% \|/)
    assert.match(text, /0\.1\.0/)
    assert.match(text, /^Version 0\.2\.0 \(template 0\.3\.0\), from 2026-01-01/)
  })
})

describe('previousResult', () => {
  let root

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'metrics-'))
    mkdirSync(path.join(root, RESULTS_FOLDER), { recursive: true })
    for (const [version, repository] of [['0.2.0', 'a/b'], ['0.10.0', 'a/b'], ['0.11.0', 'template/other']]) {
      writeFileSync(path.join(root, RESULTS_FOLDER, `${version}.json`), JSON.stringify({ version, repository }))
    }
  })

  afterEach(() => {
    rmSync(root, { recursive: true, force: true })
  })

  it('is the latest version before the current one, in the same repository', () => {
    // Act
    const previous = previousResult(root, 'a/b', '0.12.0')

    // Assert
    assert.equal(previous.version, '0.10.0')
  })

  it('is null in the first measurement', () => {
    // Act
    const previous = previousResult(root, 'new/project', '0.1.0')

    // Assert
    assert.equal(previous, null)
  })
})

describe('readArguments', () => {
  it('reads the period and the options', () => {
    // Act
    const options = readArguments(['--since', '2026-01-31', '--save'])

    // Assert
    assert.deepEqual(options, { since: '2026-01-31T00:00:00.000Z', save: true, json: false })
  })

  for (const args of [['--since'], ['--since', '31/01/2026'], ['--since', '2026-02-31'], ['--other']]) {
    it(`rejects ${args.join(' ')}`, () => {
      // Act
      const read = () => readArguments(args)

      // Assert
      assert.throws(read)
    })
  }
})
