import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { evaluateSpecs, issueTitle, readSpec, specIssue } from './spec-issues.mjs'

const BASE_URL = 'https://github.com/organization/repository/blob/develop'

// The story the example spec comes from, as the issues API lists it
const STORY = { number: 42, title: 'US-003: export the sales', body: '', labels: [{ name: 'user-story' }] }

function specText({
  status = 'approved',
  issue = '—',
  story = 'US-003 (#42)',
  type = 'feat',
  criteria = true,
} = {}) {
  return [
    '# SPEC-007 · Export sales as CSV',
    '',
    `- **Status:** ${status}`,
    '- **Owner:** sales team',
    `- **User story:** ${story} <!-- template comment -->`,
    `- **Issue:** ${issue} <!-- template comment -->`,
    `- **Type:** ${type}`,
    '- **Area:** sales',
    '- **Source:** customer request',
    '- **Related ADRs:** none',
    '',
    '## Problem',
    '',
    'Finance copies the sales by hand.',
    '',
    '## Acceptance criteria',
    '',
    'One criterion per behavior.',
    '',
    ...(criteria
      ? [
          '- **AC-1** · Given an event with sales, when I export, then I download sales.csv.',
          '- **AC-2** · Given an event without sales, when I export, then I see "Nothing to export".',
        ]
      : []),
    '',
    '## Out of scope',
    '',
    '- Exporting as PDF',
    '',
    '---',
    '',
    'Checklist before approving.',
  ].join('\n')
}

const readExample = (options) => readSpec(specText(options), 'docs/specs/SPEC-007-export.md')

describe('readSpec', () => {
  it('reads the header, the fields and the criteria as a checklist', () => {
    // Act
    const spec = readExample()

    // Assert
    assert.equal(spec.id, 'SPEC-007')
    assert.equal(spec.status, 'approved')
    assert.equal(spec.issue, null)
    assert.deepEqual({ ...spec.story }, { id: 'US-003', issue: '42' })
    assert.equal(spec.area, 'sales')
    assert.deepEqual(spec.criteria, [
      '- [ ] **AC-1** · Given an event with sales, when I export, then I download sales.csv.',
      '- [ ] **AC-2** · Given an event without sales, when I export, then I see "Nothing to export".',
    ])
    assert.equal(spec.outOfScope, '- Exporting as PDF')
  })

  it('reads the number of an issue already filled in', () => {
    // Act
    const spec = readExample({ issue: '#42' })

    // Assert
    assert.equal(spec.issue, '42')
  })

  it('returns null for a file without the spec header', () => {
    // Act
    const spec = readSpec('# Another document', 'docs/specs/README.md')

    // Assert
    assert.equal(spec, null)
  })
})

describe('specIssue', () => {
  it('finds the issue by the mark in the body, with or without a link', () => {
    // Arrange
    const issues = [
      { number: 3, body: 'nothing' },
      { number: 9, body: '- **Spec:** [SPEC-007](https://example)' },
    ]

    // Act
    const number = specIssue(issues, 'SPEC-007')

    // Assert
    assert.equal(number, 9)
  })

  it('does not mistake SPEC-007 for SPEC-0071', () => {
    // Arrange
    const issues = [{ number: 9, body: '- **Spec:** SPEC-0071' }]

    // Act
    const number = specIssue(issues, 'SPEC-007')

    // Assert
    assert.equal(number, null)
  })
})

describe('evaluateSpecs', () => {
  it('creates the issue of an approved spec without one, under its user story', () => {
    // Act
    const { pending } = evaluateSpecs([readExample()], [STORY], BASE_URL)

    // Assert
    assert.equal(pending.length, 1)
    assert.equal(pending[0].title, 'feat: export sales as CSV')
    assert.deepEqual(pending[0].labels, ['feat', 'spec'])
    assert.equal(pending[0].story, '42')
    assert.match(pending[0].body, /\*\*Spec:\*\* \[SPEC-007\]/)
    assert.match(pending[0].body, /\*\*User story:\*\* US-003 \(#42\)/)
    assert.match(pending[0].body, /- \[ \] \*\*AC-2\*\*/)
  })

  for (const [description, options] of [
    ['in draft', { status: 'draft' }],
    ['with the issue filled in', { issue: '#42' }],
  ]) {
    it(`ignores a spec ${description}`, () => {
      // Act
      const { pending, warnings } = evaluateSpecs([readExample(options)], [], BASE_URL)

      // Assert
      assert.deepEqual([pending, warnings], [[], []])
    })
  }

  const marked = { number: 5, title: 'feat: export', body: '**Spec:** SPEC-007', labels: [] }
  for (const [description, options, issues] of [
    ['that already has an issue with the mark', {}, [STORY, marked]],
    ['with a type other than feat and fix', { type: 'refactor' }, [STORY]],
    ['without a user story', { story: '—' }, [STORY]],
    ['with the story number only', { story: 'US-003' }, [STORY]],
    ['whose story number is another issue', { story: 'US-003 (#41)' }, [STORY]],
    ['whose story does not exist', {}, []],
    ['without criteria', { criteria: false }, [STORY]],
  ]) {
    it(`warns and creates no issue for a spec ${description}`, () => {
      // Act
      const { pending, warnings } = evaluateSpecs([readExample(options)], issues, BASE_URL)

      // Assert
      assert.equal(pending.length, 0)
      assert.equal(warnings.length, 1)
    })
  }
})

describe('issueTitle', () => {
  it('uses the type and the title with a lowercase first letter', () => {
    // Act
    const title = issueTitle({ type: 'fix', title: 'Fix the login' })

    // Assert
    assert.equal(title, 'fix: fix the login')
  })
})
