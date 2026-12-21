import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

import { readPublishable, refuseSecrets } from './block-secrets.mjs'

// Writes issues and PRs through gh. In autonomous mode the agents run this without confirmation,
// and not gh itself: gh publishes any file given to --body-file, .env included, and Codex rules,
// which only see the start of the command, cannot tell one file from another. Only the options
// listed here pass, so none that reads another file or changes the repository gets through.
const TEXT = ['--title', '--body', '--body-file']
const PEOPLE = ['--add-assignee', '--remove-assignee', '--add-label', '--remove-label']
const EDIT = [...TEXT, ...PEOPLE, '--milestone', '--add-project', '--remove-project']
const CREATE = [...TEXT, '--label', '--assignee', '--milestone', '--project']

export const COMMANDS = {
  'issue create': { options: CREATE, number: false },
  'issue edit': { options: EDIT, number: true },
  'issue comment': { options: ['--body', '--body-file'], number: true },
  'pr create': { options: [...CREATE, '--base', '--head', '--reviewer'], flags: ['--draft'], number: false },
  'pr edit': { options: [...EDIT, '--base', '--add-reviewer', '--remove-reviewer'], number: true },
  'pr comment': { options: ['--body', '--body-file'], number: true },
}

// Returns the gh arguments, with the body going through the standard input, so what was checked is
// exactly what is published
export function prepare([group, action, ...rest], readFile = readPublishable) {
  const command = COMMANDS[`${group} ${action}`]
  if (!command) throw new Error(`Unknown command. Use one of: ${Object.keys(COMMANDS).join(', ')}`)

  const args = [group, action]
  let input
  if (command.number) {
    const number = rest.shift()
    // A URL could point to another repository
    if (!/^[1-9]\d*$/.test(number ?? '')) throw new Error(`${group} ${action} needs the number right after it`)
    args.push(number)
  }
  while (rest.length > 0) {
    const arg = rest.shift()
    if (command.flags?.includes(arg)) {
      args.push(arg)
      continue
    }
    const [, option, inline] = /^(--[a-z-]+)(?:=(.*))?$/s.exec(arg) ?? []
    if (!command.options.includes(option)) {
      throw new Error(`"${arg}" is not accepted. Options: ${[...command.options, ...(command.flags ?? [])].join(', ')}`)
    }
    const value = inline ?? rest.shift()
    if (value === undefined) throw new Error(`${option} needs a value`)
    if (option === '--body-file') {
      if (input !== undefined) throw new Error('--body-file only once')
      input = readFile(value)
      args.push('--body-file=-')
    } else {
      refuseSecrets(value)
      args.push(`${option}=${value}`)
    }
  }
  return { args, input }
}

function main() {
  const { args, input } = prepare(process.argv.slice(2))
  // Without a terminal gh does not open questions or the editor: a missing option is an error
  execFileSync('gh', args, { input: input ?? '', stdio: ['pipe', 'inherit', 'inherit'] })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main()
  } catch (error) {
    // When gh fails, it has already written its own message
    if (error.status === undefined) process.stderr.write(`${error.message}\n`)
    process.exit(error.status || 1)
  }
}
