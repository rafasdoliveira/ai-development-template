import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// Checks that every file cited in the documentation the agents read exists. An AGENTS.md that
// points to a deleted file makes the agent follow a rule that no longer exists.
export const DOCUMENTS = ['AGENTS.md', 'README.md', 'docs', '.agents/skills', '.claude/agents', 'profiles']
const IGNORED_FOLDERS = new Set(['node_modules', '.git'])
// Files the documentation cites but that only exist when someone needs them
export const OPTIONAL_FILES = new Set(['.github/version.json'])

// In the documents, a path in backticks is relative to the root; a markdown link, to the file
const PATH_IN_BACKTICKS = /`([^`\s]+)`/g
const MARKDOWN_LINK = /\]\(([^)\s]+)\)/g

export function listDocuments(root, entries = DOCUMENTS) {
  const files = []
  const visit = (relative) => {
    const absolute = path.join(root, relative)
    if (!existsSync(absolute)) return
    if (statSync(absolute).isDirectory()) {
      for (const name of readdirSync(absolute)) {
        if (!IGNORED_FOLDERS.has(name)) visit(path.posix.join(relative, name))
      }
    } else if (relative.endsWith('.md')) {
      files.push(relative)
    }
  }
  entries.forEach(visit)
  return files
}

// HTML comments (FILL IN notes and examples) and code blocks are not references
function proseText(markdown) {
  return markdown.replaceAll(/<!--[\s\S]*?-->/g, '').replaceAll(/^(```|~~~)[\s\S]*?^\1/gm, '')
}

// Only what starts with a folder or file that exists at the root counts as a path: so
// "src/features/x" in a project without src/ and examples with <placeholders> are left out
export function isRepositoryPath(text, rootEntries) {
  if (/[<>*{}|$~]|NNN|\.\.\./.test(text) || text.startsWith('..') || text.startsWith('/')) {
    return false
  }
  if (!text.includes('/') || /^[a-z]+:\/\//i.test(text)) return false
  // Installed dependencies are not in the repository: they only exist after the install
  if (text.split('/').includes('node_modules')) return false
  return rootEntries.has(text.split('/')[0])
}

export function brokenReferences(root, document, rootEntries) {
  const text = proseText(readFileSync(path.join(root, document), 'utf8'))
  const broken = []

  for (const [, cited] of text.matchAll(PATH_IN_BACKTICKS)) {
    const filePath = cited.replace(/[.,:;]$/, '').replace(/#.*$/, '')
    if (OPTIONAL_FILES.has(filePath)) continue
    if (isRepositoryPath(filePath, rootEntries) && !existsSync(path.join(root, filePath))) {
      broken.push(filePath)
    }
  }
  for (const [, target] of text.matchAll(MARKDOWN_LINK)) {
    if (/^([a-z]+:|#)/i.test(target)) continue
    const filePath = path.posix.join(path.posix.dirname(document), target.replace(/#.*$/, ''))
    if (!existsSync(path.join(root, filePath))) broken.push(target)
  }
  return [...new Set(broken)]
}

export function checkDocs(root) {
  const rootEntries = new Set(readdirSync(root))
  return listDocuments(root).flatMap((document) =>
    brokenReferences(root, document, rootEntries).map((filePath) => ({ document, path: filePath })),
  )
}

function main() {
  const broken = checkDocs(process.cwd())
  if (broken.length === 0) {
    process.stdout.write('Every reference in the documentation exists.\n')
    return
  }
  process.stderr.write('References to files that do not exist:\n')
  for (const { document, path: filePath } of broken) process.stderr.write(`  ${document}: ${filePath}\n`)
  process.stderr.write('Fix the path or the reference in the same PR that moved or deleted the file.\n')
  process.exit(1)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main()
