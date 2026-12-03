import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { readToml } from './toml.mjs'

describe('readToml', () => {
  it('reads bare keys, tables with a quoted key and comments', () => {
    // Arrange
    const text = [
      '# comment',
      'project_doc_max_bytes = 65536 # limit',
      'default_permissions = "project"',
      '[permissions.project.filesystem.":workspace_roots"]',
      '".env" = "deny"',
      '"**/*.pem" = "deny"',
    ].join('\n')

    // Act
    const toml = readToml(text)

    // Assert
    assert.deepEqual(toml, {
      project_doc_max_bytes: 65536,
      default_permissions: 'project',
      permissions: {
        project: { filesystem: { ':workspace_roots': { '.env': 'deny', '**/*.pem': 'deny' } } },
      },
    })
  })

  it('reads arrays of tables, literal strings with backslashes and lists of strings', () => {
    // Arrange
    const text = [
      '[[rule]]',
      'toolName = ["read_file", "write_file"]',
      String.raw`commandRegex = '^rm\s+-r'`,
      'priority = 900',
      '',
      '[[rule]]',
      'commandPrefix = "git push"',
      'enabled = true',
    ].join('\n')

    // Act
    const toml = readToml(text)

    // Assert
    assert.deepEqual(toml.rule, [
      { toolName: ['read_file', 'write_file'], commandRegex: String.raw`^rm\s+-r`, priority: 900 },
      { commandPrefix: 'git push', enabled: true },
    ])
  })

  it('reads the version from pyproject.toml', () => {
    // Arrange
    const text = '[project]\nname = "api"\nversion = "1.4.0"\n\n[tool.poetry]\nversion = "0.0.0"\n'

    // Act
    const toml = readToml(text)

    // Assert
    assert.equal(toml.project.version, '1.4.0')
  })

  it('reports the line of an unsupported syntax', () => {
    // Arrange
    const text = 'name = "a"\nvalue = { a = 1 }\n'

    // Act
    const read = () => readToml(text)

    // Assert
    assert.throws(read, /line 2/)
  })
})
