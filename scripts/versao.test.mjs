import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, it } from 'node:test'

import { compararVersoes, conferirVersaoNova, lerVersao, versoesDasTags } from './versao.mjs'

let raiz

function escrever(relativo, conteudo) {
  mkdirSync(path.join(raiz, path.dirname(relativo)), { recursive: true })
  writeFileSync(path.join(raiz, relativo), conteudo)
}

beforeEach(() => {
  raiz = mkdtempSync(path.join(tmpdir(), 'versao-'))
})

afterEach(() => {
  rmSync(raiz, { recursive: true, force: true })
})

describe('lerVersao', () => {
  const POM = `<project>
  <!-- <version>9.9.9</version> -->
  <parent><groupId>org.springframework.boot</groupId><version>3.4.0</version></parent>
  <artifactId>api</artifactId>
  <version>1.3.0</version>
  <dependencies><dependency><version>2.0.0</version></dependency></dependencies>
</project>`

  for (const [arquivo, conteudo] of [
    ['VERSION', '0.4.1\n'],
    ['package.json', '{ "name": "web", "version": "0.4.1" }'],
    ['pyproject.toml', '[project]\nname = "api"\ndependencies = [\n  "fastapi",\n]\nversion = "0.4.1"\n'],
    ['pyproject.toml', '[tool.poetry]\nversion = "0.4.1"\n[tool.ruff]\nversion = "9"\n'],
    ['Cargo.toml', '[package]\nname = "cli"\nversion = "0.4.1"\n'],
    ['build.gradle.kts', 'plugins { id("java") }\nversion = "0.4.1"\n'],
    ['gradle.properties', 'org.gradle.jvmargs=-Xmx2g\nversion=0.4.1\n'],
    ['Api.csproj', '<Project><PropertyGroup><Version>0.4.1</Version></PropertyGroup></Project>'],
  ]) {
    it(`lê a versão de ${arquivo}`, () => {
      // Arrange
      escrever(arquivo, conteudo)

      // Act
      const { versao } = lerVersao(raiz)

      // Assert
      assert.equal(versao, '0.4.1')
    })
  }

  it('lê a versão do projeto no pom.xml, não a do parent, de dependência ou de comentário', () => {
    // Arrange
    escrever('pom.xml', POM)

    // Act
    const { versao } = lerVersao(raiz)

    // Assert
    assert.equal(versao, '1.3.0')
  })

  it('aceita mais de um arquivo quando a versão é a mesma', () => {
    // Arrange
    escrever('VERSION', '1.0.0')
    escrever('package.json', '{ "version": "1.0.0" }')

    // Act
    const { versao } = lerVersao(raiz)

    // Assert
    assert.equal(versao, '1.0.0')
  })

  it('pede a configuração quando dois arquivos discordam', () => {
    // Arrange
    escrever('package.json', '{ "version": "1.0.0" }')
    escrever('pyproject.toml', '[project]\nversion = "2.0.0"\n')

    // Act
    const ler = () => lerVersao(raiz)

    // Assert
    assert.throws(ler, /Versões diferentes .*\.github\/versao\.json/)
  })

  it('usa o arquivo apontado em .github/versao.json', () => {
    // Arrange
    escrever('package.json', '{ "version": "1.0.0" }')
    escrever('apps/api/pyproject.toml', '[project]\nversion = "2.0.0"\n')
    escrever('.github/versao.json', '{ "arquivo": "apps/api/pyproject.toml" }')

    // Act
    const resultado = lerVersao(raiz)

    // Assert
    assert.deepEqual(resultado, { arquivo: 'apps/api/pyproject.toml', versao: '2.0.0' })
  })

  it('explica como criar a versão quando não acha nenhuma', () => {
    // Arrange
    escrever('package.json', '{ "name": "sem-versao", "private": true }')

    // Act
    const ler = () => lerVersao(raiz)

    // Assert
    assert.throws(ler, /Crie um arquivo VERSION/)
  })

  it('recusa versão fora do X.Y.Z', () => {
    // Arrange
    escrever('VERSION', '1.0')

    // Act
    const ler = () => lerVersao(raiz)

    // Assert
    assert.throws(ler, /formato X\.Y\.Z/)
  })
})

describe('compararVersoes', () => {
  for (const [a, b, sinal] of [
    ['0.10.0', '0.9.9', 1],
    ['1.0.0', '1.0.0', 0],
    ['1.2.3', '1.10.0', -1],
  ]) {
    it(`${a} comparada a ${b}`, () => {
      // Act
      const resultado = Math.sign(compararVersoes(a, b))

      // Assert
      assert.equal(resultado, sinal)
    })
  }
})

describe('versoesDasTags', () => {
  it('considera só tags vX.Y.Z', () => {
    // Act
    const versoes = versoesDasTags(['v0.1.0', 'v0.2.0-rc.1', 'teste', 'v1.0.0'])

    // Assert
    assert.deepEqual(versoes, ['0.1.0', '1.0.0'])
  })
})

describe('conferirVersaoNova', () => {
  it('aceita versão nova maior que a última, com o mesmo número do título', () => {
    // Act
    const resultado = conferirVersaoNova('0.10.0', ['0.9.0', '0.2.0'], 'chore(release): v0.10.0')

    // Assert
    assert.equal(resultado.ok, true)
  })

  it('aceita a primeira versão, sem tag nenhuma', () => {
    // Act
    const resultado = conferirVersaoNova('0.1.0', [])

    // Assert
    assert.equal(resultado.ok, true)
  })

  for (const [descricao, versao, titulo] of [
    ['já publicada', '0.9.0', ''],
    ['menor que a última', '0.8.0', ''],
    ['diferente do título', '0.10.0', 'chore(release): v0.11.0'],
  ]) {
    it(`recusa versão ${descricao}`, () => {
      // Act
      const resultado = conferirVersaoNova(versao, ['0.9.0'], titulo)

      // Assert
      assert.equal(resultado.ok, false)
    })
  }
})
