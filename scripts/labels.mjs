import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { ehBranchDeHotfix, partesDoTitulo, TIPOS } from './convencoes-git.mjs'
import { ambienteDoGitHub, chamarApi, listarTudo } from './github.mjs'

const ARQUIVO_DE_LABELS = '.github/labels.json'
const PREFIXO_DE_AREA = 'área: '
const MARCAS_AUTOMATICAS = new Set(['breaking', 'hotfix', 'release', 'spec'])
const TIPOS_AUTOMATICOS = new Set(TIPOS)

// PREENCHER: como os arquivos do PR viram labels de área. Cada regra recebe o caminho e devolve
// o nome da área (sem o prefixo) ou null. Toda área usada precisa estar no .github/labels.json
// como "área: <nome>", senão não é aplicada. Exemplo para um projeto organizado por feature:
//   (arquivo) => /^src\/features\/([^/]+)\//.exec(arquivo)?.[1] ?? null,
//   (arquivo) => (arquivo.startsWith('src/shared/') ? 'shared' : null),
export const REGRAS_DE_AREA = [(arquivo) => (arquivo.startsWith('docs/') ? 'docs' : null)]

// Só estas o workflow tira do PR; as manuais (agent, bloqueada...) ficam como estão
export function ehAutomatica(nome) {
  return (
    TIPOS_AUTOMATICOS.has(nome) || MARCAS_AUTOMATICAS.has(nome) || nome.startsWith(PREFIXO_DE_AREA)
  )
}

export function validarLabels(labels) {
  const erros = []
  const vistas = new Set()
  for (const { name: nome, color: cor, description: descricao } of labels) {
    if (!nome || nome !== nome.trim()) erros.push(`Nome inválido: "${nome}"`)
    if (vistas.has(nome)) erros.push(`Label repetida: "${nome}"`)
    if (!/^[0-9a-f]{6}$/.test(cor ?? '')) {
      erros.push(`Cor inválida em "${nome}": use 6 dígitos hexadecimais minúsculos, sem #`)
    }
    if (!descricao || descricao.length > 100) {
      erros.push(`Descrição vazia ou com mais de 100 caracteres em "${nome}"`)
    }
    vistas.add(nome)
  }
  for (const tipo of TIPOS) {
    if (!vistas.has(tipo)) erros.push(`Falta a label do tipo "${tipo}" (scripts/convencoes-git.mjs)`)
  }
  for (const marca of MARCAS_AUTOMATICAS) {
    if (!vistas.has(marca)) erros.push(`Falta a label automática "${marca}"`)
  }
  return erros
}

function areaDoArquivo(arquivo, regras) {
  for (const regra of regras) {
    const area = regra(arquivo)
    if (area) return `${PREFIXO_DE_AREA}${area}`
  }
  return null
}

export function labelsDoPr({ titulo, origem, arquivos }, regras = REGRAS_DE_AREA) {
  const labels = new Set()
  const partes = partesDoTitulo(titulo, origem)
  // O PR de release traz tudo o que entrou na develop: as áreas já estão nos PRs de cada mudança
  if (partes?.release) return [partes.tipo, 'release']
  if (partes) {
    labels.add(partes.tipo)
    if (partes.quebra) labels.add('breaking')
    if (partes.spec) labels.add('spec')
  }
  if (ehBranchDeHotfix(origem)) labels.add('hotfix')
  for (const arquivo of arquivos) {
    const area = areaDoArquivo(arquivo, regras)
    if (area) labels.add(area)
  }
  return [...labels]
}

// Label fora das conhecidas não é aplicada: a API criaria a label sem cor nem descrição
export function diferencaDeLabels(atuais, desejadas, conhecidas) {
  const nomesConhecidos = new Set(conhecidas.map(({ name }) => name))
  const validas = desejadas.filter((nome) => nomesConhecidos.has(nome))
  return {
    adicionar: validas.filter((nome) => !atuais.includes(nome)),
    remover: atuais.filter((nome) => ehAutomatica(nome) && !validas.includes(nome)),
  }
}

export function planoDeSincronizacao(doArquivo, doGitHub) {
  const existentes = new Map(doGitHub.map((label) => [label.name, label]))
  const nomesDoArquivo = new Set(doArquivo.map(({ name }) => name))
  return {
    criar: doArquivo.filter(({ name }) => !existentes.has(name)),
    atualizar: doArquivo.filter(({ name, color, description }) => {
      const atual = existentes.get(name)
      return atual && (atual.color !== color || (atual.description ?? '') !== description)
    }),
    soNoGitHub: doGitHub.filter(({ name }) => !nomesDoArquivo.has(name)).map(({ name }) => name),
  }
}

async function sincronizar(conhecidas) {
  const { token, repositorio } = ambienteDoGitHub()
  const doGitHub = await listarTudo(`/repos/${repositorio}/labels`, token)
  const { criar, atualizar, soNoGitHub } = planoDeSincronizacao(conhecidas, doGitHub)

  for (const { name, color, description } of criar) {
    await chamarApi(`/repos/${repositorio}/labels`, token, {
      method: 'POST',
      body: JSON.stringify({ name, color, description }),
    })
    process.stdout.write(`Criada: ${name}\n`)
  }
  for (const { name, color, description } of atualizar) {
    await chamarApi(`/repos/${repositorio}/labels/${encodeURIComponent(name)}`, token, {
      method: 'PATCH',
      body: JSON.stringify({ color, description }),
    })
    process.stdout.write(`Atualizada: ${name}\n`)
  }
  if (criar.length + atualizar.length === 0) process.stdout.write('Labels já sincronizadas.\n')
  if (soNoGitHub.length > 0) {
    process.stdout.write(
      `Só no GitHub (não apagadas; inclua no labels.json ou apague à mão): ${soNoGitHub.join(', ')}\n`,
    )
  }
}

async function aplicarNoPr(conhecidas, numero, titulo, origem, listaDeArquivos) {
  const { token, repositorio } = ambienteDoGitHub()
  const arquivos = readFileSync(listaDeArquivos, 'utf8').split('\n').filter(Boolean)
  const caminho = `/repos/${repositorio}/issues/${numero}/labels`
  const atuais = (await listarTudo(caminho, token)).map(({ name }) => name)
  const desejadas = labelsDoPr({ titulo, origem, arquivos })
  // Só as que já existem no GitHub: a label nova do labels.json nasce na sincronização, depois do
  // merge, com cor e descrição
  const doGitHub = new Set(
    (await listarTudo(`/repos/${repositorio}/labels`, token)).map(({ name }) => name),
  )
  const existentes = conhecidas.filter(({ name }) => doGitHub.has(name))
  const { adicionar, remover } = diferencaDeLabels(atuais, desejadas, existentes)

  if (adicionar.length > 0) {
    await chamarApi(caminho, token, { method: 'POST', body: JSON.stringify({ labels: adicionar }) })
  }
  for (const nome of remover) {
    await chamarApi(`${caminho}/${encodeURIComponent(nome)}`, token, { method: 'DELETE' })
  }
  process.stdout.write(
    adicionar.length + remover.length === 0
      ? 'Labels já corretas.\n'
      : `Adicionadas: ${adicionar.join(', ') || 'nenhuma'} · Removidas: ${remover.join(', ') || 'nenhuma'}\n`,
  )
}

async function principal() {
  const [comando, ...argumentos] = process.argv.slice(2)
  const conhecidas = JSON.parse(readFileSync(ARQUIVO_DE_LABELS, 'utf8'))

  if (comando === 'validar') {
    const erros = validarLabels(conhecidas)
    if (erros.length === 0) return process.stdout.write('labels.json válido.\n')
    process.stderr.write(`${erros.join('\n')}\n`)
    process.exit(1)
  }
  if (comando === 'sincronizar') return sincronizar(conhecidas)
  if (comando === 'pr' && argumentos.length === 4) return aplicarNoPr(conhecidas, ...argumentos)

  process.stderr.write(
    'Uso:\n' +
      '  node scripts/labels.mjs validar\n' +
      '  node scripts/labels.mjs sincronizar\n' +
      '  node scripts/labels.mjs pr <número> "<título>" <origem> <arquivo com a lista de arquivos>\n',
  )
  process.exit(2)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  principal().catch((erro) => {
    process.stderr.write(`${erro.message}\n`)
    process.exit(1)
  })
}
