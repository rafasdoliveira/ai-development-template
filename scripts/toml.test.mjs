import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { lerToml } from './toml.mjs'

describe('lerToml', () => {
  it('lê chaves soltas, tabelas com chave entre aspas e comentários', () => {
    // Arrange
    const texto = [
      '# comentário',
      'project_doc_max_bytes = 65536 # limite',
      'default_permissions = "projeto"',
      '[permissions.projeto.filesystem.":workspace_roots"]',
      '".env" = "deny"',
      '"**/*.pem" = "deny"',
    ].join('\n')

    // Act
    const toml = lerToml(texto)

    // Assert
    assert.deepEqual(toml, {
      project_doc_max_bytes: 65536,
      default_permissions: 'projeto',
      permissions: {
        projeto: { filesystem: { ':workspace_roots': { '.env': 'deny', '**/*.pem': 'deny' } } },
      },
    })
  })

  it('lê listas de tabelas, strings literais com barra invertida e listas de strings', () => {
    // Arrange
    const texto = [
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
    const toml = lerToml(texto)

    // Assert
    assert.deepEqual(toml.rule, [
      { toolName: ['read_file', 'write_file'], commandRegex: String.raw`^rm\s+-r`, priority: 900 },
      { commandPrefix: 'git push', enabled: true },
    ])
  })

  it('lê a versão do pyproject.toml', () => {
    // Arrange
    const texto = '[project]\nname = "api"\nversion = "1.4.0"\n\n[tool.poetry]\nversion = "0.0.0"\n'

    // Act
    const toml = lerToml(texto)

    // Assert
    assert.equal(toml.project.version, '1.4.0')
  })

  it('diz a linha do erro em sintaxe que não suporta', () => {
    // Arrange
    const texto = 'nome = "a"\nvalor = { a = 1 }\n'

    // Act
    const ler = () => lerToml(texto)

    // Assert
    assert.throws(ler, /linha 2/)
  })
})
