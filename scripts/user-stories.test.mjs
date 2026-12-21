import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  formatId,
  mergeStories,
  nextStoryId,
  numberedTitle,
  planNumbers,
  storyId,
  storyIssue,
} from './user-stories.mjs'

describe('storyId', () => {
  for (const [title, expected] of [
    ['US-001: export sales as csv', 'US-001'],
    ['US-1234: a story past a thousand', 'US-1234'],
    ['story: export sales as csv', null],
    ['US-01: two digits', null],
    ['US-001 export without the colon', null],
  ]) {
    it(`reads ${JSON.stringify(title)}`, () => {
      // Act
      const id = storyId(title)

      // Assert
      assert.equal(id, expected)
    })
  }
})

describe('formatId', () => {
  it('pads the number to three digits', () => {
    // Act
    const id = formatId(7)

    // Assert
    assert.equal(id, 'US-007')
  })
})

describe('nextStoryId', () => {
  it('follows the highest number, even with gaps', () => {
    // Act
    const id = nextStoryId(['US-001: a', 'story: no number', 'US-004: b'])

    // Assert
    assert.equal(id, 'US-005')
  })

  it('starts at US-001', () => {
    // Act
    const id = nextStoryId([])

    // Assert
    assert.equal(id, 'US-001')
  })
})

describe('mergeStories', () => {
  it('includes a story just created that the list by label does not have yet', () => {
    // Arrange
    const byLabel = [{ number: 11, title: 'US-001: a' }]
    const latest = [
      { number: 12, title: 'US-002: b', labels: [{ name: 'user-story' }] },
      { number: 11, title: 'US-001: a', labels: [{ name: 'user-story' }] },
    ]

    // Act
    const stories = mergeStories(byLabel, latest)

    // Assert
    assert.deepEqual(stories, [
      { number: 11, title: 'US-001: a' },
      { number: 12, title: 'US-002: b' },
    ])
  })

  it('leaves out pull requests and issues that are not stories', () => {
    // Arrange
    const latest = [
      { number: 20, title: 'feat: export', labels: [{ name: 'feat' }] },
      { number: 21, title: 'US-009: a pull request', labels: [{ name: 'user-story' }], pull_request: {} },
      { number: 22, title: 'story: no number yet', labels: [{ name: 'user-story' }] },
      { number: 23, title: 'US-004: without the label', labels: [] },
    ]

    // Act
    const stories = mergeStories([], latest)

    // Assert
    assert.deepEqual(stories.map(({ number }) => number), [22, 23])
  })
})

describe('numberedTitle', () => {
  for (const title of [
    'US-NNN: export sales as csv',
    'story: Export sales as csv',
    'US: export sales as csv',
    'US-12 - export sales as csv',
    'export sales as csv',
  ]) {
    it(`numbers ${JSON.stringify(title)}`, () => {
      // Act
      const numbered = numberedTitle(title, 'US-013')

      // Assert
      assert.equal(numbered, 'US-013: export sales as csv')
    })
  }
})

describe('planNumbers', () => {
  it('numbers the stories without a number in the order they were opened', () => {
    // Arrange
    const issues = [
      { number: 30, title: 'story: second' },
      { number: 10, title: 'US-002: already numbered' },
      { number: 20, title: 'story: first' },
    ]

    // Act
    const { renames, warnings } = planNumbers(issues)

    // Assert
    assert.deepEqual(renames, [
      { number: 20, title: 'US-003: first' },
      { number: 30, title: 'US-004: second' },
    ])
    assert.deepEqual(warnings, [])
  })

  it('warns about a repeated number and renames nothing', () => {
    // Arrange
    const issues = [
      { number: 10, title: 'US-002: one' },
      { number: 11, title: 'US-002: other' },
    ]

    // Act
    const { renames, warnings } = planNumbers(issues)

    // Assert
    assert.deepEqual(renames, [])
    assert.match(warnings[0], /US-002 is in #10 and #11/)
  })
})

describe('storyIssue', () => {
  it('finds the issue by the number in the title', () => {
    // Arrange
    const issues = [
      { number: 4, title: 'feat: export' },
      { number: 9, title: 'US-007: export sales' },
    ]

    // Act
    const number = storyIssue(issues, 'US-007')

    // Assert
    assert.equal(number, 9)
  })

  it('does not mistake US-007 for US-0071', () => {
    // Arrange
    const issues = [{ number: 9, title: 'US-0071: other' }]

    // Act
    const number = storyIssue(issues, 'US-007')

    // Assert
    assert.equal(number, null)
  })
})
