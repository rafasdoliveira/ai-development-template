import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, it } from 'node:test'

import {
  checkNewVersion,
  checkTemplateVersion,
  compareVersions,
  readVersion,
  tagVersions,
  TEMPLATE_REPOSITORY,
} from './version.mjs'

let root

function write(relative, content) {
  mkdirSync(path.join(root, path.dirname(relative)), { recursive: true })
  writeFileSync(path.join(root, relative), content)
}

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), 'version-'))
})

afterEach(() => {
  rmSync(root, { recursive: true, force: true })
})

describe('readVersion', () => {
  const POM = `<project>
  <!-- <version>9.9.9</version> -->
  <parent><groupId>org.springframework.boot</groupId><version>3.4.0</version></parent>
  <artifactId>api</artifactId>
  <version>1.3.0</version>
  <dependencies><dependency><version>2.0.0</version></dependency></dependencies>
</project>`

  for (const [file, content] of [
    ['VERSION', '0.4.1\n'],
    ['package.json', '{ "name": "web", "version": "0.4.1" }'],
    ['pyproject.toml', '[project]\nname = "api"\ndependencies = [\n  "fastapi",\n]\nversion = "0.4.1"\n'],
    ['pyproject.toml', '[tool.poetry]\nversion = "0.4.1"\n[tool.ruff]\nversion = "9"\n'],
    ['Cargo.toml', '[package]\nname = "cli"\nversion = "0.4.1"\n'],
    ['build.gradle.kts', 'plugins { id("java") }\nversion = "0.4.1"\n'],
    ['gradle.properties', 'org.gradle.jvmargs=-Xmx2g\nversion=0.4.1\n'],
    ['Api.csproj', '<Project><PropertyGroup><Version>0.4.1</Version></PropertyGroup></Project>'],
  ]) {
    it(`reads the version from ${file}`, () => {
      // Arrange
      write(file, content)

      // Act
      const { version } = readVersion(root)

      // Assert
      assert.equal(version, '0.4.1')
    })
  }

  it('reads the project version in pom.xml, not the parent, dependency or comment one', () => {
    // Arrange
    write('pom.xml', POM)

    // Act
    const { version } = readVersion(root)

    // Assert
    assert.equal(version, '1.3.0')
  })

  it('accepts more than one file when the version is the same', () => {
    // Arrange
    write('VERSION', '1.0.0')
    write('package.json', '{ "version": "1.0.0" }')

    // Act
    const { version } = readVersion(root)

    // Assert
    assert.equal(version, '1.0.0')
  })

  it('asks for the config when two files disagree', () => {
    // Arrange
    write('package.json', '{ "version": "1.0.0" }')
    write('pyproject.toml', '[project]\nversion = "2.0.0"\n')

    // Act
    const read = () => readVersion(root)

    // Assert
    assert.throws(read, /Different versions .*\.github\/version\.json/)
  })

  it('uses the file named in .github/version.json', () => {
    // Arrange
    write('package.json', '{ "version": "1.0.0" }')
    write('apps/api/pyproject.toml', '[project]\nversion = "2.0.0"\n')
    write('.github/version.json', '{ "file": "apps/api/pyproject.toml" }')

    // Act
    const result = readVersion(root)

    // Assert
    assert.deepEqual(result, { file: 'apps/api/pyproject.toml', version: '2.0.0' })
  })

  it('explains how to create the version when it finds none', () => {
    // Arrange
    write('package.json', '{ "name": "no-version", "private": true }')

    // Act
    const read = () => readVersion(root)

    // Assert
    assert.throws(read, /Create a VERSION file/)
  })

  it('rejects a version outside X.Y.Z', () => {
    // Arrange
    write('VERSION', '1.0')

    // Act
    const read = () => readVersion(root)

    // Assert
    assert.throws(read, /X\.Y\.Z format/)
  })
})

describe('compareVersions', () => {
  for (const [a, b, sign] of [
    ['0.10.0', '0.9.9', 1],
    ['1.0.0', '1.0.0', 0],
    ['1.2.3', '1.10.0', -1],
  ]) {
    it(`${a} compared to ${b}`, () => {
      // Act
      const result = Math.sign(compareVersions(a, b))

      // Assert
      assert.equal(result, sign)
    })
  }
})

describe('tagVersions', () => {
  it('only considers vX.Y.Z tags', () => {
    // Act
    const versions = tagVersions(['v0.1.0', 'v0.2.0-rc.1', 'test', 'v1.0.0'])

    // Assert
    assert.deepEqual(versions, ['0.1.0', '1.0.0'])
  })
})

describe('checkNewVersion', () => {
  it('accepts a new version higher than the latest, matching the title', () => {
    // Act
    const result = checkNewVersion('0.10.0', ['0.9.0', '0.2.0'], 'chore(release): v0.10.0')

    // Assert
    assert.equal(result.ok, true)
  })

  it('accepts the first version, with no tag at all', () => {
    // Act
    const result = checkNewVersion('0.1.0', [])

    // Assert
    assert.equal(result.ok, true)
  })

  for (const [description, version, title] of [
    ['already published', '0.9.0', ''],
    ['lower than the latest', '0.8.0', ''],
    ['different from the title', '0.10.0', 'chore(release): v0.11.0'],
  ]) {
    it(`rejects a version ${description}`, () => {
      // Act
      const result = checkNewVersion(version, ['0.9.0'], title)

      // Assert
      assert.equal(result.ok, false)
    })
  }
})

describe('checkTemplateVersion', () => {
  for (const [reason, repository, templateVersion, expected] of [
    ['accepts the same version in the template', TEMPLATE_REPOSITORY, '0.3.0', true],
    ['rejects a different version in the template', TEMPLATE_REPOSITORY, '0.2.0', false],
    ['rejects a template without the file', TEMPLATE_REPOSITORY, null, false],
    ['does not compare them in a project', 'someone/project', '0.1.0', true],
  ]) {
    it(reason, () => {
      // Act
      const { ok } = checkTemplateVersion(repository, '0.3.0', templateVersion)

      // Assert
      assert.equal(ok, expected)
    })
  }
})
