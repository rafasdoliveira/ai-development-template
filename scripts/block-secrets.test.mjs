import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { forbiddenFiles, secretsInDiff } from './block-secrets.mjs'

// The sample values are built in parts so the hook does not block this file itself
const githubToken = 'ghp' + '_' + 'a'.repeat(36)
const awsKey = 'AKIA' + 'B'.repeat(16)
const keyHeader = '-----BEGIN ' + 'RSA PRIVATE KEY-----'

function diffWith(...lines) {
  return [
    'diff --git a/src/config.ts b/src/config.ts',
    '--- a/src/config.ts',
    '+++ b/src/config.ts',
    '@@ -10,0 +11,3 @@',
    ...lines,
  ].join('\n')
}

describe('forbiddenFiles', () => {
  for (const file of [
    '.env',
    'apps/web/.env.local',
    '.env_temp',
    'certs/server.pem',
    'id_rsa',
    'data.sqlite3',
  ]) {
    it(`blocks ${file}`, () => {
      // Act
      const findings = forbiddenFiles([file])

      // Assert
      assert.equal(findings.length, 1)
    })
  }

  for (const file of ['.env.example', 'src/env.ts', 'docs/keys.md', 'id_rsa.pub']) {
    it(`allows ${file}`, () => {
      // Act
      const findings = forbiddenFiles([file])

      // Assert
      assert.deepEqual(findings, [])
    })
  }
})

describe('secretsInDiff', () => {
  it('finds a GitHub token on an added line, with file and line', () => {
    // Arrange
    const diff = diffWith('+const a = 1', `+const token = '${githubToken}'`)

    // Act
    const findings = secretsInDiff(diff)

    // Assert
    assert.deepEqual(findings, [{ file: 'src/config.ts', line: 12, reason: 'GitHub token' }])
  })

  it('finds an AWS key and a private key', () => {
    // Arrange
    const diff = diffWith(`+aws = ${awsKey}`, `+${keyHeader}`)

    // Act
    const reasons = secretsInDiff(diff).map(({ reason }) => reason)

    // Assert
    assert.deepEqual(reasons, ['AWS access key', 'private key'])
  })

  it('ignores a secret on a removed line', () => {
    // Arrange
    const diff = diffWith(`-const token = '${githubToken}'`)

    // Act
    const findings = secretsInDiff(diff)

    // Assert
    assert.deepEqual(findings, [])
  })
})
