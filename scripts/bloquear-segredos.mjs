import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// Roda no hook pre-commit. Achado falso vira ajuste aqui, com teste, nunca --no-verify.
const ARQUIVOS_PROIBIDOS = [
  {
    motivo: 'arquivo .env',
    testar: (nome) => /^\.env([._].+)?$/.test(nome) && nome !== '.env.example',
  },
  { motivo: 'chave privada', testar: (nome) => /\.(pem|key|p12|pfx)$/.test(nome) },
  { motivo: 'chave SSH', testar: (nome) => /^id_(rsa|ed25519|ecdsa|dsa)$/.test(nome) },
  { motivo: 'banco de dados local', testar: (nome) => /\.(db|sqlite3?)$/.test(nome) },
]

const SEGREDOS = [
  { motivo: 'chave privada', regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { motivo: 'chave de acesso AWS', regex: /\bAKIA[0-9A-Z]{16}\b/ },
  {
    motivo: 'token do GitHub',
    regex: /\b(gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,})\b/,
  },
  { motivo: 'chave de API do Google', regex: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { motivo: 'token do Slack', regex: /\bxox[abprs]-[0-9A-Za-z-]{10,}\b/ },
  { motivo: 'token do SonarQube', regex: /\bsq[apu]_[0-9a-f]{40}\b/ },
  { motivo: 'chave da OpenAI', regex: /\bsk-(proj-)?[A-Za-z0-9_-]{32,}\b/ },
  { motivo: 'chave da Anthropic', regex: /\bsk-ant-[A-Za-z0-9_-]{32,}\b/ },
  { motivo: 'chave do Stripe', regex: /\b[rs]k_live_[0-9A-Za-z]{20,}\b/ },
  { motivo: 'JWT', regex: /\beyJ[0-9A-Za-z_-]{10,}\.eyJ[0-9A-Za-z_-]{10,}\.[0-9A-Za-z_-]{10,}/ },
]

export function arquivosProibidos(arquivos) {
  return arquivos.flatMap((arquivo) => {
    const regra = ARQUIVOS_PROIBIDOS.find(({ testar }) => testar(path.basename(arquivo)))
    return regra ? [{ arquivo, motivo: regra.motivo }] : []
  })
}

// Só as linhas adicionadas contam: remover um segredo antigo não pode bloquear o commit
export function segredosNoDiff(diff) {
  const achados = []
  let arquivo = ''
  let linha = 0

  for (const trecho of diff.split('\n')) {
    if (trecho.startsWith('+++ ')) {
      arquivo = trecho.replace(/^\+\+\+ (b\/)?/, '')
      continue
    }
    const inicio = /^@@ -\d+(?:,\d+)? \+(\d+)/.exec(trecho)
    if (inicio) {
      linha = Number(inicio[1])
      continue
    }
    if (!trecho.startsWith('+')) continue

    const segredo = SEGREDOS.find(({ regex }) => regex.test(trecho))
    if (segredo) achados.push({ arquivo, linha, motivo: segredo.motivo })
    linha += 1
  }

  return achados
}

function git(...argumentos) {
  return execFileSync('git', argumentos, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
}

function conferirStage() {
  const arquivos = git('diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z')
    .split('\0')
    .filter(Boolean)
  const diff = git(
    'diff',
    '--cached',
    '--unified=0',
    '--no-color',
    '--diff-filter=ACMR',
    '--no-ext-diff',
  )
  return [...arquivosProibidos(arquivos), ...segredosNoDiff(diff)]
}

function principal() {
  if (!process.argv.includes('--git')) {
    process.stderr.write('Uso: node scripts/bloquear-segredos.mjs --git\n')
    process.exit(2)
  }

  const achados = conferirStage()
  if (achados.length === 0) return

  process.stderr.write('Possível segredo no commit. Commit bloqueado:\n')
  for (const { arquivo, linha, motivo } of achados) {
    process.stderr.write(`  ${arquivo}${linha ? `:${linha}` : ''}  ${motivo}\n`)
  }
  process.stderr.write(
    'Tire do stage (git restore --staged <arquivo>) e leve o valor para uma variável de ambiente.\n',
  )
  process.exit(1)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) principal()
