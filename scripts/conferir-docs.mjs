import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// Confere se todo arquivo citado na documentação que os agentes leem existe. Um AGENTS.md que
// manda ler um arquivo apagado faz o agente seguir uma regra que não existe mais.
export const DOCUMENTOS = ['AGENTS.md', 'README.md', 'docs', '.agents/skills', '.claude/agents', 'perfis']
const IGNORAR_PASTAS = new Set(['node_modules', '.git'])
// Arquivos que a documentação cita, mas que só existem quando alguém precisa deles
export const ARQUIVOS_OPCIONAIS = new Set(['.github/versao.json'])

// Nos documentos, um caminho entre crases é relativo à raiz; um link markdown, ao arquivo
const CAMINHO_ENTRE_CRASES = /`([^`\s]+)`/g
const LINK_MARKDOWN = /\]\(([^)\s]+)\)/g

export function listarDocumentos(raiz, entradas = DOCUMENTOS) {
  const arquivos = []
  const visitar = (relativo) => {
    const absoluto = path.join(raiz, relativo)
    if (!existsSync(absoluto)) return
    if (statSync(absoluto).isDirectory()) {
      for (const nome of readdirSync(absoluto)) {
        if (!IGNORAR_PASTAS.has(nome)) visitar(path.posix.join(relativo, nome))
      }
    } else if (relativo.endsWith('.md')) {
      arquivos.push(relativo)
    }
  }
  entradas.forEach(visitar)
  return arquivos
}

// Comentários HTML (trechos PREENCHER e exemplos) e blocos de código não são referências
function textoCorrido(markdown) {
  return markdown.replaceAll(/<!--[\s\S]*?-->/g, '').replaceAll(/^(```|~~~)[\s\S]*?^\1/gm, '')
}

// Só conta como caminho o que começa por uma pasta ou arquivo que existe na raiz: assim
// "src/features/x" num projeto sem src/ e os exemplos com <placeholder> ficam de fora
export function ehCaminhoDoRepositorio(texto, entradasDaRaiz) {
  if (/[<>*{}|$~]|NNN|\.\.\./.test(texto) || texto.startsWith('..') || texto.startsWith('/')) {
    return false
  }
  if (!texto.includes('/') || /^[a-z]+:\/\//i.test(texto)) return false
  return entradasDaRaiz.has(texto.split('/')[0])
}

export function referenciasQuebradas(raiz, documento, entradasDaRaiz) {
  const texto = textoCorrido(readFileSync(path.join(raiz, documento), 'utf8'))
  const quebradas = []

  for (const [, citado] of texto.matchAll(CAMINHO_ENTRE_CRASES)) {
    const caminho = citado.replace(/[.,:;]$/, '').replace(/#.*$/, '')
    if (ARQUIVOS_OPCIONAIS.has(caminho)) continue
    if (ehCaminhoDoRepositorio(caminho, entradasDaRaiz) && !existsSync(path.join(raiz, caminho))) {
      quebradas.push(caminho)
    }
  }
  for (const [, destino] of texto.matchAll(LINK_MARKDOWN)) {
    if (/^([a-z]+:|#)/i.test(destino)) continue
    const caminho = path.posix.join(path.posix.dirname(documento), destino.replace(/#.*$/, ''))
    if (!existsSync(path.join(raiz, caminho))) quebradas.push(destino)
  }
  return [...new Set(quebradas)]
}

export function conferirDocs(raiz) {
  const entradasDaRaiz = new Set(readdirSync(raiz))
  return listarDocumentos(raiz).flatMap((documento) =>
    referenciasQuebradas(raiz, documento, entradasDaRaiz).map((caminho) => ({ documento, caminho })),
  )
}

function principal() {
  const quebradas = conferirDocs(process.cwd())
  if (quebradas.length === 0) {
    process.stdout.write('Todas as referências da documentação existem.\n')
    return
  }
  process.stderr.write('Referências a arquivos que não existem:\n')
  for (const { documento, caminho } of quebradas) process.stderr.write(`  ${documento}: ${caminho}\n`)
  process.stderr.write('Corrija o caminho ou a referência no mesmo PR que moveu ou apagou o arquivo.\n')
  process.exit(1)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) principal()
