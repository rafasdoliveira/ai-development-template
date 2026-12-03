import assert from 'node:assert/strict'
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, it } from 'node:test'

import { ALVO, ligarHooks, LINK, vincularSkills } from './configurar.mjs'

let raiz

beforeEach(() => {
  raiz = mkdtempSync(path.join(tmpdir(), 'configurar-'))
})

afterEach(() => {
  rmSync(raiz, { recursive: true, force: true })
})

function criarPastas() {
  mkdirSync(path.join(raiz, '.agents', 'skills'), { recursive: true })
  mkdirSync(path.join(raiz, '.claude'), { recursive: true })
}

describe('vincularSkills', () => {
  it('não faz nada sem as pastas', () => {
    // Act
    const resultado = vincularSkills(raiz)

    // Assert
    assert.equal(resultado.situacao, 'sem-pastas')
  })

  it('troca o arquivo de texto que o git traz no Windows pelo link', () => {
    // Arrange
    criarPastas()
    writeFileSync(path.join(raiz, LINK), ALVO)
    const criados = []

    // Act
    const resultado = vincularSkills(raiz, {
      git: () => '',
      criarLink: (link) => {
        criados.push(link)
        mkdirSync(link)
      },
    })

    // Assert
    assert.deepEqual([resultado.situacao, criados], ['corrigido', [path.join(raiz, LINK)]])
  })

  it('devolve o arquivo original quando não pode criar o link', () => {
    // Arrange
    criarPastas()
    writeFileSync(path.join(raiz, LINK), ALVO)

    // Act
    const resultado = vincularSkills(raiz, {
      git: () => '',
      criarLink: () => {
        throw new Error('EPERM')
      },
    })

    // Assert
    assert.equal(resultado.situacao, 'sem-permissao')
    assert.equal(readFileSync(path.join(raiz, LINK), 'utf8'), ALVO)
  })

  it('não mexe em .claude/skills que não é o link esperado', () => {
    // Arrange
    criarPastas()
    mkdirSync(path.join(raiz, LINK))

    // Act
    const resultado = vincularSkills(raiz, { git: () => '', criarLink: () => {} })

    // Assert
    assert.equal(resultado.situacao, 'desconhecido')
    assert.equal(lstatSync(path.join(raiz, LINK)).isDirectory(), true)
  })
})

describe('ligarHooks', () => {
  it('liga o core.hooksPath quando não há nenhum', () => {
    // Arrange
    mkdirSync(path.join(raiz, '.githooks'))
    const chamadas = []
    const git = (_raiz, ...argumentos) => {
      chamadas.push(argumentos.join(' '))
      if (argumentos[1] === '--get') throw new Error('sem valor')
      return ''
    }

    // Act
    const resultado = ligarHooks(raiz, { git })

    // Assert
    assert.equal(resultado.situacao, 'corrigido')
    assert.ok(chamadas.includes('config core.hooksPath .githooks'))
  })

  it('não sobrescreve outro gerenciador de hooks', () => {
    // Arrange
    mkdirSync(path.join(raiz, '.githooks'))

    // Act
    const resultado = ligarHooks(raiz, { git: () => '.husky/_' })

    // Assert
    assert.equal(resultado.situacao, 'outro')
  })
})
