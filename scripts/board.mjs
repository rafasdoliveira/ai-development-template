import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// Puts an issue on the GitHub Projects board, changes its column and fills in its fields
// (AGENTS.md, "Board"; ADR-011). The project, the columns and the fields live in
// .github/board.json, with stable keys (todo, priority, size...) pointing to the names on the
// board. Field ids and types are read from GitHub on every call: renaming something on the board
// only changes the JSON. Uses gh, which needs the "project" scope (gh auth refresh -s project).
export const CONFIG_FILE = '.github/board.json'

const DATE = /^\d{4}-\d{2}-\d{2}$/
const CLEAR = 'clear'

const nonEmpty = (value) => typeof value === 'string' && value !== ''

// A board.json fresh from the template has no owner and number yet: the structure is checked
// anyway, and configured says whether the commands can run
export function readConfig(text) {
  const config = JSON.parse(text)
  const { owner, number, field, columns, fields = {} } = config
  if (typeof owner !== 'string') throw new Error('"owner" must be the user or organization.')
  if (!Number.isInteger(number) || number < 0) {
    throw new Error('"number" must be the project number (0 while the board is not configured).')
  }
  if (!nonEmpty(field)) throw new Error('"field" must be the name of the column field.')
  const columnNames = Object.values(columns ?? {})
  if (columnNames.length === 0 || !columnNames.every(nonEmpty)) {
    throw new Error('"columns" must map each key to the name of an option of the field.')
  }
  if (!Object.values(fields).every(nonEmpty)) {
    throw new Error('"fields" must map each key to the name of a field on the board.')
  }
  return { ...config, fields, configured: owner !== '' && number > 0 }
}

export function requireConfigured(config) {
  if (config.configured) return config
  throw new Error(
    `The board is not configured: fill in "owner" and "number" in ${CONFIG_FILE} ` +
      '(the init-project skill does it).',
  )
}

export function columnName(config, key) {
  const name = config.columns[key]
  if (name === undefined) {
    const keys = Object.keys(config.columns).join(', ')
    throw new Error(`Unknown column "${key}". Use one of: ${keys}.`)
  }
  return name
}

// "--priority P1 --size M" becomes [{ key: 'priority', value: 'P1' }, ...]
export function readValues(args, config) {
  const values = []
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i].replace(/^--/, '')
    const value = args[i + 1]
    if (!args[i].startsWith('--') || config.fields[key] === undefined) {
      const keys = Object.keys(config.fields).map((name) => `--${name}`).join(', ')
      throw new Error(`Unknown field "${args[i]}". Use one of: ${keys}.`)
    }
    if (value === undefined || value.startsWith('--')) {
      throw new Error(`Missing the value of --${key}.`)
    }
    values.push({ key, value })
  }
  return values
}

// nodes: the project fields as the GraphQL query in readBoard returns them
export function normalizeFields(nodes) {
  return nodes
    .filter((node) => nonEmpty(node?.id) && nonEmpty(node?.name))
    .map((node) => ({
      id: node.id,
      name: node.name,
      type: node.dataType,
      options: node.options ?? [],
      iterations: node.configuration?.iterations ?? [],
    }))
}

export function boardField(fields, name) {
  const found = fields.find((candidate) => candidate.name === name)
  if (!found) throw new Error(`The board has no "${name}" field.`)
  return found
}

function addDays(date, days) {
  const result = new Date(`${date}T00:00:00Z`)
  result.setUTCDate(result.getUTCDate() + days)
  return result.toISOString().slice(0, 10)
}

export function pickIteration(iterations, value, today) {
  const sorted = [...iterations].sort((a, b) => a.startDate.localeCompare(b.startDate))
  const end = (iteration) => addDays(iteration.startDate, iteration.duration)
  const picked =
    value === 'current'
      ? sorted.find((iteration) => iteration.startDate <= today && today < end(iteration))
      : value === 'next'
        ? sorted.find((iteration) => iteration.startDate > today)
        : sorted.find((iteration) => iteration.title.toLowerCase() === value.toLowerCase())
  if (!picked) {
    const titles = sorted.map((iteration) => iteration.title).join(', ') || 'none'
    throw new Error(`No "${value}" iteration. Use current, next or a title: ${titles}.`)
  }
  return picked
}

function validDate(text) {
  return DATE.test(text) && new Date(`${text}T00:00:00Z`).toISOString().startsWith(text)
}

// The gh project item-edit arguments that store the value in the field, by its type
export function valueArgs(field, value, today) {
  if (value === CLEAR) return ['--field-id', field.id, '--clear']

  switch (field.type) {
    case 'SINGLE_SELECT': {
      const option = field.options.find(({ name }) => name.toLowerCase() === value.toLowerCase())
      if (!option) {
        const names = field.options.map(({ name }) => name).join(', ')
        throw new Error(`The "${field.name}" field has no "${value}" option. Options: ${names}.`)
      }
      return ['--field-id', field.id, '--single-select-option-id', option.id]
    }
    case 'NUMBER': {
      if (!/^-?\d+([.,]\d+)?$/.test(value)) {
        throw new Error(`The "${field.name}" field is numeric, and "${value}" is not a number.`)
      }
      return ['--field-id', field.id, '--number', value.replace(',', '.')]
    }
    case 'DATE': {
      const date = value === 'today' ? today : value
      if (!validDate(date)) {
        throw new Error(`The "${field.name}" field is a date: use YYYY-MM-DD or today, not "${value}".`)
      }
      return ['--field-id', field.id, '--date', date]
    }
    case 'ITERATION':
      return ['--field-id', field.id, '--iteration-id', pickIteration(field.iterations, value, today).id]
    case 'TEXT':
      return ['--field-id', field.id, '--text', value]
    default:
      throw new Error(`The "${field.name}" field (${field.type}) is not filled in by this script.`)
  }
}

function localToday() {
  const now = new Date()
  const twoDigits = (number) => String(number).padStart(2, '0')
  return `${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}`
}

function gh(args) {
  return execFileSync('gh', args, { encoding: 'utf8' }).trim()
}

const BOARD_QUERY = `
query($owner: String!, $number: Int!) {
  repositoryOwner(login: $owner) {
    ... on ProjectV2Owner {
      projectV2(number: $number) {
        id
        fields(first: 50) {
          nodes {
            ... on ProjectV2FieldCommon { id name dataType }
            ... on ProjectV2SingleSelectField { options { id name } }
            ... on ProjectV2IterationField {
              configuration { iterations { id title startDate duration } }
            }
          }
        }
      }
    }
  }
}`

function readBoard(config) {
  const response = JSON.parse(
    gh([
      'api',
      'graphql',
      '-f',
      `query=${BOARD_QUERY}`,
      '-f',
      `owner=${config.owner}`,
      '-F',
      `number=${config.number}`,
    ]),
  )
  const project = response.data?.repositoryOwner?.projectV2
  if (!project) throw new Error(`Project ${config.number} of "${config.owner}" not found.`)
  return { id: project.id, fields: normalizeFields(project.fields.nodes) }
}

function update(config, issue, column, values) {
  const board = readBoard(config)
  const today = localToday()
  const edits = []
  if (column !== null) {
    const field = boardField(board.fields, config.field)
    edits.push([column, valueArgs(field, columnName(config, column), today)])
  }
  for (const { key, value } of values) {
    const field = boardField(board.fields, config.fields[key])
    edits.push([`${key}=${value}`, valueArgs(field, value, today)])
  }

  // Everything is checked before touching the board: an invalid value does not leave the issue
  // half done. item-add returns the existing item when the issue is already on the board.
  const url = gh(['issue', 'view', issue, '--json', 'url', '--jq', '.url'])
  const project = [String(config.number), '--owner', config.owner]
  const item = JSON.parse(gh(['project', 'item-add', ...project, '--url', url, '--format', 'json'])).id
  for (const [, args] of edits) {
    gh(['project', 'item-edit', '--project-id', board.id, '--id', item, ...args])
  }
  return edits.map(([description]) => description)
}

function listFields(config) {
  const board = readBoard(config)
  const lines = [`Columns (${config.field}):`]
  for (const [key, name] of Object.entries(config.columns)) lines.push(`  ${key}: ${name}`)
  lines.push('Fields:')
  for (const [key, name] of Object.entries(config.fields)) {
    const field = board.fields.find((candidate) => candidate.name === name)
    const accepted =
      field === undefined
        ? 'not on the board'
        : field.type === 'SINGLE_SELECT'
          ? field.options.map(({ name: option }) => option).join(', ')
          : field.type === 'ITERATION'
            ? `current, next, ${field.iterations.map(({ title }) => title).join(', ')}`
            : field.type === 'DATE'
              ? 'YYYY-MM-DD or today'
              : field.type === 'NUMBER'
                ? 'number'
                : 'text'
    lines.push(`  --${key} (${name}): ${accepted}`)
  }
  lines.push(`Any field accepts "${CLEAR}" to erase the value.`)
  return lines.join('\n')
}

const USAGE =
  'Usage:\n' +
  '  node scripts/board.mjs move <issue> <column> [--<field> <value>]...\n' +
  '  node scripts/board.mjs set <issue> --<field> <value> [--<field> <value>]...\n' +
  '  node scripts/board.mjs fields\n'

function main() {
  const [command, issue, ...rest] = process.argv.slice(2)
  const config = readConfig(readFileSync(CONFIG_FILE, 'utf8'))
  const isIssue = /^\d+$/.test(issue ?? '')

  if (command === 'move' && isIssue && rest.length >= 1) {
    const [column, ...options] = rest
    columnName(config, column)
    const done = update(requireConfigured(config), issue, column, readValues(options, config))
    process.stdout.write(`Issue #${issue} on the board: ${done.join(', ')}.\n`)
    return
  }
  if (command === 'set' && isIssue && rest.length >= 2) {
    const done = update(requireConfigured(config), issue, null, readValues(rest, config))
    process.stdout.write(`Issue #${issue} on the board: ${done.join(', ')}.\n`)
    return
  }
  if (command === 'fields' && issue === undefined) {
    process.stdout.write(`${listFields(requireConfigured(config))}\n`)
    return
  }

  process.stderr.write(USAGE)
  process.exit(2)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main()
  } catch (error) {
    process.stderr.write(`${error.message}\n`)
    process.exit(1)
  }
}
