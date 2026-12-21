import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// How much the AI agents do on their own (ADR-011), chosen when the project is set up
// (node scripts/setup.mjs asks) and recorded in .agents/autonomy.json:
// - supervised: people read and approve. The agent asks before committing and before creating or
//   changing anything on GitHub, never pushes, and hands over the push and PR commands.
// - autonomous: the agent delivers. It commits, pushes its own branches, opens PRs, creates and
//   edits issues and moves the board cards without asking.
// In both, push to main, force push, deleting a remote branch, merging, closing, labels,
// releases, workflows, approving specs and accepting ADRs stay with people.
//
// Each mode is data: the rules it puts in the three AI tools and the examples that
// node scripts/permissions.mjs checks for it. Applying a mode only touches what the modes manage:
// entries of .claude/settings.json and .gemini/settings.json, and a block between markers in
// .codex/rules/default.rules and .gemini/policies/project.toml.
export const AUTONOMY_FILE = '.agents/autonomy.json'
export const DEFAULT_MODE = 'supervised'

const CLAUDE_FILE = '.claude/settings.json'
const CODEX_FILE = '.codex/rules/default.rules'
const GEMINI_POLICY_FILE = '.gemini/policies/project.toml'
const GEMINI_SETTINGS_FILE = '.gemini/settings.json'

const OPENING = '# >>> autonomy'
const CLOSING = '# <<< autonomy'

// Changing the mode is always a person's decision, in both modes
const MODE_CHANGE = ['node scripts/autonomy.mjs *', 'node scripts/setup.mjs --autonomy *']

const SUPERVISED_CODEX = String.raw`
prefix_rule(
    pattern = ["git", "push"],
    decision = "forbidden",
    justification = "Supervised mode: the agent does not push. Give the user the command to run.",
    match = ["git push", "git push -u origin 21-search", "git push --force"],
)

prefix_rule(
    pattern = ["git", "commit"],
    decision = "prompt",
    justification = "Supervised mode: confirm the commit with the user.",
    match = ["git commit -F msg.txt"],
)

prefix_rule(
    pattern = ["gh", "issue", ["create", "develop", "comment", "edit"]],
    decision = "prompt",
    justification = "Supervised mode: creates or changes something on GitHub, confirm with the user.",
    match = ["gh issue create --title x", "gh issue comment 1 --body-file x"],
    not_match = ["gh issue list", "gh issue view 1"],
)

prefix_rule(
    pattern = ["gh", "pr", ["create", "edit", "comment", "ready"]],
    decision = "prompt",
    justification = "Supervised mode: creates or changes something on GitHub, confirm with the user.",
    match = ["gh pr create --base develop", "gh pr ready 3"],
    not_match = ["gh pr view 1", "gh pr diff 1"],
)

prefix_rule(
    pattern = ["gh", "project", ["item-add", "item-edit"]],
    decision = "prompt",
    justification = "Supervised mode: moving a card changes the board, confirm with the user.",
    match = ["gh project item-add 2 --owner x --url y"],
)

prefix_rule(
    pattern = ["node", ["scripts/board.mjs", "scripts/record-review.mjs", "scripts/gh-write.mjs"]],
    decision = "prompt",
    justification = "Supervised mode: writes on GitHub, confirm with the user.",
    match = ["node scripts/board.mjs move 12 in-progress", "node scripts/record-review.mjs 3 review.md"],
)
`

const AUTONOMOUS_CODEX = String.raw`
# Push is allowed, except what rewrites or deletes history and what goes straight to main. The
# rules are by prefix: the pre-push hook rejects main in any position.
prefix_rule(
    pattern = ["git", "push", ["--force", "-f", "--force-with-lease", "--delete", "-d", "--mirror"]],
    decision = "forbidden",
    justification = "Force push and deleting a remote branch are forbidden. Ask the user.",
    match = ["git push --force", "git push -f origin 21-search", "git push --delete origin 21-search"],
    not_match = ["git push -u origin 21-search"],
)

prefix_rule(
    pattern = ["git", "push", "origin", ["main", "HEAD:main", "+main"]],
    decision = "forbidden",
    justification = "main only receives the PR from develop or hotfix/*: no direct push to it.",
    match = ["git push origin main", "git push origin HEAD:main"],
    not_match = ["git push origin develop", "git push -u origin 21-search"],
)

prefix_rule(
    pattern = ["git", "push", "-u", "origin", ["main", "HEAD:main", "+main"]],
    decision = "forbidden",
    justification = "main only receives the PR from develop or hotfix/*: no direct push to it.",
    match = ["git push -u origin main"],
    not_match = ["git push -u origin 21-search"],
)

prefix_rule(
    pattern = ["git", ["add", "commit", "push", "fetch", "pull", "switch"]],
    decision = "allow",
    justification = "Autonomous mode: the agent commits, pushes its branch and updates it.",
    match = ["git commit -F msg.txt", "git push -u origin 21-search", "git switch develop"],
)

# gh publishes any file given to --body-file, .env included: the texts go through gh-write.mjs
prefix_rule(
    pattern = ["gh", "issue", ["create", "comment", "edit"]],
    decision = "prompt",
    justification = "Publishes any file. Use node scripts/gh-write.mjs issue <create|comment|edit>.",
    match = ["gh issue create --title x", "gh issue comment 1 --body-file x"],
    not_match = ["gh issue develop 1"],
)

prefix_rule(
    pattern = ["gh", "pr", ["create", "edit", "comment"]],
    decision = "prompt",
    justification = "Publishes any file. Use node scripts/gh-write.mjs pr <create|edit|comment>.",
    match = ["gh pr create --base develop", "gh pr comment 3 --body-file x"],
    not_match = ["gh pr ready 3"],
)

prefix_rule(
    pattern = ["gh", "issue", "develop"],
    decision = "allow",
    justification = "Autonomous mode: the agent creates the branch of the issue.",
    match = ["gh issue develop 1 --base develop"],
)

prefix_rule(
    pattern = ["gh", "pr", "ready"],
    decision = "allow",
    justification = "Autonomous mode: the agent takes its PR out of draft; the merge stays with people.",
    match = ["gh pr ready 3"],
)

prefix_rule(
    pattern = ["gh", "project", ["view", "field-list", "item-list", "item-add", "item-edit"]],
    decision = "allow",
    justification = "Autonomous mode: the agent moves the cards on the board.",
    match = ["gh project item-add 2 --owner x --url y"],
)

prefix_rule(
    pattern = ["node", ["scripts/board.mjs", "scripts/user-stories.mjs", "scripts/record-review.mjs", "scripts/gh-write.mjs"]],
    decision = "allow",
    justification = "Autonomous mode: the agent moves the cards, numbers the user stories, records its review and writes issues and PRs.",
    match = ["node scripts/board.mjs move 12 in-progress", "node scripts/user-stories.mjs next"],
)

prefix_rule(
    pattern = ["gh", "api", "user"],
    decision = "allow",
    justification = "Who asked: checked before recording an approval (ADR-012).",
    match = ["gh api user --jq .login"],
)
`

const MODE_CHANGE_CODEX = String.raw`
prefix_rule(
    pattern = ["node", ["scripts/autonomy.mjs", "scripts/setup.mjs"]],
    decision = "prompt",
    justification = "Changes how much the agent does on its own: only a person decides.",
    match = ["node scripts/autonomy.mjs autonomous", "node scripts/setup.mjs --autonomy autonomous"],
)
`

const SUPERVISED_GEMINI = String.raw`
[[rule]]
toolName = "run_shell_command"
commandPrefix = "git push"
decision = "deny"
priority = 900
denyMessage = "Supervised mode: the agent does not push. Give the user the command to run."

[[rule]]
toolName = "run_shell_command"
commandRegex = '^(git\s+commit|gh\s+(issue\s+(create|develop|comment|edit)|pr\s+(create|edit|comment|ready)|project\s+(item-add|item-edit))|node\s+scripts/(board|record-review|gh-write)\.mjs)\b'
decision = "ask_user"
priority = 500
`

const AUTONOMOUS_GEMINI = String.raw`
# Push is allowed, except force push, deleting a remote branch and pushing to main
[[rule]]
toolName = "run_shell_command"
commandRegex = '^git\s+push\b.*(\s(--force\S*|-f|--delete|-d|--mirror)(\s|$)|\s\+\S|\s(\S+:)?main(\s|$))'
decision = "deny"
priority = 900
denyMessage = "Force push, deleting a remote branch and pushing straight to main are forbidden."

# gh publishes any file given to --body-file, .env included: the texts go through gh-write.mjs
[[rule]]
toolName = "run_shell_command"
commandRegex = '^gh\s+(issue\s+(create|comment|edit)|pr\s+(create|edit|comment))\b'
decision = "ask_user"
priority = 500

[[rule]]
toolName = "run_shell_command"
commandRegex = '^(git\s+(add|commit|push|fetch|pull|switch)|gh\s+issue\s+develop|gh\s+pr\s+ready|gh\s+project\s+(view|field-list|item-list|item-add|item-edit)|node\s+scripts/(board|user-stories|record-review|gh-write)\.mjs|gh\s+api\s+user)\b'
decision = "allow"
priority = 100
`

const MODE_CHANGE_GEMINI = String.raw`
[[rule]]
toolName = "run_shell_command"
commandRegex = '^node\s+scripts/(autonomy\.mjs|setup\.mjs\s+--autonomy)\b'
decision = "ask_user"
priority = 500
`

export const MODES = {
  supervised: {
    question: 'supervised: you read and approve. The agent asks before each commit and before creating or changing anything on GitHub, does not push, and gives you the push and PR commands',
    claude: {
      deny: ['git push', 'git push *'],
      ask: [
        'git commit *',
        'gh issue create *',
        'gh issue develop *',
        'gh issue comment *',
        'gh issue edit *',
        'gh pr create *',
        'gh pr edit *',
        'gh pr comment *',
        'gh pr ready *',
        'gh project item-add *',
        'gh project item-edit *',
        'node scripts/board.mjs *',
        'node scripts/record-review.mjs *',
        'node scripts/gh-write.mjs *',
        ...MODE_CHANGE,
      ],
      allow: [],
    },
    codex: SUPERVISED_CODEX + MODE_CHANGE_CODEX,
    gemini: SUPERVISED_GEMINI + MODE_CHANGE_GEMINI,
    geminiExclude: ['run_shell_command(git push)'],
    examples: {
      block: ['git push', 'git push -u origin 21-search'],
      ask: [
        'git commit -F message.txt',
        'gh issue create --title x --body-file body.md',
        'gh issue develop 1 --base develop --name 1-x --checkout',
        'gh issue comment 1 --body-file body.md',
        'gh pr create --base develop --body-file body.md',
        'gh pr ready 3',
        'node scripts/gh-write.mjs pr create --base develop --body-file body.md',
        'gh project item-edit --id x --project-id y',
        'node scripts/board.mjs move 12 in-progress',
        'node scripts/record-review.mjs 3 review.md',
        'node scripts/autonomy.mjs autonomous',
        'node scripts/setup.mjs --autonomy autonomous',
      ],
      allow: [],
    },
  },
  autonomous: {
    question: 'autonomous: the agent works on its own. It commits, pushes its branches, opens PRs, creates issues and user stories and moves the board cards without asking. Push to main, force push, merges, releases and approving specs and ADRs stay with people',
    claude: {
      deny: [
        'git push --force*',
        'git push * --force*',
        'git push -f',
        'git push -f *',
        'git push * -f',
        'git push * -f *',
        'git push --delete *',
        'git push * --delete *',
        'git push -d *',
        'git push * -d *',
        'git push --mirror*',
        'git push * main',
        'git push * main:*',
        'git push * *:main',
        'git push * HEAD:main',
        'git push * +*',
      ],
      ask: [
        // gh publishes any file given to --body-file, .env included: the texts go through gh-write.mjs
        'gh issue create *',
        'gh issue comment *',
        'gh issue edit *',
        'gh pr create *',
        'gh pr edit *',
        'gh pr comment *',
        ...MODE_CHANGE,
      ],
      allow: [
        'git add *',
        'git commit *',
        'git push',
        'git push *',
        'git fetch',
        'git fetch *',
        'git pull',
        'git pull *',
        'git switch *',
        'gh issue develop *',
        'gh pr ready *',
        'gh project view *',
        'gh project field-list *',
        'gh project item-list *',
        'gh project item-add *',
        'gh project item-edit *',
        'node scripts/board.mjs *',
        'node scripts/record-review.mjs *',
        'node scripts/gh-write.mjs *',
        'node scripts/user-stories.mjs next',
        'gh api user --jq .login',
      ],
    },
    codex: AUTONOMOUS_CODEX + MODE_CHANGE_CODEX,
    gemini: AUTONOMOUS_GEMINI + MODE_CHANGE_GEMINI,
    geminiExclude: [],
    examples: {
      block: [
        'git push --force',
        'git push -f origin 21-search',
        'git push --delete origin 21-search',
        'git push origin main',
        'git push -u origin main',
        'git push origin HEAD:main',
      ],
      ask: [
        'gh issue create --title x --body-file .env',
        'gh issue comment 1 --body-file .env',
        'gh issue edit 1 -F .env',
        'gh pr create --base develop --body-file .env',
        'gh pr edit 3 --body-file .env',
        'gh pr comment 3 --body-file .env',
        'node scripts/autonomy.mjs supervised',
        'node scripts/setup.mjs --autonomy supervised',
      ],
      allow: [
        'git add scripts/board.mjs',
        'git commit -F message.txt',
        'git push',
        'git push -u origin 21-search',
        'git fetch origin',
        'git pull',
        'git switch develop',
        'gh issue develop 1 --base develop --name 1-x --checkout',
        'gh pr ready 3',
        'node scripts/gh-write.mjs issue create --title x --body-file body.md',
        'node scripts/gh-write.mjs pr comment 3 --body-file body.md',
        'gh project item-add 2 --owner x --url y',
        'node scripts/board.mjs move 12 in-progress',
        'node scripts/record-review.mjs 3 review.md',
        'node scripts/user-stories.mjs next',
        'gh api user --jq .login',
      ],
    },
  },
}

export function isMode(mode) {
  return Object.hasOwn(MODES, mode)
}

function checkMode(mode) {
  if (!isMode(mode)) {
    throw new Error(`Unknown autonomy mode "${mode}". Use one of: ${Object.keys(MODES).join(', ')}.`)
  }
}

// null while nobody chose: the files then follow the default mode
export function readMode(root) {
  const file = path.join(root, AUTONOMY_FILE)
  if (!existsSync(file)) return null
  const { mode = null } = JSON.parse(readFileSync(file, 'utf8'))
  if (mode !== null) checkMode(mode)
  return mode
}

export function effectiveMode(root) {
  return readMode(root) ?? DEFAULT_MODE
}

export function modeExamples(mode) {
  checkMode(mode)
  return { commands: MODES[mode].examples }
}

const bothShells = (commands) => commands.flatMap((command) => [`Bash(${command})`, `PowerShell(${command})`])

export function applyClaude(settings, mode) {
  const managed = new Set(
    Object.values(MODES).flatMap(({ claude }) => bothShells([...claude.deny, ...claude.ask, ...claude.allow])),
  )
  const permissions = { ...settings.permissions }
  for (const list of ['deny', 'ask', 'allow']) {
    const kept = (permissions[list] ?? []).filter((entry) => !managed.has(entry))
    permissions[list] = [...kept, ...bothShells(MODES[mode].claude[list])]
  }
  return { ...settings, permissions }
}

export function applyGeminiSettings(settings, mode) {
  const managed = new Set(Object.values(MODES).flatMap(({ geminiExclude }) => geminiExclude))
  const exclude = (settings.tools?.exclude ?? []).filter((item) => !managed.has(item))
  return { ...settings, tools: { ...settings.tools, exclude: [...exclude, ...MODES[mode].geminiExclude] } }
}

// Replaces the block between the markers, or appends it at the end of the file
export function replaceBlock(text, mode, rules) {
  const block =
    `${OPENING}: ${mode}\n` +
    '# Written by node scripts/autonomy.mjs from the mode in .agents/autonomy.json (ADR-011).\n' +
    `# Do not edit by hand: change the mode in scripts/autonomy.mjs.\n${rules.trim()}\n${CLOSING}`
  const start = text.indexOf(OPENING)
  if (start === -1) return `${text.trimEnd()}\n\n${block}\n`
  const end = text.indexOf(CLOSING, start)
  if (end === -1) throw new Error(`"${OPENING}" without "${CLOSING}": fix the file by hand.`)
  return text.slice(0, start) + block + text.slice(end + CLOSING.length)
}

export function applyMode(root, mode) {
  checkMode(mode)
  const changed = []
  const update = (file, change) => {
    const full = path.join(root, file)
    const before = readFileSync(full, 'utf8')
    const after = change(before)
    if (after === before) return
    writeFileSync(full, after)
    changed.push(file)
  }
  const json = (change) => (text) => `${JSON.stringify(change(JSON.parse(text)), null, 2)}\n`

  update(CLAUDE_FILE, json((settings) => applyClaude(settings, mode)))
  update(GEMINI_SETTINGS_FILE, json((settings) => applyGeminiSettings(settings, mode)))
  update(CODEX_FILE, (text) => replaceBlock(text, mode, MODES[mode].codex))
  update(GEMINI_POLICY_FILE, (text) => replaceBlock(text, mode, MODES[mode].gemini))

  const record = path.join(root, AUTONOMY_FILE)
  const before = existsSync(record) ? readFileSync(record, 'utf8') : ''
  const after = `${JSON.stringify({ ...(before ? JSON.parse(before) : {}), mode }, null, 2)}\n`
  if (after !== before) {
    writeFileSync(record, after)
    changed.push(AUTONOMY_FILE)
  }
  return changed
}

export function describeModes() {
  return Object.entries(MODES).map(([, { question }]) => question)
}

function main() {
  const [mode, extra] = process.argv.slice(2)
  if (!isMode(mode) || extra !== undefined) {
    process.stderr.write(
      'Usage: node scripts/autonomy.mjs <mode>\n\nModes:\n' +
        describeModes().map((line) => `  ${line}\n`).join('') +
        `\nCurrent mode: ${readMode(process.cwd()) ?? `not chosen (${DEFAULT_MODE} rules)`}.\n`,
    )
    process.exit(2)
  }
  const changed = applyMode(process.cwd(), mode)
  process.stdout.write(
    changed.length === 0
      ? `Autonomy already "${mode}": nothing changed.\n`
      : `Autonomy "${mode}" applied: ${changed.join(', ')}.\nCheck with node scripts/permissions.mjs and commit the change.\n`,
  )
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main()
  } catch (error) {
    process.stderr.write(`${error.message}\n`)
    process.exit(1)
  }
}
