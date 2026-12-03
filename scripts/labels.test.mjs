import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

import {
  diferencaDeLabels,
  ehAutomatica,
  labelsDoPr,
  planoDeSincronizacao,
  validarLabels,
} from './labels.mjs'

const doRepositorio = JSON.parse(
  readFileSync(new URL('../.github/labels.json', import.meta.url), 'utf8'),
)

describe('validarLabels', () => {
  it('aceita o .github/labels.json do repositório', () => {
    // Act
    const erros = validarLabels(doRepositorio)

    // Assert
    assert.deepEqual(erros, [])
  })

  it('aponta cor inválida, repetida e descrição vazia', () => {
    // Arrange
    const labels = [
      ...doRepositorio,
      { name: 'nova', color: '#FFF', description: '' },
      { name: 'feat', color: 'aaaaaa', description: 'de novo' },
    ]

    // Act
    const erros = validarLabels(labels)

    // Assert
    assert.equal(erros.length, 3)
  })
})

describe('labelsDoPr', () => {
  const regras = [(arquivo) => /^src\/features\/([^/]+)\//.exec(arquivo)?.[1] ?? null]

  it('aplica o tipo, breaking e as áreas dos arquivos', () => {
    // Act
    const labels = labelsDoPr(
      {
        titulo: 'feat(#4)!: novo checkout',
        origem: '4-novo-checkout',
        arquivos: ['src/features/checkout/a.ts', 'src/features/checkout/b.ts', 'README.md'],
      },
      regras,
    )

    // Assert
    assert.deepEqual(labels, ['feat', 'breaking', 'área: checkout'])
  })

  it('marca hotfix pela branch', () => {
    // Act
    const labels = labelsDoPr(
      { titulo: 'fix(#9): login', origem: 'hotfix/login', arquivos: [] },
      regras,
    )

    // Assert
    assert.deepEqual(labels, ['fix', 'hotfix'])
  })

  it('PR de release leva só chore e release', () => {
    // Act
    const labels = labelsDoPr(
      { titulo: 'chore(release): v1.2.0', origem: 'develop', arquivos: ['src/features/x/a.ts'] },
      regras,
    )

    // Assert
    assert.deepEqual(labels, ['chore', 'release'])
  })
})

describe('diferencaDeLabels', () => {
  it('adiciona só as conhecidas e remove só as automáticas que sobraram', () => {
    // Arrange
    const conhecidas = [{ name: 'feat' }, { name: 'fix' }, { name: 'agent' }]

    // Act
    const diferenca = diferencaDeLabels(['fix', 'agent'], ['feat', 'área: nova'], conhecidas)

    // Assert
    assert.deepEqual(diferenca, { adicionar: ['feat'], remover: ['fix'] })
  })
})

describe('ehAutomatica', () => {
  for (const [nome, esperado] of [
    ['feat', true],
    ['spec', true],
    ['área: docs', true],
    ['agent', false],
    ['bloqueada', false],
  ]) {
    it(`"${nome}" ${esperado ? 'é' : 'não é'} automática`, () => {
      // Act
      const resultado = ehAutomatica(nome)

      // Assert
      assert.equal(resultado, esperado)
    })
  }
})

describe('planoDeSincronizacao', () => {
  it('cria as novas, atualiza as diferentes e lista as que só existem no GitHub', () => {
    // Arrange
    const doArquivo = [
      { name: 'feat', color: '111111', description: 'Funcionalidade' },
      { name: 'fix', color: '222222', description: 'Correção' },
    ]
    const doGitHub = [
      { name: 'feat', color: '999999', description: 'Funcionalidade' },
      { name: 'wontfix', color: 'ffffff', description: '' },
    ]

    // Act
    const plano = planoDeSincronizacao(doArquivo, doGitHub)

    // Assert
    assert.deepEqual(
      [plano.criar.map(({ name }) => name), plano.atualizar.map(({ name }) => name), plano.soNoGitHub],
      [['fix'], ['feat'], ['wontfix']],
    )
  })
})
