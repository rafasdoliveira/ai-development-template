import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, it } from 'node:test'

import { conferirDocs, ehCaminhoDoRepositorio } from './conferir-docs.mjs'

let raiz

function escrever(relativo, conteudo) {
  mkdirSync(path.join(raiz, path.dirname(relativo)), { recursive: true })
  writeFileSync(path.join(raiz, relativo), conteudo)
}

beforeEach(() => {
  raiz = mkdtempSync(path.join(tmpdir(), 'conferir-docs-'))
  escrever('scripts/labels.mjs', '')
  escrever('docs/adr/README.md', '# ADRs')
})

afterEach(() => {
  rmSync(raiz, { recursive: true, force: true })
})

describe('ehCaminhoDoRepositorio', () => {
  const raizes = new Set(['scripts', 'docs', '.github'])

  for (const [texto, esperado] of [
    ['scripts/labels.mjs', true],
    ['.github/workflows/ci.yml', true],
    ['src/features/x.ts', false],
    ['docs/specs/SPEC-NNN-<slug>.md', false],
    ['docs/*.md', false],
    ['AGENTS.md', false],
    ['https://github.com/a/b', false],
    ['../outro-repositorio/x', false],
  ]) {
    it(`"${texto}" ${esperado ? 'é' : 'não é'} conferido`, () => {
      // Act
      const resultado = ehCaminhoDoRepositorio(texto, raizes)

      // Assert
      assert.equal(resultado, esperado)
    })
  }
})

describe('conferirDocs', () => {
  it('aceita caminhos entre crases e links que existem', () => {
    // Arrange
    escrever('AGENTS.md', 'Veja `scripts/labels.mjs`, e [ADRs](docs/adr/README.md#indice).')

    // Act
    const quebradas = conferirDocs(raiz)

    // Assert
    assert.deepEqual(quebradas, [])
  })

  it('aponta caminho entre crases e link relativo que não existem', () => {
    // Arrange
    escrever('docs/README.md', 'Rode `scripts/apagado.mjs`. Ver [ADR](adr/ADR-001-x.md).')

    // Act
    const quebradas = conferirDocs(raiz)

    // Assert
    assert.deepEqual(quebradas, [
      { documento: 'docs/README.md', caminho: 'scripts/apagado.mjs' },
      { documento: 'docs/README.md', caminho: 'adr/ADR-001-x.md' },
    ])
  })

  it('ignora comentários HTML e blocos de código', () => {
    // Arrange
    escrever(
      'AGENTS.md',
      '<!-- PREENCHER: `scripts/futuro.mjs` -->\n\n```bash\nnode scripts/outro.mjs `scripts/x.mjs`\n```\n',
    )

    // Act
    const quebradas = conferirDocs(raiz)

    // Assert
    assert.deepEqual(quebradas, [])
  })

  it('não acusa nada na documentação deste repositório', () => {
    // Act
    const quebradas = conferirDocs(fileURLToPath(new URL('..', import.meta.url)))

    // Assert
    assert.deepEqual(quebradas, [])
  })
})
