// Leitor mínimo de TOML, sem dependências, para os arquivos de configuração deste repositório:
// tabelas ([a.b] e [a."b c"]), listas de tabelas ([[regra]]) e chaves com string, número,
// booleano ou lista de strings numa linha só. Não cobre strings multilinha, tabelas inline nem
// datas; um arquivo que use isso precisa de um leitor de verdade.

function lerString(texto, inicio) {
  const aspas = texto[inicio]
  if (aspas === "'") {
    const fim = texto.indexOf("'", inicio + 1)
    if (fim === -1) throw new Error(`String sem fechamento: ${texto}`)
    return { valor: texto.slice(inicio + 1, fim), fim: fim + 1 }
  }
  let valor = ''
  for (let i = inicio + 1; i < texto.length; i++) {
    const caractere = texto[i]
    if (caractere === '"') return { valor, fim: i + 1 }
    if (caractere === '\\') {
      const proximo = texto[++i]
      const escapes = { n: '\n', t: '\t', '"': '"', '\\': '\\', r: '\r' }
      valor += escapes[proximo] ?? proximo
      continue
    }
    valor += caractere
  }
  throw new Error(`String sem fechamento: ${texto}`)
}

function semComentario(texto, inicio) {
  const resto = texto.slice(inicio).trim()
  if (resto !== '' && !resto.startsWith('#')) throw new Error(`Sobra depois do valor: ${resto}`)
}

function lerValor(texto) {
  const valor = texto.trim()
  if (valor.startsWith('"') || valor.startsWith("'")) {
    const { valor: string, fim } = lerString(valor, 0)
    semComentario(valor, fim)
    return string
  }
  if (valor.startsWith('[')) {
    const itens = []
    let i = 1
    for (;;) {
      while (/[\s,]/.test(valor[i] ?? '')) i++
      if (valor[i] === ']') {
        semComentario(valor, i + 1)
        return itens
      }
      if (valor[i] !== '"' && valor[i] !== "'") throw new Error(`Lista só de strings: ${valor}`)
      const { valor: item, fim } = lerString(valor, i)
      itens.push(item)
      i = fim
    }
  }
  const simples = valor.replace(/\s+#.*$/, '')
  if (simples === 'true' || simples === 'false') return simples === 'true'
  if (/^[+-]?\d+$/.test(simples)) return Number(simples)
  throw new Error(`Valor não suportado: ${valor}`)
}

function lerChaves(texto) {
  const partes = []
  let i = 0
  while (i < texto.length) {
    while (texto[i] === ' ' || texto[i] === '.') i++
    if (i >= texto.length) break
    if (texto[i] === '"' || texto[i] === "'") {
      const { valor, fim } = lerString(texto, i)
      partes.push(valor)
      i = fim
    } else {
      const fim = texto.slice(i).search(/[ .]|$/)
      partes.push(texto.slice(i, i + fim))
      i += fim
    }
  }
  return partes
}

// Separa "chave = valor" no primeiro = fora de aspas
function separarAtribuicao(linha) {
  let aspas = null
  for (let i = 0; i < linha.length; i++) {
    const caractere = linha[i]
    if (aspas) {
      if (caractere === aspas) aspas = null
    } else if (caractere === '"' || caractere === "'") {
      aspas = caractere
    } else if (caractere === '=') {
      return [linha.slice(0, i).trim(), linha.slice(i + 1)]
    }
  }
  return null
}

function tabelaEm(raiz, caminho) {
  let atual = raiz
  for (const parte of caminho) {
    atual[parte] ??= {}
    atual = Array.isArray(atual[parte]) ? atual[parte].at(-1) : atual[parte]
  }
  return atual
}

export function lerToml(texto) {
  const raiz = {}
  let atual = raiz
  for (const [indice, bruta] of texto.split(/\r?\n/).entries()) {
    const linha = bruta.trim()
    if (linha === '' || linha.startsWith('#')) continue
    try {
      const lista = /^\[\[(.+)\]\]\s*(#.*)?$/.exec(linha)
      if (lista) {
        const caminho = lerChaves(lista[1].trim())
        const pai = tabelaEm(raiz, caminho.slice(0, -1))
        const nome = caminho.at(-1)
        pai[nome] ??= []
        atual = {}
        pai[nome].push(atual)
        continue
      }
      const tabela = /^\[(.+)\]\s*(#.*)?$/.exec(linha)
      if (tabela) {
        atual = tabelaEm(raiz, lerChaves(tabela[1].trim()))
        continue
      }
      const atribuicao = separarAtribuicao(linha)
      if (!atribuicao) throw new Error('linha sem "chave = valor"')
      const chaves = lerChaves(atribuicao[0])
      tabelaEm(atual, chaves.slice(0, -1))[chaves.at(-1)] = lerValor(atribuicao[1])
    } catch (erro) {
      throw new Error(`TOML, linha ${indice + 1}: ${erro.message}`)
    }
  }
  return raiz
}
