// VIceNet: biblioteca comum (configuração, assinatura HMAC, validação, cliente HTTP).
// Sem dependências: só módulos do Node (>= 22.5 por causa do node:sqlite usado no hub).
import { createHash, createHmac, randomBytes, timingSafeEqual, scryptSync, createCipheriv, createDecipheriv } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, dirname } from 'node:path'
import http from 'node:http'

export const PROTOCOL = 1
export const DEFAULT_PORT = 47820
export const LIMITS = {
  body: 64 * 1024, // corpo de uma requisição
  text: 16 * 1024, // texto de uma mensagem ou descrição de tarefa
  title: 200,
  note: 1000,
  files: 50, // caminhos reservados por tarefa
  filePath: 300,
}
export const AGENT_RE = /^[a-z0-9][a-z0-9-]{1,39}$/
export const TASK_STATES = ['pendente', 'aceita', 'em andamento', 'bloqueada', 'em revisão', 'concluída', 'cancelada']
export const OPEN_STATES = new Set(['pendente', 'aceita', 'em andamento', 'bloqueada', 'em revisão'])
export const PRESENCE = ['disponível', 'ocupado', 'bloqueado', 'ausente']
export const KINDS = ['mensagem', 'pergunta', 'resposta', 'descoberta', 'pedido-revisao', 'aviso']
export const BROADCAST = 'todos'
export const ONLINE_MS = 90_000 // sem sinal há mais que isso = offline
export const CLOCK_SKEW_MS = 5 * 60_000

/** Pasta de configuração local (fora do repositório). VICENET_HOME sobrepõe (testes). */
export function configDir() {
  if (process.env.VICENET_HOME) return process.env.VICENET_HOME
  if (process.platform === 'win32') return join(process.env.APPDATA || join(homedir(), 'AppData', 'Roaming'), 'vicenet')
  return join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'vicenet')
}
export const clientConfigPath = () => join(configDir(), 'client.json')
export const hubConfigPath = () => join(configDir(), 'hub.json')
export const statePath = () => join(configDir(), 'state.json')

export function readJson(file, fallback = null) {
  try {
    return JSON.parse(readFileSync(file, 'utf8').replace(/^﻿/, ''))
  } catch {
    return fallback
  }
}

/** Grava JSON de forma atômica; no POSIX deixa o arquivo só para o dono (contém segredo). */
export function writeJson(file, data) {
  mkdirSync(dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.tmp`
  writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 })
  renameSync(tmp, file)
}

export function newSecret() {
  return randomBytes(32).toString('base64url')
}

export const sha256 = (s) => createHash('sha256').update(s).digest('hex')

export function signature(secret, method, path, ts, nonce, body) {
  return createHmac('sha256', secret).update(`${method}\n${path}\n${ts}\n${nonce}\n${sha256(body)}`).digest('hex')
}

export function safeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length || !/^[0-9a-f]+$/.test(a)) return false
  return timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'))
}

/** Padrões de segredos que nunca devem trafegar (mensagens são recusadas inteiras). */
const SECRET_PATTERNS = [
  [/\bgh[pousr]_[A-Za-z0-9]{30,}/, 'token do GitHub'],
  [/\bgithub_pat_[A-Za-z0-9_]{40,}/, 'token do GitHub'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'chave privada'],
  [/\bsk-(ant-)?[A-Za-z0-9_-]{20,}/, 'chave de API'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'chave da AWS'],
  [/\bxox[abposr]-[A-Za-z0-9-]{10,}/, 'token do Slack'],
  [/\bnpm_[A-Za-z0-9]{36}\b/, 'token do npm'],
  [/\bAIza[0-9A-Za-z_-]{35}\b/, 'chave do Google'],
  [/(^|[\s"'])(password|passwd|senha|secret|token|api[_-]?key)\s*[:=]\s*["']?[^\s"']{8,}/im, 'senha ou token em texto'],
]

/** Devolve o tipo do segredo encontrado ou null. */
export function findSecret(...texts) {
  for (const t of texts) {
    if (typeof t !== 'string' || !t) continue
    for (const [re, what] of SECRET_PATTERNS) if (re.test(t)) return what
  }
  return null
}

export class VError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export function str(v, name, max, { required = true, allowEmpty = false } = {}) {
  if (v === undefined || v === null) {
    if (required) throw new VError(400, `campo obrigatório: ${name}`)
    return undefined
  }
  if (typeof v !== 'string') throw new VError(400, `${name} precisa ser texto`)
  // eslint-disable-next-line no-control-regex
  const clean = v.replace(/\r\n/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
  if (!allowEmpty && !clean.trim()) throw new VError(400, `${name} vazio`)
  if (Buffer.byteLength(clean, 'utf8') > max) throw new VError(413, `${name} passa de ${max} bytes`)
  return clean
}

export function oneOf(v, name, list, { required = true } = {}) {
  if (v === undefined || v === null) {
    if (required) throw new VError(400, `campo obrigatório: ${name}`)
    return undefined
  }
  if (!list.includes(v)) throw new VError(400, `${name} inválido: use ${list.join(', ')}`)
  return v
}

export function int(v, name, { min = 0, max = Number.MAX_SAFE_INTEGER, required = false } = {}) {
  if (v === undefined || v === null || v === '') {
    if (required) throw new VError(400, `campo obrigatório: ${name}`)
    return undefined
  }
  const n = typeof v === 'number' ? v : Number(v)
  if (!Number.isInteger(n) || n < min || n > max) throw new VError(400, `${name} inválido`)
  return n
}

export function filesList(v) {
  if (v === undefined || v === null) return []
  if (!Array.isArray(v)) throw new VError(400, 'files precisa ser uma lista')
  if (v.length > LIMITS.files) throw new VError(413, `no máximo ${LIMITS.files} caminhos por tarefa`)
  return [...new Set(v.map((f) => str(f, 'files[]', LIMITS.filePath).trim().replace(/\\/g, '/').replace(/^\.\//, '')))]
}

/** Dois caminhos reservados conflitam se um é igual ao outro ou pasta do outro. */
export function pathsOverlap(a, b) {
  const x = a.replace(/\/+$/, ''), y = b.replace(/\/+$/, '')
  return x === y || y.startsWith(x + '/') || x.startsWith(y + '/')
}

/** Cliente: lê client.json e faz chamadas assinadas com tempo limite curto (máquina fora do ar não trava). */
export function loadClient() {
  const cfg = readJson(clientConfigPath())
  if (!cfg || !cfg.hub || !cfg.agent || !cfg.secret) return null
  return cfg
}

export function request(cfg, method, path, payload, { timeoutMs = 4000 } = {}) {
  const body = payload === undefined ? '' : JSON.stringify(payload)
  const ts = String(Date.now())
  const nonce = randomBytes(12).toString('hex')
  const url = new URL(path, cfg.hub)
  const sig = signature(cfg.secret, method, url.pathname + url.search, ts, nonce, body)
  return new Promise((resolve, reject) => {
    const req = http.request(
      url,
      {
        method,
        headers: {
          'content-type': 'application/json',
          'content-length': Buffer.byteLength(body),
          'x-vicenet-agent': cfg.agent,
          'x-vicenet-ts': ts,
          'x-vicenet-nonce': nonce,
          'x-vicenet-sig': sig,
          'x-vicenet-protocol': String(PROTOCOL),
        },
        timeout: timeoutMs,
      },
      (res) => {
        const chunks = []
        let size = 0
        res.on('data', (c) => {
          size += c.length
          if (size > 4 * 1024 * 1024) req.destroy(new Error('resposta grande demais'))
          else chunks.push(c)
        })
        res.on('end', () => {
          let data = null
          try {
            data = JSON.parse(Buffer.concat(chunks).toString('utf8'))
          } catch {
            /* corpo não JSON */
          }
          if (res.statusCode >= 200 && res.statusCode < 300) resolve(data)
          else reject(new VError(res.statusCode, (data && data.error) || `HTTP ${res.statusCode}`))
        })
      },
    )
    req.on('timeout', () => req.destroy(Object.assign(new Error('hub não respondeu a tempo'), { code: 'ETIMEDOUT' })))
    req.on('error', (e) => reject(e instanceof VError ? e : Object.assign(new Error(hubDownMessage(cfg, e)), { code: e.code || 'EHUB', offline: true })))
    req.end(body)
  })
}

export function hubDownMessage(cfg, e) {
  return `hub VIceNet fora do alcance (${cfg.hub}: ${e.code || e.message}). Continue trabalhando sozinho; tente de novo mais tarde.`
}

export const existsFile = (p) => existsSync(p)

// ---- pareamento por código curto (o segredo nunca é digitado nem trafega em claro) ----
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export function newPairCode() {
  const bytes = randomBytes(10)
  let s = ''
  for (let i = 0; i < 10; i++) s += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length]
  return `${s.slice(0, 5)}-${s.slice(5)}`
}
export const normalizeCode = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
export function pairProof(code, agent, ts, nonce) {
  return createHmac('sha256', normalizeCode(code)).update(`pair\n${agent}\n${ts}\n${nonce}`).digest('hex')
}
function pairKey(code, salt) {
  return scryptSync(normalizeCode(code), Buffer.from(salt, 'hex'), 32, { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 })
}
export function sealSecret(code, secret) {
  const salt = randomBytes(16).toString('hex')
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', pairKey(code, salt), iv)
  const data = Buffer.concat([c.update(secret, 'utf8'), c.final()])
  return { salt, iv: iv.toString('hex'), tag: c.getAuthTag().toString('hex'), data: data.toString('hex') }
}
export function openSecret(code, box) {
  const d = createDecipheriv('aes-256-gcm', pairKey(code, box.salt), Buffer.from(box.iv, 'hex'))
  d.setAuthTag(Buffer.from(box.tag, 'hex'))
  return Buffer.concat([d.update(Buffer.from(box.data, 'hex')), d.final()]).toString('utf8')
}
