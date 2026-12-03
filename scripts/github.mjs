// API do GitHub direto pelo fetch do Node: funciona em runner self-hosted sem o gh instalado
export const API = 'https://api.github.com'

function cabecalhos(token) {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
  }
}

export async function chamarApi(caminho, token, opcoes = {}) {
  const url = `${API}${caminho}`
  const resposta = await fetch(url, { ...opcoes, headers: cabecalhos(token) })
  if (!resposta.ok) {
    throw new Error(`GitHub respondeu ${resposta.status} em ${url}: ${await resposta.text()}`)
  }
  return resposta.status === 204 ? null : resposta.json()
}

// De 100 em 100, até a página incompleta
export async function listarTudo(caminho, token) {
  const separador = caminho.includes('?') ? '&' : '?'
  const itens = []
  for (let pagina = 1; ; pagina++) {
    const lote = await chamarApi(`${caminho}${separador}per_page=100&page=${pagina}`, token)
    itens.push(...lote)
    if (lote.length < 100) return itens
  }
}

export function ambienteDoGitHub() {
  const { GITHUB_TOKEN: token, GITHUB_REPOSITORY: repositorio } = process.env
  if (!token || !repositorio) {
    throw new Error('Defina GITHUB_TOKEN e GITHUB_REPOSITORY (ex.: organizacao/repositorio).')
  }
  return { token, repositorio }
}
