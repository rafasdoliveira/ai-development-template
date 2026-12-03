import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { arquivosProibidos, segredosNoDiff } from './bloquear-segredos.mjs'

// Os valores de exemplo são montados em partes para este arquivo não ser bloqueado pelo próprio
// hook
const tokenDoGitHub = 'ghp' + '_' + 'a'.repeat(36)
const chaveAws = 'AKIA' + 'B'.repeat(16)
const cabecalhoDeChave = '-----BEGIN ' + 'RSA PRIVATE KEY-----'

function diffCom(...linhas) {
  return [
    'diff --git a/src/config.ts b/src/config.ts',
    '--- a/src/config.ts',
    '+++ b/src/config.ts',
    '@@ -10,0 +11,3 @@',
    ...linhas,
  ].join('\n')
}

describe('arquivosProibidos', () => {
  for (const arquivo of ['.env', 'apps/web/.env.local', '.env_temp', 'certs/servidor.pem', 'id_rsa', 'dados.sqlite3']) {
    it(`bloqueia ${arquivo}`, () => {
      // Act
      const achados = arquivosProibidos([arquivo])

      // Assert
      assert.equal(achados.length, 1)
    })
  }

  for (const arquivo of ['.env.example', 'src/env.ts', 'docs/chaves.md', 'id_rsa.pub']) {
    it(`libera ${arquivo}`, () => {
      // Act
      const achados = arquivosProibidos([arquivo])

      // Assert
      assert.deepEqual(achados, [])
    })
  }
})

describe('segredosNoDiff', () => {
  it('acha token do GitHub na linha adicionada, com arquivo e linha', () => {
    // Arrange
    const diff = diffCom('+const a = 1', `+const token = '${tokenDoGitHub}'`)

    // Act
    const achados = segredosNoDiff(diff)

    // Assert
    assert.deepEqual(achados, [{ arquivo: 'src/config.ts', linha: 12, motivo: 'token do GitHub' }])
  })

  it('acha chave AWS e chave privada', () => {
    // Arrange
    const diff = diffCom(`+aws = ${chaveAws}`, `+${cabecalhoDeChave}`)

    // Act
    const motivos = segredosNoDiff(diff).map(({ motivo }) => motivo)

    // Assert
    assert.deepEqual(motivos, ['chave de acesso AWS', 'chave privada'])
  })

  it('ignora segredo em linha removida', () => {
    // Arrange
    const diff = diffCom(`-const token = '${tokenDoGitHub}'`)

    // Act
    const achados = segredosNoDiff(diff)

    // Assert
    assert.deepEqual(achados, [])
  })
})
