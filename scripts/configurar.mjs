import { execFileSync } from 'node:child_process'
import {
  chmodSync,
  existsSync,
  lstatSync,
  readdirSync,
  readFileSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// Roda uma vez por clone (node scripts/configurar.mjs). Idempotente: rodar de novo não estraga
// nada. Liga os hooks de .githooks/ e cria o link .claude/skills -> ../.agents/skills.
export const PASTA_DE_HOOKS = '.githooks'
export const LINK = '.claude/skills'
export const ALVO = '../.agents/skills'

export const AVISO_SEM_PERMISSAO =
  `Não foi possível criar o link ${LINK}: no Windows, ative o Modo de Desenvolvedor ` +
  '(Configurações → Sistema → Para desenvolvedores) e rode node scripts/configurar.mjs de novo.'

function gitPadrao(raiz, ...argumentos) {
  return execFileSync('git', argumentos, { cwd: raiz, encoding: 'utf8' }).trim()
}

export function ligarHooks(raiz, { git = gitPadrao } = {}) {
  if (!existsSync(path.join(raiz, PASTA_DE_HOOKS))) return { situacao: 'sem-pastas' }
  let atual = ''
  try {
    atual = git(raiz, 'config', '--get', 'core.hooksPath')
  } catch {
    // Sem core.hooksPath definido: o git usa .git/hooks
  }
  if (atual === PASTA_DE_HOOKS) return { situacao: 'ok' }
  if (atual !== '') {
    return {
      situacao: 'outro',
      mensagem:
        `core.hooksPath já aponta para "${atual}" (ex.: Husky). Os hooks de ${PASTA_DE_HOOKS}/ ` +
        'não foram ligados: chame-os de lá (ver docs/agentes/ferramentas.md).',
    }
  }
  git(raiz, 'config', 'core.hooksPath', PASTA_DE_HOOKS)
  for (const hook of readdirSync(path.join(raiz, PASTA_DE_HOOKS))) {
    try {
      chmodSync(path.join(raiz, PASTA_DE_HOOKS, hook), 0o755)
    } catch {
      // No Windows o git não depende do bit de execução
    }
  }
  return { situacao: 'corrigido', mensagem: `Hooks ligados: core.hooksPath = ${PASTA_DE_HOOKS}.` }
}

// Só link simbólico: uma junção do Windows funcionaria sem o Modo de Desenvolvedor, mas o git a
// vê como pasta, e um git add -A commitaria as skills dentro de .claude/skills
function criarLinkPadrao(link) {
  symlinkSync(ALVO, link, 'dir')
}

// No Windows, o git sem core.symlinks traz o link como um arquivo de texto com o caminho, e o
// Claude Code fica sem as skills, sem erro nenhum
export function vincularSkills(raiz, { git = gitPadrao, criarLink = criarLinkPadrao } = {}) {
  const link = path.join(raiz, LINK)
  if (!existsSync(path.join(raiz, '.agents', 'skills')) || !existsSync(path.dirname(link))) {
    return { situacao: 'sem-pastas' }
  }

  let info
  try {
    info = lstatSync(link)
  } catch {
    info = null
  }
  if (info?.isSymbolicLink()) return { situacao: 'ok' }
  if (info && !(info.isFile() && readFileSync(link, 'utf8').trim() === ALVO)) {
    return { situacao: 'desconhecido', mensagem: `${LINK} não é o link esperado; não foi alterado.` }
  }

  if (info) unlinkSync(link)
  try {
    criarLink(link)
  } catch {
    // Devolve o arquivo como o git o trouxe, para o git status continuar limpo
    if (info) writeFileSync(link, ALVO)
    return { situacao: 'sem-permissao', mensagem: AVISO_SEM_PERMISSAO }
  }
  try {
    // Para o próximo checkout do git já trazer o link
    git(raiz, 'config', 'core.symlinks', 'true')
  } catch {
    // Fora de um repositório git: o link já foi criado
  }
  return { situacao: 'corrigido', mensagem: `${LINK} criado como link para ${ALVO}.` }
}

export function configurar(raiz = process.cwd()) {
  let falhou = false
  for (const [nome, passo] of [
    ['hooks', ligarHooks],
    ['skills', vincularSkills],
  ]) {
    try {
      const { situacao, mensagem } = passo(raiz)
      process.stdout.write(`${nome}: ${mensagem ?? situacao}\n`)
      if (situacao === 'sem-permissao' || situacao === 'desconhecido') falhou = true
    } catch (erro) {
      process.stderr.write(`${nome}: ${erro.message}\n`)
      falhou = true
    }
  }
  return falhou ? 1 : 0
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = configurar()
