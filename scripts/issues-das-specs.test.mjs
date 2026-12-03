import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { avaliarSpecs, issueDaSpec, lerSpec, tituloDaIssue } from './issues-das-specs.mjs'

const ENDERECO = 'https://github.com/organizacao/repositorio/blob/develop'

function textoDaSpec({ situacao = 'aprovada', issue = '—', tipo = 'feat', criterios = true } = {}) {
  return [
    '# SPEC-007 · Exportar vendas em CSV',
    '',
    `- **Situação:** ${situacao}`,
    '- **Dono:** equipe de vendas',
    `- **Issue:** ${issue} <!-- comentário do modelo -->`,
    `- **Tipo:** ${tipo}`,
    '- **Área:** vendas',
    '- **Origem:** pedido do cliente',
    '- **ADRs relacionados:** nenhum',
    '',
    '## Problema',
    '',
    'O financeiro copia as vendas à mão.',
    '',
    '## Critérios de aceite',
    '',
    'Um critério por comportamento.',
    '',
    ...(criterios
      ? [
          '- **CA-1** · Dado um evento com vendas, quando exporto, então baixo vendas.csv.',
          '- **CA-2** · Dado um evento sem vendas, quando exporto, então vejo "Nada a exportar".',
        ]
      : []),
    '',
    '## Fora de escopo',
    '',
    '- Exportar em PDF',
    '',
    '---',
    '',
    'Conferência antes de aprovar.',
  ].join('\n')
}

const lerExemplo = (opcoes) => lerSpec(textoDaSpec(opcoes), 'docs/specs/SPEC-007-exportar.md')

describe('lerSpec', () => {
  it('lê o cabeçalho, os campos e os critérios em checklist', () => {
    // Act
    const spec = lerExemplo()

    // Assert
    assert.equal(spec.id, 'SPEC-007')
    assert.equal(spec.situacao, 'aprovada')
    assert.equal(spec.issue, null)
    assert.equal(spec.area, 'vendas')
    assert.deepEqual(spec.criterios, [
      '- [ ] **CA-1** · Dado um evento com vendas, quando exporto, então baixo vendas.csv.',
      '- [ ] **CA-2** · Dado um evento sem vendas, quando exporto, então vejo "Nada a exportar".',
    ])
    assert.equal(spec.foraDeEscopo, '- Exportar em PDF')
  })

  it('lê o número da issue já preenchida', () => {
    // Act
    const spec = lerExemplo({ issue: '#42' })

    // Assert
    assert.equal(spec.issue, '42')
  })

  it('devolve null para arquivo sem o cabeçalho da spec', () => {
    // Act
    const spec = lerSpec('# Outro documento', 'docs/specs/README.md')

    // Assert
    assert.equal(spec, null)
  })
})

describe('issueDaSpec', () => {
  it('acha a issue pela marca no corpo, com ou sem link', () => {
    // Arrange
    const issues = [
      { number: 3, body: 'nada' },
      { number: 9, body: '- **Spec:** [SPEC-007](https://exemplo)' },
    ]

    // Act
    const numero = issueDaSpec(issues, 'SPEC-007')

    // Assert
    assert.equal(numero, 9)
  })

  it('não confunde SPEC-007 com SPEC-0071', () => {
    // Arrange
    const issues = [{ number: 9, body: '- **Spec:** SPEC-0071' }]

    // Act
    const numero = issueDaSpec(issues, 'SPEC-007')

    // Assert
    assert.equal(numero, null)
  })
})

describe('avaliarSpecs', () => {
  it('cria a issue da spec aprovada sem issue', () => {
    // Act
    const { pendentes } = avaliarSpecs([lerExemplo()], [], ENDERECO)

    // Assert
    assert.equal(pendentes.length, 1)
    assert.equal(pendentes[0].titulo, 'feat: exportar vendas em CSV')
    assert.deepEqual(pendentes[0].labels, ['feat', 'spec'])
    assert.match(pendentes[0].corpo, /\*\*Spec:\*\* \[SPEC-007\]/)
    assert.match(pendentes[0].corpo, /- \[ \] \*\*CA-2\*\*/)
  })

  for (const [descricao, opcoes] of [
    ['em rascunho', { situacao: 'rascunho' }],
    ['com issue preenchida', { issue: '#42' }],
  ]) {
    it(`ignora a spec ${descricao}`, () => {
      // Act
      const { pendentes, avisos } = avaliarSpecs([lerExemplo(opcoes)], [], ENDERECO)

      // Assert
      assert.deepEqual([pendentes, avisos], [[], []])
    })
  }

  for (const [descricao, opcoes, issues] of [
    ['que já tem issue com a marca', {}, [{ number: 5, body: '**Spec:** SPEC-007' }]],
    ['com tipo fora de feat e fix', { tipo: 'refactor' }, []],
    ['sem critérios', { criterios: false }, []],
  ]) {
    it(`avisa e não cria a issue da spec ${descricao}`, () => {
      // Act
      const { pendentes, avisos } = avaliarSpecs([lerExemplo(opcoes)], issues, ENDERECO)

      // Assert
      assert.equal(pendentes.length, 0)
      assert.equal(avisos.length, 1)
    })
  }
})

describe('tituloDaIssue', () => {
  it('usa o tipo e o título com a inicial minúscula', () => {
    // Act
    const titulo = tituloDaIssue({ tipo: 'fix', titulo: 'Corrigir o login' })

    // Assert
    assert.equal(titulo, 'fix: corrigir o login')
  })
})
