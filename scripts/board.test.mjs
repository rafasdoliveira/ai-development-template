import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

import {
  CONFIG_FILE,
  boardField,
  columnName,
  normalizeFields,
  pickIteration,
  readConfig,
  readValues,
  requireConfigured,
  valueArgs,
} from './board.mjs'

const CONFIG = {
  owner: 'organization',
  number: 3,
  field: 'Status',
  columns: { todo: 'Todo', 'in-progress': 'In Progress', done: 'Done' },
  fields: { priority: 'Priority', size: 'Size', start: 'Start date' },
}

const ITERATIONS = [
  { id: 'it-2', title: 'Iteration 2', startDate: '2026-12-18', duration: 14 },
  { id: 'it-1', title: 'Iteration', startDate: '2026-12-04', duration: 14 },
]

// GraphQL response format: fields of an unknown type come as an empty object
const NODES = [
  {},
  { id: 'field-status', name: 'Status', dataType: 'SINGLE_SELECT', options: [{ id: 'op-todo', name: 'Todo' }] },
  { id: 'field-priority', name: 'Priority', dataType: 'SINGLE_SELECT', options: [{ id: 'op-p1', name: 'P1' }] },
  { id: 'field-estimate', name: 'Estimate', dataType: 'NUMBER' },
  { id: 'field-start', name: 'Start date', dataType: 'DATE' },
  { id: 'field-iteration', name: 'Iteration', dataType: 'ITERATION', configuration: { iterations: ITERATIONS } },
  { id: 'field-note', name: 'Note', dataType: 'TEXT' },
  { id: 'field-title', name: 'Title', dataType: 'TITLE' },
]
const FIELDS = normalizeFields(NODES)
const field = (name) => boardField(FIELDS, name)
const TODAY = '2026-12-10'

describe('readConfig', () => {
  it('accepts the repository file, not configured yet', () => {
    // Act
    const config = readConfig(readFileSync(CONFIG_FILE, 'utf8'))

    // Assert
    assert.deepEqual(Object.keys(config.columns), ['todo', 'in-progress', 'done'])
    assert.equal(config.fields.priority, 'Priority')
  })

  it('marks a config with owner and number as configured', () => {
    // Act
    const config = readConfig(JSON.stringify(CONFIG))

    // Assert
    assert.equal(config.configured, true)
  })

  it('accepts a config without fields', () => {
    // Arrange
    const { fields, ...withoutFields } = CONFIG

    // Act
    const config = readConfig(JSON.stringify(withoutFields))

    // Assert
    assert.deepEqual(config.fields, {})
  })

  for (const [description, change] of [
    ['without an owner', { owner: undefined }],
    ['with a number that is not an integer', { number: '3' }],
    ['without a column field', { field: undefined }],
    ['without columns', { columns: {} }],
    ['with a column without a name', { columns: { todo: '' } }],
    ['with a field without a name', { fields: { priority: '' } }],
  ]) {
    it(`rejects a config ${description}`, () => {
      // Arrange
      const text = JSON.stringify({ ...CONFIG, ...change })

      // Act
      const read = () => readConfig(text)

      // Assert
      assert.throws(read)
    })
  }
})

describe('requireConfigured', () => {
  it('rejects the board without owner and number, saying which file to fill in', () => {
    // Arrange
    const config = readConfig(JSON.stringify({ ...CONFIG, owner: '', number: 0 }))

    // Act
    const require = () => requireConfigured(config)

    // Assert
    assert.throws(require, /\.github\/board\.json/)
  })
})

describe('columnName', () => {
  it('turns the key into the option name on the board', () => {
    // Act
    const name = columnName(CONFIG, 'in-progress')

    // Assert
    assert.equal(name, 'In Progress')
  })

  it('rejects an unknown key, listing the valid ones', () => {
    // Act
    const name = () => columnName(CONFIG, 'review')

    // Assert
    assert.throws(name, /todo, in-progress, done/)
  })
})

describe('readValues', () => {
  it('reads the --field value pairs in order', () => {
    // Act
    const values = readValues(['--priority', 'P1', '--size', 'M'], CONFIG)

    // Assert
    assert.deepEqual(values, [
      { key: 'priority', value: 'P1' },
      { key: 'size', value: 'M' },
    ])
  })

  it('rejects an unknown field, listing the valid ones', () => {
    // Act
    const read = () => readValues(['--color', 'blue'], CONFIG)

    // Assert
    assert.throws(read, /--priority, --size, --start/)
  })

  it('rejects a field without a value', () => {
    // Act
    const read = () => readValues(['--priority', '--size', 'M'], CONFIG)

    // Assert
    assert.throws(read, /Missing the value of --priority/)
  })
})

describe('boardField', () => {
  it('ignores fields without an id and finds by name', () => {
    // Act
    const found = boardField(FIELDS, 'Estimate')

    // Assert
    assert.deepEqual(found, {
      id: 'field-estimate',
      name: 'Estimate',
      type: 'NUMBER',
      options: [],
      iterations: [],
    })
  })

  it('rejects a field the board does not have', () => {
    // Act
    const find = () => boardField(FIELDS, 'Size')

    // Assert
    assert.throws(find, /no "Size" field/)
  })
})

describe('pickIteration', () => {
  for (const [value, expected] of [
    ['current', 'it-1'],
    ['next', 'it-2'],
    ['iteration 2', 'it-2'],
  ]) {
    it(`picks "${value}"`, () => {
      // Act
      const iteration = pickIteration(ITERATIONS, value, TODAY)

      // Assert
      assert.equal(iteration.id, expected)
    })
  }

  it('switches iteration on the day the previous one ends', () => {
    // Act
    const iteration = pickIteration(ITERATIONS, 'current', '2026-12-18')

    // Assert
    assert.equal(iteration.id, 'it-2')
  })

  it('rejects when no iteration is running', () => {
    // Act
    const pick = () => pickIteration(ITERATIONS, 'current', '2027-03-01')

    // Assert
    assert.throws(pick, /Iteration, Iteration 2/)
  })
})

describe('valueArgs', () => {
  for (const [description, name, value, expected] of [
    ['an option, ignoring case', 'Priority', 'p1', ['--single-select-option-id', 'op-p1']],
    ['a number with a comma', 'Estimate', '2,5', ['--number', '2.5']],
    ['a date', 'Start date', '2026-12-20', ['--date', '2026-12-20']],
    ["today's date", 'Start date', 'today', ['--date', TODAY]],
    ['the current iteration', 'Iteration', 'current', ['--iteration-id', 'it-1']],
    ['text', 'Note', 'check with the customer', ['--text', 'check with the customer']],
    ['clear', 'Priority', 'clear', ['--clear']],
  ]) {
    it(`stores ${description}`, () => {
      // Act
      const args = valueArgs(field(name), value, TODAY)

      // Assert
      assert.deepEqual(args, ['--field-id', field(name).id, ...expected])
    })
  }

  for (const [description, name, value, error] of [
    ['an option that does not exist', 'Priority', 'P9', /Options: P1/],
    ['an invalid number', 'Estimate', 'three', /is not a number/],
    ['an impossible date', 'Start date', '2026-02-30', /YYYY-MM-DD/],
    ['a field of an unsupported type', 'Title', 'x', /not filled in/],
  ]) {
    it(`rejects ${description}`, () => {
      // Act
      const convert = () => valueArgs(field(name), value, TODAY)

      // Assert
      assert.throws(convert, error)
    })
  }
})
