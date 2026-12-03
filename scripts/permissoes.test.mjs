import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, it } from 'node:test'

import {
  conferirPermissoes,
  decisaoDoClaude,
  decisaoDoCodex,
  decisaoDoGemini,
  globParaRegex,
  lerConfiguracoes,
  lerRegrasDoCodex,
  listarExemplos,
} from './permissoes.mjs'

const RAIZ = fileURLToPath(new URL('..', import.meta.url))
const exemplosDoRepositorio = JSON.parse(
  readFileSync(new URL('../.agents/permissoes.json', import.meta.url), 'utf8'),
)

describe('globParaRegex', () => {
  for (const [glob, caminho, esperado] of [
    ['.env', '.env', true],
    ['.env', 'apps/.env', false],
    ['**/.env', 'apps/web/.env', true],
    ['**/.env', '.env', true],
    ['*.pem', 'certs/a.pem', false],
    ['**/*.pem', 'certs/a.pem', true],
    ['logs', 'logs/app.log', true],
    ['logs/**', 'logs/2026/app.log', true],
    ['.env.*.local', '.env.development.local', true],
  ]) {
    it(`"${glob}" ${esperado ? 'casa' : 'não casa'} "${caminho}"`, () => {
      // Act
      const casa = globParaRegex(glob).test(caminho)

      // Assert
      assert.equal(casa, esperado)
    })
  }
})

describe('decisaoDoClaude', () => {
  const configuracao = {
    permissions: {
      deny: ['Bash(git push *)', 'Bash(git push)', 'Read(./**/.env)'],
      ask: ['Bash(git commit *)', 'Bash(git push --dry-run)'],
      allow: ['Bash(git status)', 'Bash(git *)'],
    },
  }

  for (const [tipo, valor, esperada] of [
    ['comando', 'git push origin main', 'bloquear'],
    ['comando', 'git push', 'bloquear'],
    ['comando', 'git push --dry-run', 'bloquear'],
    ['comando', 'git commit -m x', 'perguntar'],
    ['comando', 'git status', 'liberar'],
    ['comando', 'npm test', 'perguntar'],
    ['arquivo', 'apps/.env', 'bloquear'],
    ['arquivo', '.env.example', 'liberar'],
  ]) {
    it(`${tipo} "${valor}" → ${esperada}`, () => {
      // Act
      const decisao = decisaoDoClaude(configuracao, { tipo, valor })

      // Assert
      assert.equal(decisao, esperada)
    })
  }
})

describe('lerRegrasDoCodex e decisaoDoCodex', () => {
  const texto = [
    '# prefix_rule(pattern = ["comentado"], decision = "allow")',
    'prefix_rule(',
    '    pattern = ["rm", ["-rf", "-r"]],',
    '    decision = "forbidden",',
    '    justification = "Não. Use [isto]",',
    ')',
    'prefix_rule(pattern = ["gh", "pr", ["view", "diff"],], decision = "allow")',
    'prefix_rule(pattern = ["gh"], decision = "prompt")',
  ].join('\n')
  const codex = { regras: lerRegrasDoCodex(texto), sistemaDeArquivos: { '**/.env': 'deny' } }

  it('lê só as regras fora de comentário, com alternativas e vírgula sobrando', () => {
    // Assert
    assert.deepEqual(codex.regras, [
      { padrao: ['rm', ['-rf', '-r']], decisao: 'forbidden' },
      { padrao: ['gh', 'pr', ['view', 'diff']], decisao: 'allow' },
      { padrao: ['gh'], decisao: 'prompt' },
    ])
  })

  for (const [tipo, valor, esperada] of [
    ['comando', 'rm -r tmp', 'bloquear'],
    ['comando', 'gh pr view 3', 'perguntar'],
    ['comando', 'ls', 'indefinida'],
    ['arquivo', 'a/.env', 'bloquear'],
    ['arquivo', 'a/.env.example', 'liberar'],
  ]) {
    it(`${tipo} "${valor}" → ${esperada} (vale a mais restritiva)`, () => {
      // Act
      const decisao = decisaoDoCodex(codex, { tipo, valor })

      // Assert
      assert.equal(decisao, esperada)
    })
  }
})

describe('decisaoDoGemini', () => {
  const gemini = {
    configuracao: { tools: { exclude: ['run_shell_command(git push)'] } },
    ignorados: ['logs/', '*.pem'],
    politica: {
      rule: [
        { toolName: 'run_shell_command', commandPrefix: 'gh', decision: 'ask_user', priority: 500 },
        {
          toolName: 'run_shell_command',
          commandRegex: '^gh\\s+pr\\s+view',
          decision: 'allow',
          priority: 100,
        },
        {
          toolName: ['read_file'],
          argsPattern: '"([^"]*/)?\\.env(?!\\.example)[^"/]*"',
          decision: 'deny',
          priority: 900,
        },
      ],
    },
  }

  for (const [tipo, valor, esperada] of [
    ['comando', 'git push origin main', 'bloquear'],
    ['comando', 'gh pr view 3', 'perguntar'],
    ['comando', 'ghost', 'perguntar'],
    ['arquivo', 'apps/.env', 'bloquear'],
    ['arquivo', 'certs/a.pem', 'bloquear'],
    ['arquivo', 'logs/app.log', 'bloquear'],
    ['arquivo', '.env.example', 'liberar'],
  ]) {
    it(`${tipo} "${valor}" → ${esperada} (vale a maior prioridade)`, () => {
      // Act
      const decisao = decisaoDoGemini(gemini, { tipo, valor })

      // Assert
      assert.equal(decisao, esperada)
    })
  }
})

describe('listarExemplos', () => {
  it('recusa decisão desconhecida', () => {
    // Act
    const listar = () => listarExemplos({ comandos: { permitir: ['ls'] } })

    // Assert
    assert.throws(listar, /Decisão desconhecida/)
  })

  it('recusa "perguntar" para arquivos', () => {
    // Act
    const listar = () => listarExemplos({ arquivos: { perguntar: ['a.txt'] } })

    // Assert
    assert.throws(listar, /Arquivos só aceitam/)
  })
})

describe('conferirPermissoes', () => {
  it('as configurações do repositório tomam a decisão esperada em todos os exemplos', () => {
    // Act
    const divergencias = conferirPermissoes(lerConfiguracoes(RAIZ), exemplosDoRepositorio)

    // Assert
    assert.deepEqual(divergencias, [])
  })

  it('aponta a ferramenta que diverge quando a permissão muda em uma só', () => {
    // Arrange
    const configuracoes = lerConfiguracoes(RAIZ)
    configuracoes.claude.permissions.deny = configuracoes.claude.permissions.deny.filter(
      (entrada) => !entrada.startsWith('Bash(git push'),
    )
    const exemplos = { comandos: { bloquear: ['git push origin main'] } }

    // Act
    const [divergencia] = conferirPermissoes(configuracoes, exemplos)

    // Assert
    assert.deepEqual(divergencia.decisoes, {
      'Claude Code (Bash)': 'perguntar',
      Codex: 'bloquear',
      'Gemini CLI': 'bloquear',
      'Claude Code (PowerShell)': 'bloquear',
    })
  })
})
