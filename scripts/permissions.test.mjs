import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { describe, it } from 'node:test'

import { applyClaude, MODES } from './autonomy.mjs'
import {
  checkPermissions,
  claudeDecision,
  codexDecision,
  geminiDecision,
  globToRegex,
  listExamples,
  readCodexRules,
  readExamples,
  readSettings,
} from './permissions.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const repositoryExamples = readExamples(ROOT)

describe('globToRegex', () => {
  for (const [glob, filePath, expected] of [
    ['.env', '.env', true],
    ['.env', 'apps/.env', false],
    ['**/.env', 'apps/web/.env', true],
    ['**/.env', '.env', true],
    ['*.pem', 'certs/a.pem', false],
    ['**/*.pem', 'certs/a.pem', true],
    ['logs', 'logs/app.log', true],
    ['logs/**', 'logs/2026/app.log', true],
    ['.env.*.local', '.env.development.local', true],
  ]) {
    it(`"${glob}" ${expected ? 'matches' : 'does not match'} "${filePath}"`, () => {
      // Act
      const matches = globToRegex(glob).test(filePath)

      // Assert
      assert.equal(matches, expected)
    })
  }
})

describe('claudeDecision', () => {
  const settings = {
    permissions: {
      deny: ['Bash(git push *)', 'Bash(git push)', 'Read(./**/.env)'],
      ask: ['Bash(git commit *)', 'Bash(git push --dry-run)'],
      allow: ['Bash(git status)', 'Bash(git *)'],
    },
  }

  for (const [kind, value, expected] of [
    ['command', 'git push origin main', 'block'],
    ['command', 'git push', 'block'],
    ['command', 'git push --dry-run', 'block'],
    ['command', 'git commit -m x', 'ask'],
    ['command', 'git status', 'allow'],
    ['command', 'npm test', 'ask'],
    ['file', 'apps/.env', 'block'],
    ['file', '.env.example', 'allow'],
  ]) {
    it(`${kind} "${value}" → ${expected}`, () => {
      // Act
      const decision = claudeDecision(settings, { kind, value })

      // Assert
      assert.equal(decision, expected)
    })
  }
})

describe('readCodexRules and codexDecision', () => {
  const text = [
    '# prefix_rule(pattern = ["commented"], decision = "allow")',
    'prefix_rule(',
    '    pattern = ["rm", ["-rf", "-r"]],',
    '    decision = "forbidden",',
    '    justification = "No. Use [this]",',
    ')',
    'prefix_rule(pattern = ["gh", "pr", ["view", "diff"],], decision = "allow")',
    'prefix_rule(pattern = ["gh"], decision = "prompt")',
  ].join('\n')
  const codex = { rules: readCodexRules(text), filesystem: { '**/.env': 'deny' } }

  it('reads only rules outside comments, with alternatives and a trailing comma', () => {
    // Assert
    assert.deepEqual(codex.rules, [
      { pattern: ['rm', ['-rf', '-r']], decision: 'forbidden' },
      { pattern: ['gh', 'pr', ['view', 'diff']], decision: 'allow' },
      { pattern: ['gh'], decision: 'prompt' },
    ])
  })

  for (const [kind, value, expected] of [
    ['command', 'rm -r tmp', 'block'],
    ['command', 'gh pr view 3', 'ask'],
    ['command', 'ls', 'unset'],
    ['file', 'a/.env', 'block'],
    ['file', 'a/.env.example', 'allow'],
  ]) {
    it(`${kind} "${value}" → ${expected} (the strictest wins)`, () => {
      // Act
      const decision = codexDecision(codex, { kind, value })

      // Assert
      assert.equal(decision, expected)
    })
  }
})

describe('geminiDecision', () => {
  const gemini = {
    settings: { tools: { exclude: ['run_shell_command(git push)'] } },
    ignored: ['logs/', '*.pem'],
    policy: {
      rule: [
        { toolName: 'run_shell_command', commandPrefix: 'gh', decision: 'ask_user', priority: 500 },
        {
          toolName: 'run_shell_command',
          commandRegex: '^gh\\s+pr\\s+view',
          decision: 'allow',
          priority: 100,
        },
        {
          toolName: ['read_file'],
          argsPattern: '"([^"]*/)?\\.env(?!\\.example)[^"/]*"',
          decision: 'deny',
          priority: 900,
        },
      ],
    },
  }

  for (const [kind, value, expected] of [
    ['command', 'git push origin main', 'block'],
    ['command', 'gh pr view 3', 'ask'],
    ['command', 'ghost', 'ask'],
    ['file', 'apps/.env', 'block'],
    ['file', 'certs/a.pem', 'block'],
    ['file', 'logs/app.log', 'block'],
    ['file', '.env.example', 'allow'],
  ]) {
    it(`${kind} "${value}" → ${expected} (the highest priority wins)`, () => {
      // Act
      const decision = geminiDecision(gemini, { kind, value })

      // Assert
      assert.equal(decision, expected)
    })
  }
})

describe('listExamples', () => {
  it('rejects an unknown decision', () => {
    // Act
    const list = () => listExamples({ commands: { permit: ['ls'] } })

    // Assert
    assert.throws(list, /Unknown decision/)
  })

  it('rejects "ask" for files', () => {
    // Act
    const list = () => listExamples({ files: { ask: ['a.txt'] } })

    // Assert
    assert.throws(list, /Files only accept/)
  })
})

describe('checkPermissions', () => {
  it('the repository settings make the expected decision in every example', () => {
    // Act
    const mismatches = checkPermissions(readSettings(ROOT), repositoryExamples)

    // Assert
    assert.deepEqual(mismatches, [])
  })

  // The project chooses the mode, so the test cannot depend on the one in the repository
  for (const mode of Object.keys(MODES)) {
    it(`points to the tool that differs when a permission changes in only one (${mode})`, () => {
      // Arrange
      const settings = readSettings(ROOT)
      settings.claude = applyClaude(settings.claude, mode)
      const withoutGitPush = (entries) => entries.filter((entry) => !entry.startsWith('Bash(git push'))
      const { permissions } = settings.claude
      permissions.deny = withoutGitPush(permissions.deny)
      permissions.allow = withoutGitPush(permissions.allow)
      const examples = { commands: { block: ['git push origin main'] } }

      // Act
      const [mismatch] = checkPermissions(settings, examples)

      // Assert
      assert.deepEqual(mismatch.decisions, {
        'Claude Code (Bash)': 'ask',
        Codex: 'block',
        'Gemini CLI': 'block',
        'Claude Code (PowerShell)': 'block',
      })
    })
  }
})
