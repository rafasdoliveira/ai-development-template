import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { effectiveMode, modeExamples } from './autonomy.mjs'
import { readToml } from './toml.mjs'

// Checks that Claude Code, Codex and Gemini CLI make the same decision for the examples in
// .agents/permissions.json (ADR-006). Each tool keeps its own file; this script only reads the
// three and simulates each one's decision.
export const EXAMPLES_FILE = '.agents/permissions.json'
export const DECISIONS = ['block', 'ask', 'allow']

const ORDER = { block: 3, ask: 2, allow: 1 }
const strictest = (decisions) =>
  decisions.reduce((current, next) => (ORDER[next] > ORDER[current] ? next : current))

const escapeRegex = (text) => text.replaceAll(/[.+?^${}()|[\]\\]/g, '\\$&')

// Glob of a path relative to the root: ** crosses folders, * and ? do not
export function globToRegex(glob) {
  let regex = ''
  for (let i = 0; i < glob.length; i++) {
    if (glob.startsWith('**/', i)) {
      regex += '(?:.*/)?'
      i += 2
    } else if (glob.startsWith('**', i)) {
      regex += '.*'
      i += 1
    } else if (glob[i] === '*') regex += '[^/]*'
    else if (glob[i] === '?') regex += '[^/]'
    else regex += escapeRegex(glob[i])
  }
  // The pattern matches the path itself or a folder above it (logs matches logs/app.log)
  return new RegExp(`^${regex}(?:/.*)?$`)
}

// ---------------------------------------------------------------- Claude Code

function claudeRule(entry) {
  const parts = /^(?<tool>\w+)\((?<specifier>.*)\)$/.exec(entry)?.groups
  if (!parts) return null
  const { tool, specifier } = parts
  if (tool === 'Read' || tool === 'Edit') {
    return { tool, matches: globToRegex(specifier.replace(/^\.\//, '')) }
  }
  const regex = specifier.split('*').map(escapeRegex).join('.*')
  return { tool, matches: new RegExp(`^${regex}$`) }
}

export function claudeDecision(settings, { kind, value, shell = 'Bash' }) {
  const tools = kind === 'command' ? [shell] : ['Read']
  const found = []
  for (const [list, decision] of [
    ['deny', 'block'],
    ['ask', 'ask'],
    ['allow', 'allow'],
  ]) {
    for (const entry of settings.permissions?.[list] ?? []) {
      const rule = claudeRule(entry)
      if (rule && tools.includes(rule.tool) && rule.matches.test(value)) found.push(decision)
    }
  }
  // Without a rule, Claude Code asks before running a command and reads project files
  if (found.length === 0) return kind === 'command' ? 'ask' : 'allow'
  return strictest(found)
}

// ---------------------------------------------------------------- Codex

function closingBracket(text, start) {
  let depth = 0
  let inString = false
  for (let i = start; i < text.length; i++) {
    const char = text[i]
    if (inString) {
      if (char === '\\') i++
      else if (char === '"') inString = false
    } else if (char === '"') inString = true
    else if (char === '[') depth++
    else if (char === ']' && --depth === 0) return i
  }
  throw new Error('Unclosed bracket in .codex/rules')
}

// The .rules file is Starlark; only each prefix_rule's pattern and decision matter here
export function readCodexRules(text) {
  const withoutComments = text
    .split('\n')
    .map((line) => (line.trimStart().startsWith('#') ? '' : line))
    .join('\n')
  const rules = []
  for (const block of withoutComments.split(/\bprefix_rule\(/).slice(1)) {
    const start = block.search(/\bpattern\s*=\s*\[/)
    const decision = /\bdecision\s*=\s*"(\w+)"/.exec(block)?.[1]
    if (start === -1 || !decision) continue
    const open = block.indexOf('[', start)
    const list = block.slice(open, closingBracket(block, open) + 1).replaceAll(/,(\s*\])/g, '$1')
    rules.push({ pattern: JSON.parse(list), decision })
  }
  return rules
}

const CODEX_DECISION = { forbidden: 'block', prompt: 'ask', allow: 'allow' }

export function codexDecision({ rules, filesystem }, { kind, value }) {
  if (kind === 'file') {
    const denied = Object.entries(filesystem).some(
      ([glob, access]) => access === 'deny' && globToRegex(glob).test(value),
    )
    return denied ? 'block' : 'allow'
  }
  const words = value.trim().split(/\s+/)
  const found = rules
    .filter(({ pattern }) =>
      pattern.every((expected, i) =>
        Array.isArray(expected) ? expected.includes(words[i]) : expected === words[i],
      ),
    )
    .map(({ decision }) => CODEX_DECISION[decision])
  // Without a rule, the decision depends on each person's approval mode: an explicit rule is required
  return found.length === 0 ? 'unset' : strictest(found)
}

// ---------------------------------------------------------------- Gemini CLI

const GEMINI_DECISION = { deny: 'block', ask_user: 'ask', allow: 'allow' }

function ignoredByGemini(lines, filePath) {
  return lines.some((line) => {
    const pattern = line.trim()
    if (pattern === '' || pattern.startsWith('#') || pattern.startsWith('!')) return false
    const noSlash = pattern.replace(/\/$/, '')
    // As in .gitignore: without a slash in the middle, the pattern applies in any folder
    return globToRegex(noSlash.includes('/') ? noSlash : `**/${noSlash}`).test(filePath)
  })
}

function geminiRuleMatches(rule, { kind, value }) {
  const tools = [rule.toolName].flat()
  if (kind === 'command') {
    if (!tools.includes('run_shell_command')) return false
    if (rule.commandPrefix !== undefined) {
      return value === rule.commandPrefix || value.startsWith(`${rule.commandPrefix} `)
    }
    if (rule.commandRegex !== undefined) return new RegExp(rule.commandRegex).test(value)
    return true
  }
  if (!tools.includes('read_file')) return false
  if (rule.argsPattern === undefined) return true
  return new RegExp(rule.argsPattern).test(JSON.stringify({ file_path: value }))
}

export function geminiDecision({ policy, settings, ignored }, example) {
  const { kind, value } = example
  if (kind === 'file' && ignoredByGemini(ignored, value)) return 'block'
  if (kind === 'command') {
    const excluded = (settings.tools?.exclude ?? [])
      .map((item) => /^run_shell_command\((.+)\)$/.exec(item)?.[1])
      .filter(Boolean)
    if (excluded.some((prefix) => value === prefix || value.startsWith(`${prefix} `))) {
      return 'block'
    }
  }
  const rules = (policy.rule ?? []).filter((rule) => geminiRuleMatches(rule, example))
  if (rules.length === 0) return kind === 'command' ? 'ask' : 'allow'
  const priority = Math.max(...rules.map(({ priority = 0 }) => priority))
  return strictest(
    rules
      .filter((rule) => (rule.priority ?? 0) === priority)
      .map(({ decision }) => GEMINI_DECISION[decision]),
  )
}

// ---------------------------------------------------------------- Check

export function readSettings(root) {
  const read = (file) => readFileSync(path.join(root, file), 'utf8')
  const readIfExists = (file) => (existsSync(path.join(root, file)) ? read(file) : '')
  const codex = readToml(read('.codex/config.toml'))
  const profile = codex.permissions?.[codex.default_permissions] ?? {}
  return {
    claude: JSON.parse(read('.claude/settings.json')),
    codex: {
      rules: readCodexRules(read('.codex/rules/default.rules')),
      filesystem: profile.filesystem?.[':workspace_roots'] ?? {},
    },
    gemini: {
      policy: readToml(read('.gemini/policies/project.toml')),
      settings: JSON.parse(read('.gemini/settings.json')),
      ignored: readIfExists('.geminiignore').split(/\r?\n/),
    },
  }
}

export function listExamples(examples) {
  const list = []
  for (const [kind, key] of [
    ['command', 'commands'],
    ['file', 'files'],
  ]) {
    for (const [expected, values] of Object.entries(examples[key] ?? {})) {
      if (!DECISIONS.includes(expected)) {
        throw new Error(`Unknown decision in ${key}: "${expected}" (use ${DECISIONS.join(', ')})`)
      }
      if (kind === 'file' && expected === 'ask') {
        throw new Error('Files only accept "block" or "allow"')
      }
      for (const value of values) list.push({ kind, value, expected })
    }
  }
  return list
}

export function checkPermissions(settings, examples) {
  const mismatches = []
  for (const example of listExamples(examples)) {
    const decisions = {
      'Claude Code (Bash)': claudeDecision(settings.claude, { ...example, shell: 'Bash' }),
      'Codex': codexDecision(settings.codex, example),
      'Gemini CLI': geminiDecision(settings.gemini, example),
    }
    if (example.kind === 'command') {
      decisions['Claude Code (PowerShell)'] = claudeDecision(settings.claude, {
        ...example,
        shell: 'PowerShell',
      })
    }
    const wrong = Object.entries(decisions).filter(([, decision]) => decision !== example.expected)
    if (wrong.length > 0) mismatches.push({ ...example, decisions })
  }
  return mismatches
}

// The base examples plus the ones of the autonomy mode in use (ADR-011)
export function mergeExamples(base, extra) {
  const merged = structuredClone(base)
  for (const [key, decisions] of Object.entries(extra)) {
    merged[key] ??= {}
    for (const [decision, values] of Object.entries(decisions)) {
      merged[key][decision] = [...(merged[key][decision] ?? []), ...values]
    }
  }
  return merged
}

export function readExamples(root) {
  const base = JSON.parse(readFileSync(path.join(root, EXAMPLES_FILE), 'utf8'))
  return mergeExamples(base, modeExamples(effectiveMode(root)))
}

function main() {
  const root = process.cwd()
  const examples = readExamples(root)
  const mismatches = checkPermissions(readSettings(root), examples)
  const total = listExamples(examples).length

  if (mismatches.length === 0) {
    process.stdout.write(`Permissions match across the three tools (${total} examples).\n`)
    return
  }
  process.stderr.write(`${mismatches.length} of ${total} examples with a different decision:\n\n`)
  for (const { kind, value, expected, decisions } of mismatches) {
    process.stderr.write(`  ${kind} "${value}": expected ${expected}\n`)
    for (const [tool, decision] of Object.entries(decisions)) {
      process.stderr.write(`    ${decision === expected ? 'ok   ' : 'ERROR'} ${tool}: ${decision}\n`)
    }
  }
  process.stderr.write(
    '\nFix the file of the tool that differs (docs/agents/tools.md) or the example in ' +
      `${EXAMPLES_FILE}.\n`,
  )
  process.exit(1)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main()
