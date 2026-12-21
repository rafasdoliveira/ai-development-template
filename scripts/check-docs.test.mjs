import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, it } from 'node:test'

import { checkDocs, isRepositoryPath } from './check-docs.mjs'

let root

function write(relative, content) {
  mkdirSync(path.join(root, path.dirname(relative)), { recursive: true })
  writeFileSync(path.join(root, relative), content)
}

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), 'check-docs-'))
  write('scripts/labels.mjs', '')
  write('docs/adr/README.md', '# ADRs')
})

afterEach(() => {
  rmSync(root, { recursive: true, force: true })
})

describe('isRepositoryPath', () => {
  const roots = new Set(['scripts', 'docs', '.github'])

  for (const [text, expected] of [
    ['scripts/labels.mjs', true],
    ['.github/workflows/ci.yml', true],
    ['src/features/x.ts', false],
    ['docs/specs/SPEC-NNN-<slug>.md', false],
    ['docs/*.md', false],
    ['AGENTS.md', false],
    ['docs/node_modules/next/dist/docs/', false],
    ['https://github.com/a/b', false],
    ['../another-repository/x', false],
  ]) {
    it(`"${text}" is ${expected ? '' : 'not '}checked`, () => {
      // Act
      const result = isRepositoryPath(text, roots)

      // Assert
      assert.equal(result, expected)
    })
  }
})

describe('checkDocs', () => {
  it('accepts paths in backticks and links that exist', () => {
    // Arrange
    write('AGENTS.md', 'See `scripts/labels.mjs`, and [ADRs](docs/adr/README.md#index).')

    // Act
    const broken = checkDocs(root)

    // Assert
    assert.deepEqual(broken, [])
  })

  it('reports a path in backticks and a relative link that do not exist', () => {
    // Arrange
    write('docs/README.md', 'Run `scripts/deleted.mjs`. See [ADR](adr/ADR-001-x.md).')

    // Act
    const broken = checkDocs(root)

    // Assert
    assert.deepEqual(broken, [
      { document: 'docs/README.md', path: 'scripts/deleted.mjs' },
      { document: 'docs/README.md', path: 'adr/ADR-001-x.md' },
    ])
  })

  it('ignores HTML comments and code blocks', () => {
    // Arrange
    write(
      'AGENTS.md',
      '<!-- FILL IN: `scripts/future.mjs` -->\n\n```bash\nnode scripts/other.mjs `scripts/x.mjs`\n```\n',
    )

    // Act
    const broken = checkDocs(root)

    // Assert
    assert.deepEqual(broken, [])
  })

  it('reports nothing in this repository documentation', () => {
    // Act
    const broken = checkDocs(fileURLToPath(new URL('..', import.meta.url)))

    // Assert
    assert.deepEqual(broken, [])
  })
})
