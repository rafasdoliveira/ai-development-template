import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { conferirPermissoes, lerConfiguracoes } from './permissoes.mjs'

// Aplica um perfil de perfis/<nome>/ (ADR-007): a partir de um perfil.json, gera as regras nos
// formatos de cada ferramenta de IA e acrescenta os trechos de .gitignore, hook, Dependabot e CI.
// Idempotente: cada trecho fica entre marcadores, e um perfil já aplicado não é repetido.
export const PASTA_DE_PERFIS = 'perfis'
const DECISOES_DO_CLAUDE = { bloquear: 'deny', perguntar: 'ask', liberar: 'allow' }
const DECISOES_DO_CODEX = { bloquear: 'forbidden', perguntar: 'prompt', liberar: 'allow' }
const DECISOES_DO_GEMINI = {
  bloquear: ['deny', 900],
  perguntar: ['ask_user', 500],
  liberar: ['allow', 100],
}
const JUSTIFICATIVAS = {
  bloquear: 'Bloqueado pelo perfil: peça ao usuário para executar manualmente.',
  perguntar: 'Instala, remove ou altera dependências: confirme com o usuário.',
  liberar: 'Verificação do projeto.',
}
const TABELA_DE_ARQUIVOS_DO_CODEX = /^\[permissions\.[^\]]+\.filesystem\.":workspace_roots"\]\s*$/

const abertura = (nome) => `>>> perfil: ${nome}`
const fechamento = (nome) => `<<< perfil: ${nome}`

export function lerPerfil(raiz, nome) {
  const pasta = path.join(raiz, PASTA_DE_PERFIS, nome)
  const arquivo = path.join(pasta, 'perfil.json')
  if (!existsSync(arquivo)) {
    throw new Error(`Perfil "${nome}" não existe. Disponíveis: ${listarPerfis(raiz).join(', ')}`)
  }
  const perfil = JSON.parse(readFileSync(arquivo, 'utf8'))
  const ci = path.join(pasta, 'ci.yml')
  return { ...perfil, nome, ci: existsSync(ci) ? readFileSync(ci, 'utf8') : '' }
}

export function listarPerfis(raiz) {
  const pasta = path.join(raiz, PASTA_DE_PERFIS)
  if (!existsSync(pasta)) return []
  return readdirSync(pasta)
    .filter((nome) => !nome.startsWith('_') && existsSync(path.join(pasta, nome, 'perfil.json')))
    .sort()
}

function* comandosDoPerfil(perfil) {
  for (const [decisao, prefixos] of Object.entries(perfil.comandos ?? {})) {
    if (!DECISOES_DO_CLAUDE[decisao]) throw new Error(`Decisão desconhecida no perfil: ${decisao}`)
    for (const prefixo of prefixos) yield { decisao, prefixo: prefixo.trim().replaceAll(/\s+/g, ' ') }
  }
}

// Um exemplo concreto para cada glob: *.db vira exemplo.db e dados/exemplo.db
function exemplosDoGlob(glob) {
  const concreto = glob.replaceAll('**/', '').replaceAll('*', 'exemplo').replace(/\/$/, '/exemplo')
  return glob.includes('/') ? [concreto] : [concreto, `pasta/${concreto}`]
}

// ------------------------------------------------------------- geradores (puros, testados)

export function regrasDoClaude(perfil) {
  const regras = { deny: [], ask: [], allow: [] }
  for (const { decisao, prefixo } of comandosDoPerfil(perfil)) {
    for (const shell of ['Bash', 'PowerShell']) {
      regras[DECISOES_DO_CLAUDE[decisao]].push(`${shell}(${prefixo})`, `${shell}(${prefixo} *)`)
    }
  }
  for (const glob of perfil.arquivosBloqueados ?? []) {
    for (const ferramenta of ['Read', 'Edit']) {
      regras.deny.push(`${ferramenta}(./${glob})`, `${ferramenta}(./**/${glob})`)
    }
  }
  return regras
}

export function regrasDoCodex(perfil) {
  return [...comandosDoPerfil(perfil)]
    .map(({ decisao, prefixo }) =>
      [
        'prefix_rule(',
        `    pattern = ${JSON.stringify(prefixo.split(' '))},`,
        `    decision = "${DECISOES_DO_CODEX[decisao]}",`,
        `    justification = "${JUSTIFICATIVAS[decisao]}",`,
        `    match = [${JSON.stringify(prefixo)}],`,
        ')',
      ].join('\n'),
    )
    .join('\n\n')
}

export function regrasDoGemini(perfil) {
  return [...comandosDoPerfil(perfil)]
    .map(({ decisao, prefixo }) => {
      const [decision, priority] = DECISOES_DO_GEMINI[decisao]
      return [
        '[[rule]]',
        'toolName = "run_shell_command"',
        `commandPrefix = ${JSON.stringify(prefixo)}`,
        `decision = "${decision}"`,
        `priority = ${priority}`,
      ].join('\n')
    })
    .join('\n\n')
}

export function exemplosDoPerfil(perfil) {
  const exemplos = { comandos: {}, arquivos: {} }
  for (const { decisao, prefixo } of comandosDoPerfil(perfil)) {
    ;(exemplos.comandos[decisao] ??= []).push(prefixo)
  }
  for (const glob of perfil.arquivosBloqueados ?? []) {
    ;(exemplos.arquivos.bloquear ??= []).push(...exemplosDoGlob(glob))
  }
  return exemplos
}

export function entradaDoDependabot(ecossistema) {
  return [
    `  - package-ecosystem: ${ecossistema}`,
    '    directory: /',
    '    target-branch: develop',
    '    schedule:',
    '      interval: weekly',
    '      day: monday',
    '    commit-message:',
    '      prefix: chore',
    '      include: scope',
    '    labels:',
    '      - chore',
    '      - dependencies',
    '    groups:',
    '      minor-e-patch:',
    '        update-types: [minor, patch]',
  ].join('\n')
}

// ------------------------------------------------------------- aplicação nos arquivos

// Acrescenta o bloco entre marcadores, uma vez só; devolve false se o perfil já estava lá
export function acrescentarBloco(texto, nome, conteudo, comentario = '#') {
  if (texto.includes(`${comentario} ${abertura(nome)}`)) return null
  const separador = texto.endsWith('\n') ? '' : '\n'
  return (
    `${texto}${separador}\n${comentario} ${abertura(nome)} (scripts/aplicar-perfil.mjs)\n` +
    `${conteudo.trimEnd()}\n${comentario} ${fechamento(nome)}\n`
  )
}

export function mesclarListas(destino, origem) {
  for (const [chave, valores] of Object.entries(origem)) {
    destino[chave] = [...new Set([...(destino[chave] ?? []), ...valores])]
  }
  return destino
}

function editarTexto(raiz, relativo, editar) {
  const arquivo = path.join(raiz, relativo)
  if (!existsSync(arquivo)) return `${relativo}: não existe, pulado`
  const novo = editar(readFileSync(arquivo, 'utf8'))
  if (novo === null) return `${relativo}: já tinha o perfil`
  writeFileSync(arquivo, novo)
  return `${relativo}: atualizado`
}

function editarJson(raiz, relativo, editar) {
  return editarTexto(raiz, relativo, (texto) => {
    const antes = JSON.stringify(JSON.parse(texto))
    const dados = editar(JSON.parse(texto))
    return JSON.stringify(dados) === antes ? null : `${JSON.stringify(dados, null, 2)}\n`
  })
}

function acrescentarArquivosAoCodex(texto, perfil) {
  const globs = perfil.arquivosBloqueados ?? []
  if (globs.length === 0) return null
  const cabecalhos = texto.split('\n').filter((linha) => /^\[/.test(linha.trim()))
  if (!TABELA_DE_ARQUIVOS_DO_CODEX.test(cabecalhos.at(-1)?.trim() ?? '')) {
    throw new Error(
      '.codex/config.toml: a tabela filesystem.":workspace_roots" precisa ser a última do arquivo',
    )
  }
  const linhas = globs.flatMap((glob) => [`"${glob}" = "deny"`, `"**/${glob}" = "deny"`])
  return acrescentarBloco(texto, perfil.nome, linhas.join('\n'))
}

export function aplicarPerfil(raiz, nome) {
  const perfil = lerPerfil(raiz, nome)
  const relatorio = [
    editarJson(raiz, '.claude/settings.json', (configuracao) => {
      mesclarListas((configuracao.permissions ??= {}), regrasDoClaude(perfil))
      return configuracao
    }),
    editarTexto(raiz, '.codex/rules/default.rules', (texto) =>
      perfil.comandos ? acrescentarBloco(texto, nome, regrasDoCodex(perfil)) : null,
    ),
    editarTexto(raiz, '.codex/config.toml', (texto) => acrescentarArquivosAoCodex(texto, perfil)),
    editarTexto(raiz, '.gemini/policies/project.toml', (texto) =>
      perfil.comandos ? acrescentarBloco(texto, nome, regrasDoGemini(perfil)) : null,
    ),
    editarTexto(raiz, '.geminiignore', (texto) =>
      perfil.arquivosBloqueados?.length
        ? acrescentarBloco(texto, nome, perfil.arquivosBloqueados.join('\n'))
        : null,
    ),
    editarJson(raiz, '.agents/permissoes.json', (exemplos) => {
      const doPerfil = exemplosDoPerfil(perfil)
      mesclarListas((exemplos.comandos ??= {}), doPerfil.comandos)
      mesclarListas((exemplos.arquivos ??= {}), doPerfil.arquivos)
      return exemplos
    }),
    editarTexto(raiz, '.gitignore', (texto) =>
      perfil.gitignore?.length ? acrescentarBloco(texto, nome, perfil.gitignore.join('\n')) : null,
    ),
    editarTexto(raiz, '.githooks/pre-commit', (texto) =>
      perfil.preCommit?.length ? acrescentarBloco(texto, nome, perfil.preCommit.join('\n')) : null,
    ),
    editarTexto(raiz, '.github/dependabot.yml', (texto) =>
      perfil.dependabot?.length
        ? acrescentarBloco(texto, nome, perfil.dependabot.map(entradaDoDependabot).join('\n'))
        : null,
    ),
    // O job entra no fim do ci.yml, onde está a lista de jobs
    editarTexto(raiz, '.github/workflows/ci.yml', (texto) =>
      perfil.ci ? acrescentarBloco(texto, nome, perfil.ci) : null,
    ),
  ]
  return { perfil, relatorio }
}

function principal() {
  const raiz = process.cwd()
  const [nome] = process.argv.slice(2)
  if (!nome || nome === '--listar') {
    const perfis = listarPerfis(raiz)
    process.stdout.write(
      'Uso: node scripts/aplicar-perfil.mjs <perfil>\n\nPerfis:\n' +
        perfis.map((p) => `  ${p}: ${lerPerfil(raiz, p).descricao ?? ''}`).join('\n') +
        '\n',
    )
    process.exit(nome ? 0 : 2)
  }

  const { perfil, relatorio } = aplicarPerfil(raiz, nome)
  process.stdout.write(`Perfil ${perfil.nome}:\n${relatorio.map((linha) => `  ${linha}`).join('\n')}\n`)

  const exemplos = JSON.parse(readFileSync(path.join(raiz, '.agents/permissoes.json'), 'utf8'))
  const divergencias = conferirPermissoes(lerConfiguracoes(raiz), exemplos)
  if (divergencias.length > 0) {
    process.stderr.write(
      `\n${divergencias.length} exemplos com decisão diferente entre as ferramentas: ` +
        'rode node scripts/permissoes.mjs para ver.\n',
    )
    process.exit(1)
  }
  process.stdout.write(
    '\nPermissões conferidas. Falta: a tabela "Comandos" e o passo 4 do AGENTS.md ' +
      `(sugestões em perfis/${perfil.nome}/README.md) e revisar o job de CI acrescentado.\n`,
  )
}

if (process.argv[1] === fileURLToPath(import.meta.url)) principal()
