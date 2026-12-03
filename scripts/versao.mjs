import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { ambienteDoGitHub, chamarApi, listarTudo } from './github.mjs'

// Versão e release (ADR-008). A versão mora num arquivo do projeto, em SemVer; o PR para a main
// confere que ela é nova, e o push na main com o CI verde cria a tag vX.Y.Z e o GitHub Release.
export const ARQUIVO_DE_CONFIGURACAO = '.github/versao.json'
const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/
const TITULO_DE_RELEASE = /^chore\(release\): v(?<versao>\d+\.\d+\.\d+)$/

// Valor de "chave = ..." dentro de [secao] de um TOML, sem ler o arquivo inteiro: pyproject.toml
// e Cargo.toml costumam ter listas em várias linhas, que o leitor mínimo não cobre
function valorNaSecao(texto, secao, chave) {
  const inicio = texto.search(new RegExp(String.raw`^\[${secao.replaceAll('.', '\\.')}\]\s*$`, 'm'))
  if (inicio === -1) return undefined
  const resto = texto.slice(inicio).split('\n').slice(1)
  const fim = resto.findIndex((linha) => /^\[/.test(linha))
  const corpo = (fim === -1 ? resto : resto.slice(0, fim)).join('\n')
  return new RegExp(String.raw`^${chave}\s*=\s*["']([^"']+)["']`, 'm').exec(corpo)?.[1]
}

// O <version> do próprio projeto, não o do <parent>, de dependências ou de plugins
function versaoDoPom(texto) {
  const semBlocos = ['parent', 'dependencies', 'dependencyManagement', 'build', 'profiles', 'reporting']
    .reduce(
      (atual, bloco) => atual.replaceAll(new RegExp(`<${bloco}>[\\s\\S]*?</${bloco}>`, 'g'), ''),
      texto.replaceAll(/<!--[\s\S]*?-->/g, ''),
    )
  return /<version>\s*([^<\s]+)\s*<\/version>/.exec(semBlocos)?.[1]
}

export const LEITORES = {
  VERSION: (texto) => texto.trim(),
  'package.json': (texto) => JSON.parse(texto).version,
  'pyproject.toml': (texto) =>
    valorNaSecao(texto, 'project', 'version') ?? valorNaSecao(texto, 'tool.poetry', 'version'),
  'Cargo.toml': (texto) => valorNaSecao(texto, 'package', 'version'),
  'pom.xml': versaoDoPom,
  'build.gradle': (texto) => /^\s*version\s*=?\s*["']([^"']+)["']/m.exec(texto)?.[1],
  'build.gradle.kts': (texto) => /^\s*version\s*=\s*"([^"]+)"/m.exec(texto)?.[1],
  'gradle.properties': (texto) => /^version\s*=\s*(\S+)/m.exec(texto)?.[1],
  'Directory.Build.props': (texto) => /<Version>\s*([^<\s]+)\s*<\/Version>/.exec(texto)?.[1],
  '.csproj': (texto) => /<Version>\s*([^<\s]+)\s*<\/Version>/.exec(texto)?.[1],
}

function leitorDe(arquivo) {
  const nome = path.basename(arquivo)
  return LEITORES[nome] ?? (nome.endsWith('.csproj') ? LEITORES['.csproj'] : LEITORES.VERSION)
}

function candidatos(raiz) {
  const fixos = Object.keys(LEITORES).filter((nome) => !nome.startsWith('.'))
  const csproj = readdirSync(raiz).filter((nome) => nome.endsWith('.csproj'))
  return [...fixos, ...csproj].filter((arquivo) => existsSync(path.join(raiz, arquivo)))
}

export function lerVersao(raiz) {
  const configuracao = path.join(raiz, ARQUIVO_DE_CONFIGURACAO)
  const arquivos = existsSync(configuracao)
    ? [JSON.parse(readFileSync(configuracao, 'utf8')).arquivo]
    : candidatos(raiz)

  const achadas = arquivos.flatMap((arquivo) => {
    const caminho = path.join(raiz, arquivo)
    if (!existsSync(caminho)) throw new Error(`${ARQUIVO_DE_CONFIGURACAO} aponta para ${arquivo}, que não existe`)
    const versao = leitorDe(arquivo)(readFileSync(caminho, 'utf8'))?.trim()
    return versao ? [{ arquivo, versao }] : []
  })

  if (achadas.length === 0) {
    throw new Error(
      'Nenhuma versão encontrada. Crie um arquivo VERSION com "0.1.0", ou aponte o arquivo da ' +
        `versão em ${ARQUIVO_DE_CONFIGURACAO} ({ "arquivo": "caminho" }).`,
    )
  }
  const distintas = new Set(achadas.map(({ versao }) => versao))
  if (distintas.size > 1) {
    throw new Error(
      `Versões diferentes em ${achadas.map(({ arquivo, versao }) => `${arquivo} (${versao})`).join(', ')}. ` +
        `Diga qual vale em ${ARQUIVO_DE_CONFIGURACAO} ({ "arquivo": "caminho" }).`,
    )
  }
  const [{ arquivo, versao }] = achadas
  if (!SEMVER.test(versao)) throw new Error(`A versão "${versao}" de ${arquivo} não está no formato X.Y.Z`)
  return { arquivo, versao }
}

export function compararVersoes(a, b) {
  const [pa, pb] = [a, b].map((versao) => SEMVER.exec(versao).slice(1).map(Number))
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i]
  return 0
}

export function versoesDasTags(nomes) {
  return nomes.map((nome) => /^v(\d+\.\d+\.\d+)$/.exec(nome)?.[1]).filter(Boolean)
}

// Conferência do PR para a main: a versão ainda não foi publicada e não é menor que a última
export function conferirVersaoNova(versao, publicadas, titulo = '') {
  if (publicadas.includes(versao)) {
    return { ok: false, erro: `A versão ${versao} já tem a tag v${versao}. Suba a versão na develop.` }
  }
  const ultima = [...publicadas].sort(compararVersoes).at(-1)
  if (ultima && compararVersoes(versao, ultima) < 0) {
    return { ok: false, erro: `A versão ${versao} é menor que a última publicada (${ultima}).` }
  }
  const doTitulo = TITULO_DE_RELEASE.exec(titulo)?.groups.versao
  if (doTitulo && doTitulo !== versao) {
    return { ok: false, erro: `O título fala em v${doTitulo}, e a versão do projeto é ${versao}.` }
  }
  return { ok: true }
}

async function versoesPublicadas(repositorio, token) {
  const tags = await listarTudo(`/repos/${repositorio}/tags`, token)
  return versoesDasTags(tags.map(({ name }) => name))
}

async function conferir(titulo) {
  const { versao, arquivo } = lerVersao(process.cwd())
  const { token, repositorio } = ambienteDoGitHub()
  const resultado = conferirVersaoNova(versao, await versoesPublicadas(repositorio, token), titulo)
  if (!resultado.ok) {
    process.stderr.write(`${resultado.erro}\nVeja "7. Versões e releases" no AGENTS.md.\n`)
    process.exit(1)
  }
  process.stdout.write(`Versão ${versao} (${arquivo}) ainda não publicada.\n`)
}

async function publicar(commit) {
  const { versao } = lerVersao(process.cwd())
  const { token, repositorio } = ambienteDoGitHub()
  if ((await versoesPublicadas(repositorio, token)).includes(versao)) {
    // Push na main sem subir a versão (ex.: rodar o workflow de novo): nada a publicar
    process.stdout.write(`A tag v${versao} já existe; nada a publicar.\n`)
    return
  }
  const release = await chamarApi(`/repos/${repositorio}/releases`, token, {
    method: 'POST',
    body: JSON.stringify({
      tag_name: `v${versao}`,
      target_commitish: commit,
      name: `v${versao}`,
      generate_release_notes: true,
    }),
  })
  process.stdout.write(`Release v${versao} publicado: ${release.html_url}\n`)
}

async function principal() {
  const [comando, argumento] = process.argv.slice(2)
  if (comando === 'mostrar') {
    const { versao, arquivo } = lerVersao(process.cwd())
    return process.stdout.write(`${versao} (${arquivo})\n`)
  }
  if (comando === 'conferir') return conferir(argumento ?? '')
  if (comando === 'publicar' && argumento) return publicar(argumento)

  process.stderr.write(
    'Uso:\n' +
      '  node scripts/versao.mjs mostrar\n' +
      '  node scripts/versao.mjs conferir ["<título do PR>"]   (GITHUB_TOKEN e GITHUB_REPOSITORY)\n' +
      '  node scripts/versao.mjs publicar <commit>              (GITHUB_TOKEN e GITHUB_REPOSITORY)\n',
  )
  process.exit(2)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  principal().catch((erro) => {
    process.stderr.write(`${erro.message}\n`)
    process.exit(1)
  })
}
