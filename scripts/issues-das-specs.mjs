import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { ambienteDoGitHub, chamarApi, listarTudo } from './github.mjs'

// Cria a issue de cada spec aprovada que chega à develop (ADR-004). Roda no workflow
// issues-das-specs.yml; o formato da spec é o de docs/modelos/spec.md.
const ARQUIVO_DE_SPEC = /^SPEC-\d{3,}-[a-z0-9-]+\.md$/
const TIPOS_DE_SPEC = new Set(['feat', 'fix'])

function campo(texto, rotulo) {
  const linha = new RegExp(String.raw`^- \*\*${rotulo}:\*\*[ \t]*(.*)$`, 'm').exec(texto)
  return linha ? linha[1].replaceAll(/<!--.*?-->/g, '').trim() : ''
}

function secao(texto, titulo) {
  const corpo = new RegExp(
    String.raw`^## ${titulo}[ \t]*\n([\s\S]*?)(?=^## |^---$|(?![\s\S]))`,
    'm',
  ).exec(texto)
  return corpo ? corpo[1].trim() : ''
}

export function lerSpec(texto, arquivo) {
  const cabecalho = /^# (SPEC-\d{3,}) · (.+)$/m.exec(texto)
  if (!cabecalho) return null

  const [, id, titulo] = cabecalho
  return {
    id,
    titulo: titulo.trim(),
    arquivo,
    situacao: campo(texto, 'Situação').toLowerCase(),
    issue: /^#(\d+)$/.exec(campo(texto, 'Issue'))?.[1] ?? null,
    tipo: campo(texto, 'Tipo'),
    area: campo(texto, 'Área'),
    origem: campo(texto, 'Origem'),
    adrs: campo(texto, 'ADRs relacionados'),
    problema: secao(texto, 'Problema'),
    criterios: secao(texto, 'Critérios de aceite')
      .split('\n')
      .filter((linha) => /^- \*\*CA-\d+\*\*/.test(linha))
      .map((linha) => linha.replace(/^- /, '- [ ] ')),
    foraDeEscopo: secao(texto, 'Fora de escopo'),
  }
}

// A issue da spec é a que diz "**Spec:** SPEC-NNN" no corpo, com ou sem link: assim também
// conta a issue aberta à mão antes do workflow
export function issueDaSpec(issues, id) {
  const marca = new RegExp(String.raw`\*\*Spec:\*\*\s*\[?${id}\b`)
  return issues.find(({ body }) => marca.test(body ?? ''))?.number ?? null
}

export function tituloDaIssue(spec) {
  return `${spec.tipo}: ${spec.titulo.charAt(0).toLowerCase()}${spec.titulo.slice(1)}`
}

export function corpoDaIssue(spec, enderecoDaSpec) {
  return [
    '## Contexto',
    '',
    `- **Spec:** [${spec.id}](${enderecoDaSpec}), em \`${spec.arquivo}\``,
    `- **Área:** ${spec.area || '—'}`,
    `- **Origem:** ${spec.origem || '—'}`,
    `- **ADRs:** ${spec.adrs || '—'}`,
    '',
    'Issue criada pelo workflow `issues-das-specs.yml` quando a spec aprovada chegou à `develop`.',
    '',
    '## O que fazer',
    '',
    spec.problema,
    '',
    `Implemente com a skill \`implementar-spec\` (${spec.arquivo}), que preenche o campo **Issue** da spec no primeiro commit da branch.`,
    '',
    '## Critérios de aceite',
    '',
    ...spec.criterios,
    '',
    '## Fora do escopo',
    '',
    spec.foraDeEscopo || '—',
  ].join('\n')
}

export function avaliarSpecs(specs, issues, enderecoBase) {
  const pendentes = []
  const avisos = []

  for (const spec of specs) {
    if (spec.situacao !== 'aprovada' || spec.issue !== null) continue

    const existente = issueDaSpec(issues, spec.id)
    if (existente !== null) {
      avisos.push(`${spec.id} já tem a issue #${existente}: preencha o campo Issue da spec.`)
      continue
    }
    if (!TIPOS_DE_SPEC.has(spec.tipo)) {
      avisos.push(`${spec.id} não gerou issue: o Tipo é "${spec.tipo}", e precisa ser feat ou fix.`)
      continue
    }
    if (spec.criterios.length === 0) {
      avisos.push(`${spec.id} não gerou issue: não há critérios "- **CA-N** · ..." na spec.`)
      continue
    }

    pendentes.push({
      id: spec.id,
      titulo: tituloDaIssue(spec),
      corpo: corpoDaIssue(spec, `${enderecoBase}/${spec.arquivo}`),
      labels: [spec.tipo, 'spec'],
    })
  }

  return { pendentes, avisos }
}

export function lerPastaDeSpecs(pasta) {
  return readdirSync(pasta)
    .filter((nome) => ARQUIVO_DE_SPEC.test(nome))
    .sort()
    .map((nome) => lerSpec(readFileSync(path.join(pasta, nome), 'utf8'), `docs/specs/${nome}`))
    .filter((spec) => spec !== null)
}

// Abertas e fechadas (a lista da API inclui os PRs, que não atrapalham a busca)
async function listarIssues(repositorio, token) {
  const issues = await listarTudo(`/repos/${repositorio}/issues?state=all`, token)
  return issues.map(({ number, body }) => ({ number, body }))
}

async function criarIssue(repositorio, token, { titulo, corpo, labels }) {
  const criada = await chamarApi(`/repos/${repositorio}/issues`, token, {
    method: 'POST',
    body: JSON.stringify({ title: titulo, body: corpo, labels }),
  })
  return criada.number
}

async function principal() {
  const [pasta, enderecoBase, modo] = process.argv.slice(2)
  if (!pasta || !enderecoBase || !['--simular', '--criar'].includes(modo)) {
    process.stderr.write(
      'Uso: node scripts/issues-das-specs.mjs <pasta das specs> <endereço base> --simular|--criar\n' +
        'Lê GITHUB_TOKEN e GITHUB_REPOSITORY (ex.: organizacao/repositorio) do ambiente.\n',
    )
    process.exit(2)
  }
  const { token, repositorio } = ambienteDoGitHub()

  const issues = await listarIssues(repositorio, token)
  const { pendentes, avisos } = avaliarSpecs(lerPastaDeSpecs(pasta), issues, enderecoBase)
  for (const aviso of avisos) process.stdout.write(`${aviso}\n`)
  if (pendentes.length === 0) process.stdout.write('Nenhuma spec aprovada sem issue.\n')

  for (const pendente of pendentes) {
    if (modo === '--simular') {
      process.stdout.write(`${pendente.id}: criaria "${pendente.titulo}"\n${pendente.corpo}\n\n`)
      continue
    }
    const numero = await criarIssue(repositorio, token, pendente)
    process.stdout.write(`${pendente.id}: issue #${numero} criada ("${pendente.titulo}")\n`)
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  principal().catch((erro) => {
    process.stderr.write(`${erro.message}\n`)
    process.exit(1)
  })
}
