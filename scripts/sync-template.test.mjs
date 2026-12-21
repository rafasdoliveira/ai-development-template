import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, it } from 'node:test'

import { classOf, plan, readArguments, summary, sync } from './sync-template.mjs'
import { TEMPLATE_REPOSITORY } from './version.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const git = (folder, ...args) =>
  execFileSync('git', ['-C', folder, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })

function isTemplateRepository() {
  if (process.env.GITHUB_REPOSITORY) return process.env.GITHUB_REPOSITORY === TEMPLATE_REPOSITORY
  try {
    return git(ROOT, 'remote', 'get-url', 'origin').trim().replace(/\.git$/, '').endsWith(TEMPLATE_REPOSITORY)
  } catch {
    return false
  }
}

describe('classOf', () => {
  for (const [file, expected] of [
    ['scripts/board.mjs', 'common'],
    ['scripts/labels.mjs', 'filled'],
    ['.githooks/pre-push', 'common'],
    ['.githooks/pre-commit', 'filled'],
    ['.github/workflows/ci.yml', 'filled'],
    ['.github/workflows/release.yml', 'common'],
    ['docs/adr/ADR-014-x.md', 'common'],
    ['docs/adr/ADR-020-x.md', 'project'],
    ['docs/agents/tools.md', 'common'],
    ['docs/agents/code-map.md', 'filled'],
    ['docs/metrics/0.2.0.json', 'project'],
    ['VERSION', 'project'],
    ['something-new.txt', null],
  ]) {
    it(`${file} is ${expected}`, () => {
      // Act
      const result = classOf(file)

      // Assert
      assert.equal(result, expected)
    })
  }

  // A project has files of its own, which do not need a class
  it('every file of the template has a class', { skip: !isTemplateRepository() }, () => {
    // Arrange
    const files = git(ROOT, 'ls-files', '-z').split('\0').filter(Boolean)

    // Act
    const missing = files.filter((file) => classOf(file) === null)

    // Assert
    assert.deepEqual(missing, [])
  })
})

describe('plan', () => {
  const FILE = 'scripts/a.mjs'
  const side = (text, file = FILE) => new Map(text === undefined ? [] : [[file, { text }]])

  for (const [reason, base, target, project, expected] of [
    ['unchanged in the template', 'a', 'a', 'mine', undefined],
    ['unchanged in the project', 'a', 'b', 'a', 'update'],
    ['only different in line endings', 'a\n', 'b\n', 'a\r\n', 'update'],
    ['already updated in the project', 'a', 'b', 'b', undefined],
    ['changed on both sides', 'a', 'b', 'mine', 'conflict'],
    ['deleted in the project', 'a', 'b', undefined, 'conflict'],
    ['new in the template', undefined, 'b', undefined, 'add'],
    ['new in the template, with a file of the project in its place', undefined, 'b', 'mine', 'conflict'],
    ['removed from the template', 'a', undefined, 'a', 'remove'],
    ['removed from the template and changed in the project', 'a', undefined, 'mine', 'conflict'],
    ['removed on both sides', 'a', undefined, undefined, undefined],
  ]) {
    it(`${reason}: ${expected ?? 'nothing to do'}`, () => {
      // Act
      const [step] = plan(side(base), side(target), () => project)

      // Assert
      assert.equal(step?.action, expected)
    })
  }

  for (const [file, expected] of [
    ['AGENTS.md', 'review'],
    ['README.md', undefined],
    ['something-new.txt', 'unclassified'],
  ]) {
    it(`${file} never updates by itself`, () => {
      // Act
      const [step] = plan(side('a', file), side('b', file), () => 'a')

      // Assert
      assert.equal(step?.action, expected)
    })
  }
})

describe('summary', () => {
  it('groups the files by what to do', () => {
    // Act
    const text = summary([
      { file: 'a', action: 'update' },
      { file: 'b', action: 'conflict' },
    ])

    // Assert
    assert.match(text, /unchanged in the project:\n {2}a\n\nConflicts.*:\n {2}b\n/)
  })
})

describe('readArguments', () => {
  for (const args of [['--from'], ['--from', 'main'], ['--to', '7d6d088'], ['--resolved'], ['--force']]) {
    it(`rejects ${args.join(' ')}`, () => {
      // Act
      const read = () => readArguments(args)

      // Assert
      assert.throws(read)
    })
  }
})

describe('sync', () => {
  let folder
  let template
  let project

  const write = (root, file, text) => {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
    writeFileSync(path.join(root, file), text)
  }
  const read = (file) => readFileSync(path.join(project, file), 'utf8')
  const commit = (root) => {
    git(root, 'add', '-A')
    git(
      root,
      ...['-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false'],
      ...['commit', '-q', '-m', 'x'],
    )
  }
  const options = (changes = {}) => ({
    from: null,
    to: null,
    source: template,
    write: false,
    resolved: false,
    ...changes,
  })

  beforeEach(() => {
    folder = mkdtempSync(path.join(tmpdir(), 'sync-test-'))
    template = path.join(folder, 'template')
    project = path.join(folder, 'project')
    const original = {
      // Same line endings in the clone, whatever the git configuration of the machine
      '.gitattributes': '* text=auto eol=lf\n',
      '.template-version': '0.1.0\n',
      'scripts/a.mjs': 'a1\n',
      'scripts/b.mjs': 'b1\n',
      'AGENTS.md': 'rules 1\n',
    }
    for (const root of [template, project]) {
      mkdirSync(root)
      git(root, 'init', '-q', '-b', 'develop')
      for (const [file, text] of Object.entries(original)) write(root, file, text)
      commit(root)
    }
    git(template, 'tag', 'v0.1.0')
    write(template, 'scripts/a.mjs', 'a2\n')
    write(template, 'scripts/c.mjs', 'c2\n')
    write(template, 'AGENTS.md', 'rules 2\n')
    commit(template)
    git(template, 'tag', 'v0.2.0')
    git(project, 'switch', '-q', '-c', '7-update')
  })

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true, maxRetries: 5 })
  })

  it('only shows what would change without --write', () => {
    // Act
    const { to, steps, diff } = sync(project, options())

    // Assert
    assert.equal(to, '0.2.0')
    assert.deepEqual(
      steps.map(({ file, action }) => [file, action]),
      [
        ['AGENTS.md', 'review'],
        ['scripts/a.mjs', 'update'],
        ['scripts/c.mjs', 'add'],
      ],
    )
    assert.match(diff, /-rules 1\r?\n\+rules 2/)
    assert.equal(git(project, 'status', '--porcelain'), '')
  })

  it('updates the common files and moves the version, without touching the filled in ones', () => {
    // Act
    sync(project, options({ write: true }))

    // Assert
    assert.equal(read('scripts/a.mjs'), 'a2\n')
    assert.equal(read('scripts/c.mjs'), 'c2\n')
    assert.equal(read('AGENTS.md'), 'rules 1\n')
    assert.equal(read('.template-version'), '0.2.0\n')
  })

  it('leaves a conflict alone and does not move the version until it is resolved', () => {
    // Arrange
    write(project, 'scripts/a.mjs', 'mine\n')
    commit(project)

    // Act
    sync(project, options({ write: true }))

    // Assert
    assert.equal(read('scripts/a.mjs'), 'mine\n')
    assert.equal(read('scripts/c.mjs'), 'c2\n')
    assert.equal(read('.template-version'), '0.1.0\n')
  })

  it('moves the version when the person says the conflicts are resolved', () => {
    // Arrange
    write(project, 'scripts/a.mjs', 'mine and a2\n')
    commit(project)

    // Act
    sync(project, options({ write: true, resolved: true }))

    // Assert
    assert.equal(read('scripts/a.mjs'), 'mine and a2\n')
    assert.equal(read('.template-version'), '0.2.0\n')
  })

  it('records the origin of a project from before the file existed', () => {
    // Arrange
    rmSync(path.join(project, '.template-version'))
    write(project, 'scripts/a.mjs', 'mine\n')
    commit(project)
    const origin = git(template, 'rev-parse', 'v0.1.0').trim()

    // Act
    sync(project, options({ from: origin, write: true }))

    // Assert
    assert.equal(read('.template-version'), `${origin}\n`)
  })

  it('refuses to write with uncommitted changes', () => {
    // Arrange
    write(project, 'scripts/b.mjs', 'half done\n')

    // Act
    const run = () => sync(project, options({ write: true }))

    // Assert
    assert.throws(run, /uncommitted/)
    assert.equal(read('scripts/a.mjs'), 'a1\n')
  })

  it('refuses to write on develop', () => {
    // Arrange
    git(project, 'switch', '-q', 'develop')

    // Act
    const run = () => sync(project, options({ write: true }))

    // Assert
    assert.throws(run, /does not run on develop/)
  })

  it('asks for the origin when the project does not have it', () => {
    // Arrange
    rmSync(path.join(project, '.template-version'))

    // Act
    const run = () => sync(project, options())

    // Assert
    assert.throws(run, /--from/)
    assert.equal(existsSync(path.join(project, '.template-version')), false)
  })

  it('rejects a version the template does not have', () => {
    // Act
    const run = () => sync(project, options({ to: '9.9.9' }))

    // Assert
    assert.throws(run, /no release 9\.9\.9/)
  })
})
