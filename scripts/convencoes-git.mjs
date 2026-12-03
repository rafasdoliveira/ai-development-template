import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// Regras de commit, branch e PR do "Fluxo de trabalho" do AGENTS.md. Usadas pelos hooks de
// .githooks/ e pelo workflow convencoes-pr.yml. Tipo novo entra aqui, com teste.
export const TIPOS = [
  'feat',
  'fix',
  'docs',
  'style',
  'refactor',
  'perf',
  'test',
  'build',
  'ci',
  'chore',
  'revert',
]
export const BRANCH_DE_TRABALHO = 'develop'
export const BRANCH_DE_PRODUCAO = 'main'
export const TAMANHO_MAXIMO_DO_TITULO = 100

const TIPOS_ACEITOS = new Set(TIPOS)
const BRANCHES_PERMANENTES = new Set([BRANCH_DE_TRABALHO, BRANCH_DE_PRODUCAO])
const BRANCH_DA_ISSUE = /^\d+-[a-z0-9]+(-[a-z0-9]+)*$/
const BRANCH_DE_HOTFIX = /^hotfix\/[a-z0-9]+(-[a-z0-9]+)*$/
// O botão "Revert" do GitHub cria a branch revert-<PR>-<branch> e o título Revert "<título>"
const BRANCH_DE_REVERT = /^revert-\d+-.+$/
const TITULO_DE_REVERT = /^Revert ".+"$/
// A spec aprovada entra na develop num PR só de docs, antes de a issue existir (ADR-004)
const BRANCH_DA_SPEC = /^spec\/(?<numero>\d{3,})-[a-z0-9]+(-[a-z0-9]+)*$/
const TITULO_DA_SPEC = /^docs\(spec-(?<numero>\d{3,})\): (?<descricao>.+)$/
const TITULO = /^(?<tipo>[a-z]+)\((?<issues>#\d+(, #\d+)*)\)(?<quebra>!)?: (?<descricao>.+)$/
// O Dependabot não sabe o número de uma issue: o título dele leva o escopo deps (ou deps-dev)
const TITULO_DE_DEPENDENCIA = /^[a-z]+\(deps(-dev)?\): .+$/
// O PR da develop para a main leva a versão, não uma issue
const TITULO_DE_RELEASE = /^chore\(release\): v\d+\.\d+\.\d+$/
const CABECALHO_DE_COMMIT = /^(?<tipo>[a-z]+)(\((?<escopo>[^()]+)\))?(?<quebra>!)?: (?<descricao>\S.*)$/
// Commits que o próprio git escreve (merge, revert, fixup do rebase) passam sem conferência
const COMMIT_DO_GIT = /^(Merge |Revert "|fixup! |squash! |amend! )/
const COAUTORIA = /^\s*co-authored-by\s*:/im
const MARCA_DE_AGENTE =
  /(generated (with|by)\b.*\b(claude|codex|gemini|copilot|cursor|chatgpt|openai|anthropic))|🤖/i

const EXEMPLO_DE_BRANCH = '21-exportar-vendas-em-csv'
const EXEMPLO_DE_TITULO = 'fix(#21): busca ignora acentos no nome'

const ok = () => ({ ok: true })
const falha = (erro) => ({ ok: false, erro })

export function conferirBranch(nome) {
  if (BRANCHES_PERMANENTES.has(nome) || nome.startsWith('dependabot/')) return ok()
  const padroes = [BRANCH_DA_ISSUE, BRANCH_DA_SPEC, BRANCH_DE_HOTFIX, BRANCH_DE_REVERT]
  if (padroes.some((padrao) => padrao.test(nome))) return ok()
  return falha(
    `Formato esperado: "<issue>-<descrição-em-kebab-case>", sem acento, ex.: "${EXEMPLO_DE_BRANCH}". ` +
      `Crie a branch com gh issue develop <N> --base ${BRANCH_DE_TRABALHO} --name <N>-<slug>.`,
  )
}

export function conferirTitulo(titulo, origem = '') {
  if (TITULO_DE_REVERT.test(titulo)) return ok()
  if (TITULO_DE_DEPENDENCIA.test(titulo)) {
    return origem.startsWith('dependabot/')
      ? ok()
      : falha('O escopo (deps) é só dos PRs do Dependabot. Use "<tipo>(#<issue>): <descrição>".')
  }
  if (TITULO_DE_RELEASE.test(titulo)) {
    return origem === BRANCH_DE_TRABALHO
      ? ok()
      : falha(
          `O título "chore(release): vX.Y.Z" é só do PR da ${BRANCH_DE_TRABALHO} para a ` +
            `${BRANCH_DE_PRODUCAO}. Use "<tipo>(#<issue>): <descrição>".`,
        )
  }
  if (titulo.length > TAMANHO_MAXIMO_DO_TITULO) {
    return falha(`O título tem ${titulo.length} caracteres; o máximo é ${TAMANHO_MAXIMO_DO_TITULO}.`)
  }
  const partes = TITULO.exec(titulo)?.groups ?? TITULO_DA_SPEC.exec(titulo)?.groups
  if (!partes) {
    return falha(`Formato esperado: "<tipo>(#<issue>): <descrição>", ex.: "${EXEMPLO_DE_TITULO}".`)
  }
  if (partes.tipo !== undefined && !TIPOS_ACEITOS.has(partes.tipo)) {
    return falha(`Tipo "${partes.tipo}" inválido. Use um destes: ${TIPOS.join(', ')}.`)
  }
  if (partes.descricao.endsWith('.')) return falha('A descrição não termina com ponto.')
  return ok()
}

// O que as labels do PR precisam do título; null no título fora do padrão
export function partesDoTitulo(titulo, origem = '') {
  if (!conferirTitulo(titulo, origem).ok || TITULO_DE_REVERT.test(titulo)) return null
  if (TITULO_DE_RELEASE.test(titulo)) {
    return { tipo: 'chore', quebra: false, spec: false, release: true }
  }
  const doPr = TITULO.exec(titulo)?.groups
  if (doPr) return { tipo: doPr.tipo, quebra: doPr.quebra === '!', spec: false, release: false }
  const deDependencia = /^(?<tipo>[a-z]+)\(/.exec(titulo)?.groups
  if (TITULO_DE_DEPENDENCIA.test(titulo) && TIPOS_ACEITOS.has(deDependencia?.tipo)) {
    return { tipo: deDependencia.tipo, quebra: false, spec: false, release: false }
  }
  return { tipo: 'docs', quebra: false, spec: true, release: false }
}

export function ehBranchDeHotfix(origem) {
  return BRANCH_DE_HOTFIX.test(origem)
}

export function conferirDestino(base, origem) {
  if (base === BRANCH_DE_TRABALHO) return ok()
  if (base === BRANCH_DE_PRODUCAO) {
    if (origem === BRANCH_DE_TRABALHO || BRANCH_DE_HOTFIX.test(origem)) return ok()
    return falha(
      `PR para a ${BRANCH_DE_PRODUCAO} só sai da ${BRANCH_DE_TRABALHO} ou de hotfix/*. ` +
        `Abra o PR de "${origem}" para a ${BRANCH_DE_TRABALHO}.`,
    )
  }
  return falha(
    `O PR vai para "${base}", mas os PRs voltam para a ${BRANCH_DE_TRABALHO}. Troque a base ` +
      `para ${BRANCH_DE_TRABALHO} (botão Edit ao lado do título do PR) antes do merge.`,
  )
}

export function conferirPrDaSpec(origem, titulo, arquivos) {
  const daBranch = BRANCH_DA_SPEC.exec(origem)?.groups.numero
  const doTitulo = TITULO_DA_SPEC.exec(titulo)?.groups.numero
  if (daBranch === undefined && doTitulo === undefined) return ok()

  if (daBranch === undefined) {
    return falha(
      `O título "docs(spec-${doTitulo}): ..." é só do PR da spec, na branch spec/${doTitulo}-<slug>.`,
    )
  }
  if (doTitulo === undefined) {
    return falha(`O PR da branch "${origem}" leva o título "docs(spec-${daBranch}): <descrição>".`)
  }
  if (daBranch !== doTitulo) {
    return falha(`A branch é da spec ${daBranch}, e o título, da spec ${doTitulo}.`)
  }
  const foraDeDocs = arquivos.filter((arquivo) => !arquivo.startsWith('docs/'))
  if (foraDeDocs.length > 0) {
    return falha(
      `O PR da spec só mexe em docs/. Fora de docs/: ${foraDeDocs.join(', ')}. ` +
        'O código vai na branch da issue que o workflow cria depois do merge.',
    )
  }
  return ok()
}

// O git deixa no arquivo da mensagem as linhas de instrução, que começam com #
function linhasDaMensagem(mensagem) {
  const corte = mensagem.indexOf('# ------------------------ >8 ------------------------')
  const util = corte === -1 ? mensagem : mensagem.slice(0, corte)
  return util.split(/\r?\n/).filter((linha) => !linha.startsWith('#'))
}

export function conferirMensagemDeCommit(mensagem) {
  const linhas = linhasDaMensagem(mensagem)
  const cabecalho = linhas.find((linha) => linha.trim() !== '') ?? ''
  const corpo = linhas.join('\n')

  if (COAUTORIA.test(corpo) || MARCA_DE_AGENTE.test(corpo)) {
    return falha(
      'Remova a linha Co-Authored-By e qualquer marca de agente de IA: os commits não levam ' +
        'coautoria (ADR-003).',
    )
  }
  if (COMMIT_DO_GIT.test(cabecalho)) return ok()
  if (cabecalho.length > TAMANHO_MAXIMO_DO_TITULO) {
    return falha(
      `A primeira linha tem ${cabecalho.length} caracteres; o máximo é ${TAMANHO_MAXIMO_DO_TITULO}.`,
    )
  }
  const partes = CABECALHO_DE_COMMIT.exec(cabecalho)?.groups
  if (!partes) {
    return falha(`Formato esperado: "<tipo>(#<issue>): <descrição>", ex.: "${EXEMPLO_DE_TITULO}".`)
  }
  if (!TIPOS_ACEITOS.has(partes.tipo)) {
    return falha(`Tipo "${partes.tipo}" inválido. Use um destes: ${TIPOS.join(', ')}.`)
  }
  if (partes.descricao.endsWith('.')) return falha('A descrição não termina com ponto.')
  return ok()
}

function branchAtual() {
  return execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8' }).trim()
}

function relatar(oQue, valor, resultado) {
  if (resultado.ok) return
  process.stderr.write(
    `${oQue} fora do padrão: "${valor}"\n${resultado.erro}\nVeja "Fluxo de trabalho" no AGENTS.md.\n`,
  )
  process.exit(1)
}

function principal() {
  const [comando, ...argumentos] = process.argv.slice(2)

  if (comando === 'branch') {
    const nome = argumentos[0] ?? branchAtual()
    // HEAD solto (rebase, bisect): não há branch para conferir
    if (nome === 'HEAD') return
    return relatar('Nome de branch', nome, conferirBranch(nome))
  }
  if (comando === 'commit' && argumentos.length === 1) {
    const mensagem = readFileSync(argumentos[0], 'utf8')
    const primeira = linhasDaMensagem(mensagem).find((linha) => linha.trim() !== '') ?? ''
    return relatar('Mensagem de commit', primeira, conferirMensagemDeCommit(mensagem))
  }
  if (comando === 'titulo' && (argumentos.length === 1 || argumentos.length === 2)) {
    const [titulo, origem] = argumentos
    return relatar('Título do PR', titulo, conferirTitulo(titulo, origem))
  }
  if (comando === 'destino' && argumentos.length === 2) {
    const [base, origem] = argumentos
    return relatar('Branch de destino', base, conferirDestino(base, origem))
  }
  if (comando === 'spec' && argumentos.length === 3) {
    const [origem, titulo, listaDeArquivos] = argumentos
    const arquivos = readFileSync(listaDeArquivos, 'utf8').split('\n').filter(Boolean)
    return relatar('PR da spec', origem, conferirPrDaSpec(origem, titulo, arquivos))
  }

  process.stderr.write(
    'Uso:\n' +
      '  node scripts/convencoes-git.mjs branch [nome]\n' +
      '  node scripts/convencoes-git.mjs commit <arquivo da mensagem>\n' +
      '  node scripts/convencoes-git.mjs titulo "<título do PR>" [origem]\n' +
      '  node scripts/convencoes-git.mjs destino <base> <origem>\n' +
      '  node scripts/convencoes-git.mjs spec <origem> "<título do PR>" <arquivo com a lista>\n',
  )
  process.exit(2)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) principal()
