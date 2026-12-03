import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  conferirBranch,
  conferirDestino,
  conferirMensagemDeCommit,
  conferirPrDaSpec,
  conferirTitulo,
  partesDoTitulo,
} from './convencoes-git.mjs'

describe('conferirBranch', () => {
  for (const nome of [
    'develop',
    'main',
    '21-exportar-vendas-em-csv',
    'spec/001-exportar-vendas',
    'hotfix/corrige-login',
    'revert-12-21-exportar-vendas',
    'dependabot/npm_and_yarn/vite-8.0.1',
  ]) {
    it(`aceita "${nome}"`, () => {
      // Act
      const resultado = conferirBranch(nome)

      // Assert
      assert.equal(resultado.ok, true)
    })
  }

  for (const nome of ['feature/login', '21_exportar', 'exportar-vendas', '21-Exportar', 'spec/1-x']) {
    it(`recusa "${nome}"`, () => {
      // Act
      const resultado = conferirBranch(nome)

      // Assert
      assert.equal(resultado.ok, false)
    })
  }
})

describe('conferirTitulo', () => {
  for (const [titulo, origem] of [
    ['fix(#21): busca ignora acentos no nome', '21-busca'],
    ['feat(#21, #22)!: troca o formato da exportação', '21-exportacao'],
    ['docs(spec-001): exportar vendas em csv', 'spec/001-exportar-vendas'],
    ['chore(deps): sobe o vite para 8.0.1', 'dependabot/npm_and_yarn/vite-8.0.1'],
    ['chore(release): v0.2.0', 'develop'],
    ['Revert "fix(#21): busca ignora acentos no nome"', 'revert-30-21-busca'],
  ]) {
    it(`aceita "${titulo}"`, () => {
      // Act
      const resultado = conferirTitulo(titulo, origem)

      // Assert
      assert.equal(resultado.ok, true)
    })
  }

  for (const [titulo, origem, motivo] of [
    ['fix: busca ignora acentos', '21-busca', 'sem issue'],
    ['bugfix(#21): busca ignora acentos', '21-busca', 'tipo inválido'],
    ['fix(#21): busca ignora acentos.', '21-busca', 'ponto final'],
    ['chore(deps): sobe o vite', '21-busca', 'deps fora do Dependabot'],
    ['chore(release): v0.2.0', 'hotfix/x', 'release fora da develop'],
    [`fix(#21): ${'a'.repeat(100)}`, '21-busca', 'longo demais'],
  ]) {
    it(`recusa título ${motivo}`, () => {
      // Act
      const resultado = conferirTitulo(titulo, origem)

      // Assert
      assert.equal(resultado.ok, false)
    })
  }
})

describe('partesDoTitulo', () => {
  it('marca quebra de compatibilidade pelo !', () => {
    // Act
    const partes = partesDoTitulo('feat(#3)!: troca a rota de login', '3-rota')

    // Assert
    assert.deepEqual(partes, { tipo: 'feat', quebra: true, spec: false, release: false })
  })

  it('reconhece o PR da spec', () => {
    // Act
    const partes = partesDoTitulo('docs(spec-002): cadastro de clientes', 'spec/002-cadastro')

    // Assert
    assert.deepEqual(partes, { tipo: 'docs', quebra: false, spec: true, release: false })
  })

  it('reconhece o PR de release', () => {
    // Act
    const partes = partesDoTitulo('chore(release): v1.0.0', 'develop')

    // Assert
    assert.equal(partes.release, true)
  })

  it('devolve null para título fora do padrão', () => {
    // Act
    const partes = partesDoTitulo('ajustes diversos', '3-ajustes')

    // Assert
    assert.equal(partes, null)
  })
})

describe('conferirDestino', () => {
  for (const [base, origem] of [
    ['develop', '21-busca'],
    ['main', 'develop'],
    ['main', 'hotfix/corrige-login'],
  ]) {
    it(`aceita ${origem} → ${base}`, () => {
      // Act
      const resultado = conferirDestino(base, origem)

      // Assert
      assert.equal(resultado.ok, true)
    })
  }

  for (const [base, origem] of [
    ['main', '21-busca'],
    ['20-outra-issue', '21-busca'],
  ]) {
    it(`recusa ${origem} → ${base}`, () => {
      // Act
      const resultado = conferirDestino(base, origem)

      // Assert
      assert.equal(resultado.ok, false)
    })
  }
})

describe('conferirPrDaSpec', () => {
  it('ignora PR que não é de spec', () => {
    // Act
    const resultado = conferirPrDaSpec('21-busca', 'fix(#21): busca', ['src/a.ts'])

    // Assert
    assert.equal(resultado.ok, true)
  })

  it('aceita PR da spec só com docs/', () => {
    // Act
    const resultado = conferirPrDaSpec('spec/003-busca', 'docs(spec-003): busca', [
      'docs/specs/SPEC-003-busca.md',
      'docs/specs/README.md',
    ])

    // Assert
    assert.equal(resultado.ok, true)
  })

  it('recusa PR da spec com arquivo fora de docs/', () => {
    // Act
    const resultado = conferirPrDaSpec('spec/003-busca', 'docs(spec-003): busca', [
      'docs/specs/SPEC-003-busca.md',
      'src/busca.ts',
    ])

    // Assert
    assert.match(resultado.erro, /src\/busca\.ts/)
  })

  it('recusa número da branch diferente do título', () => {
    // Act
    const resultado = conferirPrDaSpec('spec/003-busca', 'docs(spec-004): busca', [])

    // Assert
    assert.equal(resultado.ok, false)
  })

  it('recusa título de spec fora da branch de spec', () => {
    // Act
    const resultado = conferirPrDaSpec('21-busca', 'docs(spec-003): busca', [])

    // Assert
    assert.equal(resultado.ok, false)
  })
})

describe('conferirMensagemDeCommit', () => {
  for (const mensagem of [
    'fix(#21): busca ignora acentos no nome\n',
    'feat(#21)!: troca o formato\n\nCorpo explicando o motivo.\n',
    'docs: corrige o readme\n',
    'Merge branch "develop" into 21-busca\n',
    'fixup! fix(#21): busca ignora acentos\n',
    '# Linha de instrução do git\nfix(#21): busca ignora acentos\n',
  ]) {
    it(`aceita ${JSON.stringify(mensagem.split('\n')[0])}`, () => {
      // Act
      const resultado = conferirMensagemDeCommit(mensagem)

      // Assert
      assert.equal(resultado.ok, true)
    })
  }

  for (const [mensagem, motivo] of [
    ['ajusta a busca\n', 'sem tipo'],
    ['bugfix(#21): busca\n', 'tipo inválido'],
    ['fix(#21): busca ignora acentos.\n', 'ponto final'],
    ['fix(#21): busca\n\nCo-Authored-By: Agente <agente@exemplo.com>\n', 'coautoria'],
    ['fix(#21): busca\n\nGenerated with Claude Code\n', 'marca de agente'],
    ['Merge branch x\n\nco-authored-by: Agente <agente@exemplo.com>\n', 'coautoria em merge'],
  ]) {
    it(`recusa mensagem com ${motivo}`, () => {
      // Act
      const resultado = conferirMensagemDeCommit(mensagem)

      // Assert
      assert.equal(resultado.ok, false)
    })
  }

  it('ignora o diff que o git anexa no commit --verbose', () => {
    // Arrange
    const mensagem =
      'fix(#21): busca\n# ------------------------ >8 ------------------------\n' +
      '+Co-Authored-By: só no diff\n'

    // Act
    const resultado = conferirMensagemDeCommit(mensagem)

    // Assert
    assert.equal(resultado.ok, true)
  })
})
