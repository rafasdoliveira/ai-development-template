// Minimal dependency-free TOML reader for this repository's configuration files: tables ([a.b]
// and [a."b c"]), arrays of tables ([[rule]]) and keys with a string, number, boolean or
// single-line list of strings. It does not cover multiline strings, inline tables or dates; a
// file that uses them needs a real reader.

function readString(text, start) {
  const quote = text[start]
  if (quote === "'") {
    const end = text.indexOf("'", start + 1)
    if (end === -1) throw new Error(`Unterminated string: ${text}`)
    return { value: text.slice(start + 1, end), end: end + 1 }
  }
  let value = ''
  for (let i = start + 1; i < text.length; i++) {
    const char = text[i]
    if (char === '"') return { value, end: i + 1 }
    if (char === '\\') {
      const next = text[++i]
      const escapes = { n: '\n', t: '\t', '"': '"', '\\': '\\', r: '\r' }
      value += escapes[next] ?? next
      continue
    }
    value += char
  }
  throw new Error(`Unterminated string: ${text}`)
}

function onlyComment(text, start) {
  const rest = text.slice(start).trim()
  if (rest !== '' && !rest.startsWith('#')) throw new Error(`Leftover after the value: ${rest}`)
}

function readValue(text) {
  const value = text.trim()
  if (value.startsWith('"') || value.startsWith("'")) {
    const { value: string, end } = readString(value, 0)
    onlyComment(value, end)
    return string
  }
  if (value.startsWith('[')) {
    const items = []
    let i = 1
    for (;;) {
      while (/[\s,]/.test(value[i] ?? '')) i++
      if (value[i] === ']') {
        onlyComment(value, i + 1)
        return items
      }
      if (value[i] !== '"' && value[i] !== "'") throw new Error(`Only lists of strings: ${value}`)
      const { value: item, end } = readString(value, i)
      items.push(item)
      i = end
    }
  }
  const simple = value.replace(/\s+#.*$/, '')
  if (simple === 'true' || simple === 'false') return simple === 'true'
  if (/^[+-]?\d+$/.test(simple)) return Number(simple)
  throw new Error(`Unsupported value: ${value}`)
}

function readKeys(text) {
  const parts = []
  let i = 0
  while (i < text.length) {
    while (text[i] === ' ' || text[i] === '.') i++
    if (i >= text.length) break
    if (text[i] === '"' || text[i] === "'") {
      const { value, end } = readString(text, i)
      parts.push(value)
      i = end
    } else {
      const end = text.slice(i).search(/[ .]|$/)
      parts.push(text.slice(i, i + end))
      i += end
    }
  }
  return parts
}

// Splits "key = value" at the first = outside quotes
function splitAssignment(line) {
  let quote = null
  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    if (quote) {
      if (char === quote) quote = null
    } else if (char === '"' || char === "'") {
      quote = char
    } else if (char === '=') {
      return [line.slice(0, i).trim(), line.slice(i + 1)]
    }
  }
  return null
}

function tableAt(root, keyPath) {
  let current = root
  for (const part of keyPath) {
    current[part] ??= {}
    current = Array.isArray(current[part]) ? current[part].at(-1) : current[part]
  }
  return current
}

export function readToml(text) {
  const root = {}
  let current = root
  for (const [index, raw] of text.split(/\r?\n/).entries()) {
    const line = raw.trim()
    if (line === '' || line.startsWith('#')) continue
    try {
      const array = /^\[\[(.+)\]\]\s*(#.*)?$/.exec(line)
      if (array) {
        const keyPath = readKeys(array[1].trim())
        const parent = tableAt(root, keyPath.slice(0, -1))
        const name = keyPath.at(-1)
        parent[name] ??= []
        current = {}
        parent[name].push(current)
        continue
      }
      const table = /^\[(.+)\]\s*(#.*)?$/.exec(line)
      if (table) {
        current = tableAt(root, readKeys(table[1].trim()))
        continue
      }
      const assignment = splitAssignment(line)
      if (!assignment) throw new Error('line without "key = value"')
      const keys = readKeys(assignment[0])
      tableAt(current, keys.slice(0, -1))[keys.at(-1)] = readValue(assignment[1])
    } catch (error) {
      throw new Error(`TOML, line ${index + 1}: ${error.message}`)
    }
  }
  return root
}
