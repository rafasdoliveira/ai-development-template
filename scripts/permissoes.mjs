import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { lerToml } from './toml.mjs'

// Confere se o Claude Code, o Codex e o Gemini CLI tomam a mesma decisão para os exemplos de
// .agents/permissoes.json (ADR-006). Cada ferramenta continua com o próprio arquivo; este script
// só lê os três e simula a decisão de cada um.
export const ARQUIVO_DE_EXEMPLOS = '.agents/permissoes.json'
export const DECISOES = ['bloquear', 'perguntar', 'liberar']

const ORDEM = { bloquear: 3, perguntar: 2, liberar: 1 }
const maisRestritiva = (decisoes) =>
  decisoes.reduce((atual, nova) => (ORDEM[nova] > ORDEM[atual] ? nova : atual))

const escaparRegex = (texto) => texto.replaceAll(/[.+?^${}()|[\]\\]/g, '\\$&')

// Glob de caminho relativo à raiz: ** atravessa pastas, * e ? não
export function globParaRegex(glob) {
  let regex = ''
  for (let i = 0; i < glob.length; i++) {
    if (glob.startsWith('**/', i)) {
      regex += '(?:.*/)?'
      i += 2
    } else if (glob.startsWith('**', i)) {
      regex += '.*'
      i += 1
    } else if (glob[i] === '*') regex += '[^/]*'
    else if (glob[i] === '?') regex += '[^/]'
    else regex += escaparRegex(glob[i])
  }
  // O padrão casa o próprio caminho ou uma pasta acima dele (logs casa logs/app.log)
  return new RegExp(`^${regex}(?:/.*)?$`)
}

// ---------------------------------------------------------------- Claude Code

function regraDoClaude(entrada) {
  const partes = /^(?<ferramenta>\w+)\((?<especificacao>.*)\)$/.exec(entrada)?.groups
  if (!partes) return null
  const { ferramenta, especificacao } = partes
  if (ferramenta === 'Read' || ferramenta === 'Edit') {
    return { ferramenta, casa: globParaRegex(especificacao.replace(/^\.\//, '')) }
  }
  const regex = especificacao.split('*').map(escaparRegex).join('.*')
  return { ferramenta, casa: new RegExp(`^${regex}$`) }
}

export function decisaoDoClaude(configuracao, { tipo, valor, shell = 'Bash' }) {
  const ferramentas = tipo === 'comando' ? [shell] : ['Read']
  const achadas = []
  for (const [lista, decisao] of [
    ['deny', 'bloquear'],
    ['ask', 'perguntar'],
    ['allow', 'liberar'],
  ]) {
    for (const entrada of configuracao.permissions?.[lista] ?? []) {
      const regra = regraDoClaude(entrada)
      if (regra && ferramentas.includes(regra.ferramenta) && regra.casa.test(valor)) {
        achadas.push(decisao)
      }
    }
  }
  // Sem regra, o Claude Code pergunta antes de rodar um comando e lê arquivos do projeto
  if (achadas.length === 0) return tipo === 'comando' ? 'perguntar' : 'liberar'
  return maisRestritiva(achadas)
}

// ---------------------------------------------------------------- Codex

function fecharColchete(texto, inicio) {
  let profundidade = 0
  let aspas = false
  for (let i = inicio; i < texto.length; i++) {
    const caractere = texto[i]
    if (aspas) {
      if (caractere === '\\') i++
      else if (caractere === '"') aspas = false
    } else if (caractere === '"') aspas = true
    else if (caractere === '[') profundidade++
    else if (caractere === ']' && --profundidade === 0) return i
  }
  throw new Error('Colchete sem fechamento no .codex/rules')
}

// O .rules é Starlark; aqui só interessam o pattern e a decision de cada prefix_rule
export function lerRegrasDoCodex(texto) {
  const semComentarios = texto
    .split('\n')
    .map((linha) => (linha.trimStart().startsWith('#') ? '' : linha))
    .join('\n')
  const regras = []
  for (const bloco of semComentarios.split(/\bprefix_rule\(/).slice(1)) {
    const inicio = bloco.search(/\bpattern\s*=\s*\[/)
    const decisao = /\bdecision\s*=\s*"(\w+)"/.exec(bloco)?.[1]
    if (inicio === -1 || !decisao) continue
    const abre = bloco.indexOf('[', inicio)
    const lista = bloco.slice(abre, fecharColchete(bloco, abre) + 1).replaceAll(/,(\s*\])/g, '$1')
    regras.push({ padrao: JSON.parse(lista), decisao })
  }
  return regras
}

const DECISAO_DO_CODEX = { forbidden: 'bloquear', prompt: 'perguntar', allow: 'liberar' }

export function decisaoDoCodex({ regras, sistemaDeArquivos }, { tipo, valor }) {
  if (tipo === 'arquivo') {
    const negado = Object.entries(sistemaDeArquivos).some(
      ([glob, acesso]) => acesso === 'deny' && globParaRegex(glob).test(valor),
    )
    return negado ? 'bloquear' : 'liberar'
  }
  const palavras = valor.trim().split(/\s+/)
  const achadas = regras
    .filter(({ padrao }) =>
      padrao.every((esperado, i) =>
        Array.isArray(esperado) ? esperado.includes(palavras[i]) : esperado === palavras[i],
      ),
    )
    .map(({ decisao }) => DECISAO_DO_CODEX[decisao])
  // Sem regra, a decisão depende do modo de aprovação de cada pessoa: exige regra explícita
  return achadas.length === 0 ? 'indefinida' : maisRestritiva(achadas)
}

// ---------------------------------------------------------------- Gemini CLI

const DECISAO_DO_GEMINI = { deny: 'bloquear', ask_user: 'perguntar', allow: 'liberar' }

function ignoradoPeloGemini(linhas, caminho) {
  return linhas.some((linha) => {
    const padrao = linha.trim()
    if (padrao === '' || padrao.startsWith('#') || padrao.startsWith('!')) return false
    const semBarra = padrao.replace(/\/$/, '')
    // Como no .gitignore: sem barra no meio, o padrão vale em qualquer pasta
    return globParaRegex(semBarra.includes('/') ? semBarra : `**/${semBarra}`).test(caminho)
  })
}

function regraDoGeminiCasa(regra, { tipo, valor }) {
  const ferramentas = [regra.toolName].flat()
  if (tipo === 'comando') {
    if (!ferramentas.includes('run_shell_command')) return false
    if (regra.commandPrefix !== undefined) {
      return valor === regra.commandPrefix || valor.startsWith(`${regra.commandPrefix} `)
    }
    if (regra.commandRegex !== undefined) return new RegExp(regra.commandRegex).test(valor)
    return true
  }
  if (!ferramentas.includes('read_file')) return false
  if (regra.argsPattern === undefined) return true
  return new RegExp(regra.argsPattern).test(JSON.stringify({ file_path: valor }))
}

export function decisaoDoGemini({ politica, configuracao, ignorados }, exemplo) {
  const { tipo, valor } = exemplo
  if (tipo === 'arquivo' && ignoradoPeloGemini(ignorados, valor)) return 'bloquear'
  if (tipo === 'comando') {
    const excluidos = (configuracao.tools?.exclude ?? [])
      .map((item) => /^run_shell_command\((.+)\)$/.exec(item)?.[1])
      .filter(Boolean)
    if (excluidos.some((prefixo) => valor === prefixo || valor.startsWith(`${prefixo} `))) {
      return 'bloquear'
    }
  }
  const regras = (politica.rule ?? []).filter((regra) => regraDoGeminiCasa(regra, exemplo))
  if (regras.length === 0) return tipo === 'comando' ? 'perguntar' : 'liberar'
  const prioridade = Math.max(...regras.map(({ priority = 0 }) => priority))
  return maisRestritiva(
    regras
      .filter(({ priority = 0 }) => priority === prioridade)
      .map(({ decision }) => DECISAO_DO_GEMINI[decision]),
  )
}

// ---------------------------------------------------------------- Conferência

export function lerConfiguracoes(raiz) {
  const ler = (arquivo) => readFileSync(path.join(raiz, arquivo), 'utf8')
  const lerSeExistir = (arquivo) => (existsSync(path.join(raiz, arquivo)) ? ler(arquivo) : '')
  const codex = lerToml(ler('.codex/config.toml'))
  const perfil = codex.permissions?.[codex.default_permissions] ?? {}
  return {
    claude: JSON.parse(ler('.claude/settings.json')),
    codex: {
      regras: lerRegrasDoCodex(ler('.codex/rules/default.rules')),
      sistemaDeArquivos: perfil.filesystem?.[':workspace_roots'] ?? {},
    },
    gemini: {
      politica: lerToml(ler('.gemini/policies/project.toml')),
      configuracao: JSON.parse(ler('.gemini/settings.json')),
      ignorados: lerSeExistir('.geminiignore').split(/\r?\n/),
    },
  }
}

export function listarExemplos(exemplos) {
  const lista = []
  for (const [tipo, chave] of [
    ['comando', 'comandos'],
    ['arquivo', 'arquivos'],
  ]) {
    for (const [esperada, valores] of Object.entries(exemplos[chave] ?? {})) {
      if (!DECISOES.includes(esperada)) {
        throw new Error(`Decisão desconhecida em ${chave}: "${esperada}" (use ${DECISOES.join(', ')})`)
      }
      if (tipo === 'arquivo' && esperada === 'perguntar') {
        throw new Error('Arquivos só aceitam "bloquear" ou "liberar"')
      }
      for (const valor of valores) lista.push({ tipo, valor, esperada })
    }
  }
  return lista
}

export function conferirPermissoes(configuracoes, exemplos) {
  const divergencias = []
  for (const exemplo of listarExemplos(exemplos)) {
    const decisoes = {
      'Claude Code (Bash)': decisaoDoClaude(configuracoes.claude, { ...exemplo, shell: 'Bash' }),
      'Codex': decisaoDoCodex(configuracoes.codex, exemplo),
      'Gemini CLI': decisaoDoGemini(configuracoes.gemini, exemplo),
    }
    if (exemplo.tipo === 'comando') {
      decisoes['Claude Code (PowerShell)'] = decisaoDoClaude(configuracoes.claude, {
        ...exemplo,
        shell: 'PowerShell',
      })
    }
    const erradas = Object.entries(decisoes).filter(([, decisao]) => decisao !== exemplo.esperada)
    if (erradas.length > 0) divergencias.push({ ...exemplo, decisoes })
  }
  return divergencias
}

function principal() {
  const raiz = process.cwd()
  const exemplos = JSON.parse(readFileSync(path.join(raiz, ARQUIVO_DE_EXEMPLOS), 'utf8'))
  const divergencias = conferirPermissoes(lerConfiguracoes(raiz), exemplos)
  const total = listarExemplos(exemplos).length

  if (divergencias.length === 0) {
    process.stdout.write(`Permissões equivalentes nas três ferramentas (${total} exemplos).\n`)
    return
  }
  process.stderr.write(`${divergencias.length} de ${total} exemplos com decisão diferente:\n\n`)
  for (const { tipo, valor, esperada, decisoes } of divergencias) {
    process.stderr.write(`  ${tipo} "${valor}": esperado ${esperada}\n`)
    for (const [ferramenta, decisao] of Object.entries(decisoes)) {
      process.stderr.write(`    ${decisao === esperada ? 'ok  ' : 'ERRO'} ${ferramenta}: ${decisao}\n`)
    }
  }
  process.stderr.write(
    '\nAjuste o arquivo da ferramenta que diverge (docs/agentes/ferramentas.md) ou o exemplo em ' +
      `${ARQUIVO_DE_EXEMPLOS}.\n`,
  )
  process.exit(1)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) principal()
