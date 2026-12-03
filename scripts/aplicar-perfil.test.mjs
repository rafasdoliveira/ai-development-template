import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, it } from 'node:test'

import {
  acrescentarBloco,
  aplicarPerfil,
  exemplosDoPerfil,
  listarPerfis,
  regrasDoClaude,
  regrasDoCodex,
  regrasDoGemini,
} from './aplicar-perfil.mjs'
import { conferirPermissoes, lerConfiguracoes, lerRegrasDoCodex } from './permissoes.mjs'
import { lerToml } from './toml.mjs'

const RAIZ = fileURLToPath(new URL('..', import.meta.url))
const ARQUIVOS_DO_TEMPLATE = [
  '.claude/settings.json',
  '.codex',
  '.gemini',
  '.geminiignore',
  '.agents/permissoes.json',
  '.gitignore',
  '.githooks',
  '.github',
  'perfis',
]

const perfil = {
  nome: 'teste',
  comandos: { bloquear: ['cargo publish'], perguntar: ['cargo  add'], liberar: ['cargo test'] },
  arquivosBloqueados: ['*.db'],
}

describe('geradores de regras', () => {
  it('gera as regras do Claude Code nos dois shells, com e sem argumentos', () => {
    // Act
    const regras = regrasDoClaude(perfil)

    // Assert
    assert.deepEqual(regras.ask, [
      'Bash(cargo add)',
      'Bash(cargo add *)',
      'PowerShell(cargo add)',
      'PowerShell(cargo add *)',
    ])
    assert.ok(regras.deny.includes('Read(./**/*.db)'))
    assert.ok(regras.deny.includes('Edit(./*.db)'))
  })

  it('gera regras do Codex que o próprio leitor de .rules entende', () => {
    // Act
    const regras = lerRegrasDoCodex(regrasDoCodex(perfil))

    // Assert
    assert.deepEqual(regras, [
      { padrao: ['cargo', 'publish'], decisao: 'forbidden' },
      { padrao: ['cargo', 'add'], decisao: 'prompt' },
      { padrao: ['cargo', 'test'], decisao: 'allow' },
    ])
  })

  it('gera regras do Gemini CLI com a prioridade de cada decisão', () => {
    // Act
    const { rule } = lerToml(regrasDoGemini(perfil))

    // Assert
    assert.deepEqual(
      rule.map(({ commandPrefix, decision, priority }) => [commandPrefix, decision, priority]),
      [
        ['cargo publish', 'deny', 900],
        ['cargo add', 'ask_user', 500],
        ['cargo test', 'allow', 100],
      ],
    )
  })

  it('gera um exemplo de cada comando e de cada arquivo bloqueado', () => {
    // Act
    const exemplos = exemplosDoPerfil(perfil)

    // Assert
    assert.deepEqual(exemplos, {
      comandos: { bloquear: ['cargo publish'], perguntar: ['cargo add'], liberar: ['cargo test'] },
      arquivos: { bloquear: ['exemplo.db', 'pasta/exemplo.db'] },
    })
  })
})

describe('acrescentarBloco', () => {
  it('acrescenta entre marcadores e não repete', () => {
    // Arrange
    const uma = acrescentarBloco('a\n', 'node', 'b')

    // Act
    const duas = acrescentarBloco(uma, 'node', 'b')

    // Assert
    assert.match(uma, /# >>> perfil: node .*\nb\n# <<< perfil: node\n$/)
    assert.equal(duas, null)
  })
})

describe('aplicarPerfil', () => {
  let raiz

  beforeEach(() => {
    raiz = mkdtempSync(path.join(tmpdir(), 'aplicar-perfil-'))
    for (const item of ARQUIVOS_DO_TEMPLATE) {
      cpSync(path.join(RAIZ, item), path.join(raiz, item), { recursive: true })
    }
  })

  afterEach(() => {
    rmSync(raiz, { recursive: true, force: true })
  })

  for (const nome of listarPerfis(RAIZ)) {
    it(`o perfil ${nome} deixa as permissões equivalentes e é idempotente`, () => {
      // Arrange
      aplicarPerfil(raiz, nome)
      const depoisDaPrimeira = readFileSync(path.join(raiz, '.claude/settings.json'), 'utf8')

      // Act
      const { relatorio } = aplicarPerfil(raiz, nome)

      // Assert
      const exemplos = JSON.parse(readFileSync(path.join(raiz, '.agents/permissoes.json'), 'utf8'))
      assert.deepEqual(conferirPermissoes(lerConfiguracoes(raiz), exemplos), [])
      assert.equal(readFileSync(path.join(raiz, '.claude/settings.json'), 'utf8'), depoisDaPrimeira)
      assert.ok(relatorio.every((linha) => !linha.endsWith('atualizado')))
    })
  }

  it('recusa perfil que não existe, listando os disponíveis', () => {
    // Act
    const aplicar = () => aplicarPerfil(raiz, 'cobol')

    // Assert
    assert.throws(aplicar, /Disponíveis: java, node, python/)
  })
})
