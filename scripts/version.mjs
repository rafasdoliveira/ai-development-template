import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { callApi, githubEnvironment, listAll } from './github.mjs'

// Version and release (ADR-008). The version lives in a project file, as SemVer; the PR to main
// checks that it is new, and a push to main with green CI creates the vX.Y.Z tag and the GitHub Release.
export const CONFIG_FILE = '.github/version.json'
// The version of the template a project came from (ADR-014); in the template, its own version
export const TEMPLATE_VERSION_FILE = '.template-version'
export const TEMPLATE_REPOSITORY = 'rafasdoliveira/ai-development-template'
const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/
const RELEASE_TITLE = /^chore\(release\): v(?<version>\d+\.\d+\.\d+)$/

// Value of "key = ..." inside [section] of a TOML file, without reading the whole file:
// pyproject.toml and Cargo.toml often have multiline lists, which the minimal reader does not cover
function valueInSection(text, section, key) {
  const start = text.search(new RegExp(String.raw`^\[${section.replaceAll('.', '\\.')}\]\s*$`, 'm'))
  if (start === -1) return undefined
  const rest = text.slice(start).split('\n').slice(1)
  const end = rest.findIndex((line) => /^\[/.test(line))
  const body = (end === -1 ? rest : rest.slice(0, end)).join('\n')
  return new RegExp(String.raw`^${key}\s*=\s*["']([^"']+)["']`, 'm').exec(body)?.[1]
}

// The project's own <version>, not the one of <parent>, dependencies or plugins
function pomVersion(text) {
  const withoutBlocks = [
    'parent',
    'dependencies',
    'dependencyManagement',
    'build',
    'profiles',
    'reporting',
  ].reduce(
    (current, block) => current.replaceAll(new RegExp(`<${block}>[\\s\\S]*?</${block}>`, 'g'), ''),
    text.replaceAll(/<!--[\s\S]*?-->/g, ''),
  )
  return /<version>\s*([^<\s]+)\s*<\/version>/.exec(withoutBlocks)?.[1]
}

export const READERS = {
  VERSION: (text) => text.trim(),
  'package.json': (text) => JSON.parse(text).version,
  'pyproject.toml': (text) =>
    valueInSection(text, 'project', 'version') ?? valueInSection(text, 'tool.poetry', 'version'),
  'Cargo.toml': (text) => valueInSection(text, 'package', 'version'),
  'pom.xml': pomVersion,
  'build.gradle': (text) => /^\s*version\s*=?\s*["']([^"']+)["']/m.exec(text)?.[1],
  'build.gradle.kts': (text) => /^\s*version\s*=\s*"([^"]+)"/m.exec(text)?.[1],
  'gradle.properties': (text) => /^version\s*=\s*(\S+)/m.exec(text)?.[1],
  'Directory.Build.props': (text) => /<Version>\s*([^<\s]+)\s*<\/Version>/.exec(text)?.[1],
  '.csproj': (text) => /<Version>\s*([^<\s]+)\s*<\/Version>/.exec(text)?.[1],
}

function readerFor(file) {
  const name = path.basename(file)
  return READERS[name] ?? (name.endsWith('.csproj') ? READERS['.csproj'] : READERS.VERSION)
}

function candidates(root) {
  const fixed = Object.keys(READERS).filter((name) => !name.startsWith('.'))
  const csproj = readdirSync(root).filter((name) => name.endsWith('.csproj'))
  return [...fixed, ...csproj].filter((file) => existsSync(path.join(root, file)))
}

export function readVersion(root) {
  const config = path.join(root, CONFIG_FILE)
  const files = existsSync(config) ? [JSON.parse(readFileSync(config, 'utf8')).file] : candidates(root)

  const found = files.flatMap((file) => {
    const filePath = path.join(root, file)
    if (!existsSync(filePath)) throw new Error(`${CONFIG_FILE} points to ${file}, which does not exist`)
    const version = readerFor(file)(readFileSync(filePath, 'utf8'))?.trim()
    return version ? [{ file, version }] : []
  })

  if (found.length === 0) {
    throw new Error(
      'No version found. Create a VERSION file with "0.1.0", or point to the version file in ' +
        `${CONFIG_FILE} ({ "file": "path" }).`,
    )
  }
  const distinct = new Set(found.map(({ version }) => version))
  if (distinct.size > 1) {
    throw new Error(
      `Different versions in ${found.map(({ file, version }) => `${file} (${version})`).join(', ')}. ` +
        `Say which one counts in ${CONFIG_FILE} ({ "file": "path" }).`,
    )
  }
  const [{ file, version }] = found
  if (!SEMVER.test(version)) throw new Error(`The version "${version}" in ${file} is not in the X.Y.Z format`)
  return { file, version }
}

export function compareVersions(a, b) {
  const [pa, pb] = [a, b].map((version) => SEMVER.exec(version).slice(1).map(Number))
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i]
  return 0
}

// A version or, in a project from before the file existed, a commit of the template
export function readTemplateVersion(root) {
  const file = path.join(root, TEMPLATE_VERSION_FILE)
  return existsSync(file) ? readFileSync(file, 'utf8').trim() || null : null
}

// Only in the template: a new project inherits the file, so it has to match the release
export function checkTemplateVersion(repository, version, templateVersion) {
  if (repository !== TEMPLATE_REPOSITORY || templateVersion === version) return { ok: true }
  return { ok: false, error: `${TEMPLATE_VERSION_FILE} says ${templateVersion ?? 'nothing'}, and the version is ${version}.` }
}

export function tagVersions(names) {
  return names.map((name) => /^v(\d+\.\d+\.\d+)$/.exec(name)?.[1]).filter(Boolean)
}

// Check on the PR to main: the version is not published yet and is not lower than the latest
export function checkNewVersion(version, published, title = '') {
  if (published.includes(version)) {
    return { ok: false, error: `Version ${version} already has the v${version} tag. Bump the version on develop.` }
  }
  const latest = [...published].sort(compareVersions).at(-1)
  if (latest && compareVersions(version, latest) < 0) {
    return { ok: false, error: `Version ${version} is lower than the latest published one (${latest}).` }
  }
  const fromTitle = RELEASE_TITLE.exec(title)?.groups.version
  if (fromTitle && fromTitle !== version) {
    return { ok: false, error: `The title says v${fromTitle}, and the project version is ${version}.` }
  }
  return { ok: true }
}

async function publishedVersions(repository, token) {
  const tags = await listAll(`/repos/${repository}/tags`, token)
  return tagVersions(tags.map(({ name }) => name))
}

async function check(title) {
  const { version, file } = readVersion(process.cwd())
  const { token, repository } = githubEnvironment()
  const template = checkTemplateVersion(repository, version, readTemplateVersion(process.cwd()))
  const result = template.ok
    ? checkNewVersion(version, await publishedVersions(repository, token), title)
    : template
  if (!result.ok) {
    process.stderr.write(`${result.error}\nSee "7. Versions and releases" in AGENTS.md.\n`)
    process.exit(1)
  }
  process.stdout.write(`Version ${version} (${file}) is not published yet.\n`)
}

async function publish(commit) {
  const { version } = readVersion(process.cwd())
  const { token, repository } = githubEnvironment()
  if ((await publishedVersions(repository, token)).includes(version)) {
    // A push to main without a version bump (e.g. re-running the workflow): nothing to publish
    process.stdout.write(`The v${version} tag already exists; nothing to publish.\n`)
    return
  }
  const release = await callApi(`/repos/${repository}/releases`, token, {
    method: 'POST',
    body: JSON.stringify({
      tag_name: `v${version}`,
      target_commitish: commit,
      name: `v${version}`,
      generate_release_notes: true,
    }),
  })
  process.stdout.write(`Release v${version} published: ${release.html_url}\n`)
}

async function main() {
  const [command, arg] = process.argv.slice(2)
  if (command === 'show') {
    const { version, file } = readVersion(process.cwd())
    return process.stdout.write(`${version} (${file})\n`)
  }
  if (command === 'check') return check(arg ?? '')
  if (command === 'publish' && arg) return publish(arg)

  process.stderr.write(
    'Usage:\n' +
      '  node scripts/version.mjs show\n' +
      '  node scripts/version.mjs check ["<PR title>"]   (GITHUB_TOKEN and GITHUB_REPOSITORY)\n' +
      '  node scripts/version.mjs publish <commit>        (GITHUB_TOKEN and GITHUB_REPOSITORY)\n',
  )
  process.exit(2)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    process.stderr.write(`${error.message}\n`)
    process.exit(1)
  })
}
