// VIceNet: hub central (HTTP na rede local + SQLite). Roda na máquina base.
// Uso: node tools/vicenet/hub.mjs   (configuração em <configDir>/hub.json, criada por `cli.mjs hub-init`)
import http from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { join } from 'node:path'
import { mkdirSync, appendFileSync, watchFile } from 'node:fs'
import { pathToFileURL } from 'node:url'
import {
  PROTOCOL, LIMITS, AGENT_RE, TASK_STATES, OPEN_STATES, PRESENCE, KINDS, BROADCAST, ONLINE_MS, CLOCK_SKEW_MS,
  configDir, hubConfigPath, readJson, writeJson, signature, pairProof, sealSecret, safeEqualHex, findSecret, VError, str, oneOf, int, filesList, pathsOverlap,
} from './lib.mjs'

const MAX_WAIT_S = 30

export function openDb(file) {
  const db = new DatabaseSync(file)
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS agents (
      name TEXT PRIMARY KEY, status TEXT NOT NULL DEFAULT 'disponível', note TEXT NOT NULL DEFAULT '',
      last_seen INTEGER NOT NULL DEFAULT 0, host TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, from_agent TEXT NOT NULL, to_agent TEXT NOT NULL,
      kind TEXT NOT NULL, text TEXT NOT NULL, reply_to INTEGER, task_id INTEGER
    );
    CREATE INDEX IF NOT EXISTS messages_to ON messages(to_agent, id);
    CREATE TABLE IF NOT EXISTS message_reads (
      message_id INTEGER NOT NULL, agent TEXT NOT NULL, read_at INTEGER NOT NULL, PRIMARY KEY (message_id, agent)
    );
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
      state TEXT NOT NULL, creator TEXT NOT NULL, assignee TEXT, files TEXT NOT NULL DEFAULT '[]', branch TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS task_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT, task_id INTEGER NOT NULL, ts INTEGER NOT NULL, agent TEXT NOT NULL,
      state TEXT, assignee TEXT, note TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, actor TEXT NOT NULL, audience TEXT NOT NULL,
      type TEXT NOT NULL, ref_id INTEGER, summary TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS events_aud ON events(audience, id);
  `)
  return db
}

function ipv4ToInt(ip) {
  const p = ip.split('.').map(Number)
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null
  return ((p[0] << 24) >>> 0) + (p[1] << 16) + (p[2] << 8) + p[3]
}
export function ipAllowed(remote, allow) {
  let ip = String(remote || '')
  if (ip.startsWith('::ffff:')) ip = ip.slice(7)
  if (ip === '::1') ip = '127.0.0.1'
  const n = ipv4ToInt(ip)
  if (n === null) return false
  return allow.some((cidr) => {
    const [base, bitsS] = cidr.split('/')
    const b = ipv4ToInt(base)
    const bits = bitsS === undefined ? 32 : Number(bitsS)
    if (b === null || !(bits >= 0 && bits <= 32)) return false
    const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0
    return ((n & mask) >>> 0) === ((b & mask) >>> 0)
  })
}

export function createHub(config) {
  const allow = config.allow && config.allow.length ? config.allow : ['127.0.0.1/32']
  const dir = config.dataDir || configDir()
  mkdirSync(dir, { recursive: true })
  const db = openDb(config.db || join(dir, 'hub.db'))
  const insAgent = db.prepare(`INSERT OR IGNORE INTO agents(name) VALUES (?)`)
  let agents = {}
  let pairings = {} // agente -> { code, expires } (pareamento por código curto)
  const pairFails = new Map()
  let onPaired = () => {}
  function applyConfig(c) {
    const next = c.agents || {}
    for (const name of Object.keys(next)) {
      if (!AGENT_RE.test(name) || name === BROADCAST) throw new Error(`nome de agente inválido: ${name}`)
      if (!next[name] || typeof next[name].secret !== 'string' || next[name].secret.length < 32) throw new Error(`segredo ausente ou curto para ${name}`)
    }
    agents = next
    pairings = c.pairings || {}
    for (const name of Object.keys(agents)) insAgent.run(name)
  }
  applyConfig(config)

  const nonces = new Map() // nonce -> ts (antirrepetição)
  const waiters = new Set() // { agent, since, resolve, timer }
  const now = () => Date.now()

  const q = {
    touch: db.prepare(`UPDATE agents SET last_seen = ?, host = ? WHERE name = ?`),
    agent: db.prepare(`SELECT * FROM agents WHERE name = ?`),
    agents: db.prepare(`SELECT * FROM agents ORDER BY name`),
    setStatus: db.prepare(`UPDATE agents SET status = ?, note = ? WHERE name = ?`),
    insMsg: db.prepare(`INSERT INTO messages(ts, from_agent, to_agent, kind, text, reply_to, task_id) VALUES (?,?,?,?,?,?,?)`),
    msg: db.prepare(`SELECT * FROM messages WHERE id = ?`),
    insEvent: db.prepare(`INSERT INTO events(ts, actor, audience, type, ref_id, summary) VALUES (?,?,?,?,?,?)`),
    markRead: db.prepare(`INSERT OR IGNORE INTO message_reads(message_id, agent, read_at) VALUES (?,?,?)`),
    insTask: db.prepare(`INSERT INTO tasks(title, description, state, creator, assignee, files, branch, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)`),
    task: db.prepare(`SELECT * FROM tasks WHERE id = ?`),
    taskEvents: db.prepare(`SELECT * FROM task_events WHERE task_id = ? ORDER BY id`),
    insTaskEvent: db.prepare(`INSERT INTO task_events(task_id, ts, agent, state, assignee, note) VALUES (?,?,?,?,?,?)`),
    updTask: db.prepare(`UPDATE tasks SET state = ?, assignee = ?, files = ?, branch = ?, updated_at = ? WHERE id = ?`),
    openTasks: db.prepare(`SELECT * FROM tasks WHERE state IN ('pendente','aceita','em andamento','bloqueada','em revisão')`),
    lastEvent: db.prepare(`SELECT COALESCE(MAX(id), 0) AS id FROM events`),
    eventsFor: db.prepare(`SELECT * FROM events WHERE id > ? AND (audience = ? OR audience = '${BROADCAST}') AND actor <> ? ORDER BY id LIMIT 100`),
    eventsAll: db.prepare(`SELECT * FROM events WHERE id > ? ORDER BY id LIMIT ?`),
  }

  const presence = (a) => {
    const online = now() - a.last_seen < ONLINE_MS
    return { name: a.name, online, status: online ? a.status : 'ausente', note: a.note, lastSeen: a.last_seen ? new Date(a.last_seen).toISOString() : null, host: a.host }
  }
  const taskOut = (t) => t && ({ ...t, files: JSON.parse(t.files), created_at: new Date(t.created_at).toISOString(), updated_at: new Date(t.updated_at).toISOString() })
  const msgOut = (m, readers) => ({ ...m, ts: new Date(m.ts).toISOString(), ...(readers ? { read: readers } : {}) })

  function emit(actor, audiences, type, refId, summary) {
    const ts = now()
    for (const aud of new Set(audiences)) {
      if (aud === actor) continue
      q.insEvent.run(ts, actor, aud, type, refId ?? null, summary.slice(0, 300))
    }
    for (const w of [...waiters]) flushWaiter(w)
  }
  function flushWaiter(w) {
    const rows = q.eventsFor.all(w.since, w.agent, w.agent)
    if (!rows.length) return false
    waiters.delete(w)
    clearTimeout(w.timer)
    w.resolve({ events: rows.map((e) => ({ ...e, ts: new Date(e.ts).toISOString() })), cursor: rows[rows.length - 1].id })
    return true
  }

  function conflictsFor(files, exceptId) {
    if (!files.length) return []
    const out = []
    for (const t of q.openTasks.all()) {
      if (t.id === exceptId) continue
      const hit = JSON.parse(t.files).filter((f) => files.some((g) => pathsOverlap(f, g)))
      if (hit.length) out.push({ task: t.id, title: t.title, assignee: t.assignee, files: hit })
    }
    return out
  }

  const knownTarget = (to) => {
    if (to === BROADCAST) return to
    if (!agents[to]) throw new VError(404, `agente desconhecido: ${to} (conhecidos: ${Object.keys(agents).join(', ')}, ou "${BROADCAST}")`)
    return to
  }

  // ---- rotas ----
  const routes = {
    'GET /v1/me': (me) => ({ agent: me, protocol: PROTOCOL }),

    'POST /v1/status': (me, b) => {
      const status = oneOf(b.status, 'status', PRESENCE.filter((p) => p !== 'ausente'))
      const note = str(b.note ?? '', 'note', LIMITS.note, { allowEmpty: true })
      const secret = findSecret(note)
      if (secret) throw new VError(422, `recusado: parece conter ${secret}`)
      q.setStatus.run(status, note, me)
      emit(me, [BROADCAST], 'status', null, `${me}: ${status}${note ? ` — ${note}` : ''}`)
      return presence(q.agent.get(me))
    },

    'GET /v1/agents': () => ({ agents: q.agents.all().filter((a) => agents[a.name]).map(presence) }),

    'POST /v1/messages': (me, b) => {
      const to = knownTarget(str(b.to, 'to', 40))
      const text = str(b.text, 'text', LIMITS.text)
      const kind = oneOf(b.kind ?? 'mensagem', 'kind', KINDS)
      const replyTo = int(b.reply_to, 'reply_to', { min: 1 })
      const taskId = int(b.task_id, 'task_id', { min: 1 })
      const secret = findSecret(text)
      if (secret) throw new VError(422, `mensagem recusada: parece conter ${secret}. Nunca envie segredos pelo VIceNet.`)
      if (replyTo && !q.msg.get(replyTo)) throw new VError(404, `mensagem ${replyTo} não existe`)
      if (taskId && !q.task.get(taskId)) throw new VError(404, `tarefa ${taskId} não existe`)
      const r = q.insMsg.run(now(), me, to, kind, text, replyTo ?? null, taskId ?? null)
      const id = Number(r.lastInsertRowid)
      emit(me, [to], 'message', id, `${kind} de ${me}: ${text.replace(/\s+/g, ' ').slice(0, 160)}`)
      return { id, to, kind }
    },

    'GET /v1/inbox': (me, _b, u) => {
      const unread = u.searchParams.get('all') !== '1'
      const limit = int(u.searchParams.get('limit'), 'limit', { min: 1, max: 200 }) ?? 50
      const mark = u.searchParams.get('mark') !== '0'
      const rows = db.prepare(`
        SELECT m.* FROM messages m
        WHERE (m.to_agent = ? OR (m.to_agent = '${BROADCAST}' AND m.from_agent <> ?))
        ${unread ? `AND NOT EXISTS (SELECT 1 FROM message_reads r WHERE r.message_id = m.id AND r.agent = ?)` : ''}
        ORDER BY m.id ${unread ? 'ASC' : 'DESC'} LIMIT ?`).all(...(unread ? [me, me, me, limit] : [me, me, limit]))
      if (mark) {
        const t = now()
        for (const m of rows) q.markRead.run(m.id, me, t)
      }
      return { messages: rows.map((m) => msgOut(m)) }
    },

    'POST /v1/read': (me, b) => {
      if (!Array.isArray(b.ids) || b.ids.length > 500) throw new VError(400, 'ids precisa ser uma lista (até 500)')
      const t = now()
      for (const id of b.ids) q.markRead.run(int(id, 'id', { min: 1, required: true }), me, t)
      return { ok: true }
    },

    'GET /v1/history': (me, _b, u) => {
      const withA = u.searchParams.get('with')
      const task = int(u.searchParams.get('task'), 'task', { min: 1 })
      const before = int(u.searchParams.get('before'), 'before', { min: 1 })
      const limit = int(u.searchParams.get('limit'), 'limit', { min: 1, max: 500 }) ?? 50
      const where = []
      const args = []
      if (withA) {
        where.push(`((from_agent = ? AND to_agent IN (?, '${BROADCAST}')) OR (from_agent = ? AND to_agent IN (?, '${BROADCAST}')))`)
        args.push(me, withA, withA, me)
      }
      if (task) (where.push('task_id = ?'), args.push(task))
      if (before) (where.push('id < ?'), args.push(before))
      const rows = db.prepare(`SELECT * FROM messages ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id DESC LIMIT ?`).all(...args, limit)
      const readers = db.prepare(`SELECT agent FROM message_reads WHERE message_id = ?`)
      return { messages: rows.reverse().map((m) => msgOut(m, readers.all(m.id).map((r) => r.agent))) }
    },

    'POST /v1/tasks': (me, b) => {
      const title = str(b.title, 'title', LIMITS.title)
      const description = str(b.description ?? '', 'description', LIMITS.text, { allowEmpty: true })
      const assignee = b.assignee ? knownTarget(str(b.assignee, 'assignee', 40)) : null
      if (assignee === BROADCAST) throw new VError(400, `assignee precisa ser um agente, não "${BROADCAST}"`)
      const files = filesList(b.files)
      const branch = str(b.branch ?? '', 'branch', 120, { allowEmpty: true })
      const secret = findSecret(title, description)
      if (secret) throw new VError(422, `tarefa recusada: parece conter ${secret}`)
      const t = now()
      const r = q.insTask.run(title, description, 'pendente', me, assignee, JSON.stringify(files), branch, t, t)
      const id = Number(r.lastInsertRowid)
      q.insTaskEvent.run(id, t, me, 'pendente', assignee, 'criada')
      emit(me, [assignee || BROADCAST], 'task', id, `tarefa #${id} criada por ${me}${assignee ? ` para ${assignee}` : ''}: ${title}`)
      return { task: taskOut(q.task.get(id)), conflicts: conflictsFor(files, id) }
    },

    'GET /v1/tasks': (me, _b, u) => {
      const state = u.searchParams.get('state')
      const assignee = u.searchParams.get('assignee')
      const open = u.searchParams.get('open') === '1'
      const where = []
      const args = []
      if (state) (where.push('state = ?'), args.push(oneOf(state, 'state', TASK_STATES)))
      if (assignee) (where.push('assignee = ?'), args.push(assignee === 'eu' ? me : assignee))
      if (open) where.push(`state IN (${[...OPEN_STATES].map(() => '?').join(',')})`), args.push(...OPEN_STATES)
      const rows = db.prepare(`SELECT * FROM tasks ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY updated_at DESC LIMIT 200`).all(...args)
      return { tasks: rows.map(taskOut) }
    },

    'GET /v1/tasks/:id': (_me, _b, _u, id) => {
      const t = q.task.get(id)
      if (!t) throw new VError(404, `tarefa ${id} não existe`)
      return { task: taskOut(t), events: q.taskEvents.all(id).map((e) => ({ ...e, ts: new Date(e.ts).toISOString() })) }
    },

    'POST /v1/tasks/:id': (me, b, _u, id) => {
      const t = q.task.get(id)
      if (!t) throw new VError(404, `tarefa ${id} não existe`)
      const state = oneOf(b.state, 'state', TASK_STATES, { required: false }) ?? t.state
      let assignee = t.assignee
      if (b.assignee !== undefined) {
        assignee = b.assignee === null || b.assignee === '' ? null : knownTarget(str(b.assignee, 'assignee', 40))
        if (assignee === BROADCAST) throw new VError(400, `assignee precisa ser um agente`)
      }
      if (state === 'aceita' && t.state !== 'aceita') {
        if (t.assignee && t.assignee !== me && b.assignee === undefined) throw new VError(409, `tarefa ${id} é de ${t.assignee}; só ${t.assignee} aceita (ou reatribua antes)`)
        if (!assignee) assignee = me
      }
      if (!OPEN_STATES.has(t.state) && OPEN_STATES.has(state) && b.reopen !== true) throw new VError(409, `tarefa ${id} está ${t.state}; para reabrir mande reopen: true`)
      const files = b.files !== undefined ? filesList(b.files) : JSON.parse(t.files)
      const branch = b.branch !== undefined ? str(b.branch, 'branch', 120, { allowEmpty: true }) : t.branch
      const note = str(b.note ?? '', 'note', LIMITS.text, { allowEmpty: true })
      const secret = findSecret(note)
      if (secret) throw new VError(422, `recusado: parece conter ${secret}`)
      const ts = now()
      q.updTask.run(state, assignee, JSON.stringify(files), branch, ts, id)
      q.insTaskEvent.run(id, ts, me, state !== t.state ? state : null, assignee !== t.assignee ? assignee : null, note)
      const what = [state !== t.state && `→ ${state}`, assignee !== t.assignee && `responsável: ${assignee ?? 'ninguém'}`, note && note.replace(/\s+/g, ' ').slice(0, 120)].filter(Boolean).join('; ')
      emit(me, [t.creator, assignee, t.assignee].filter(Boolean), 'task', id, `tarefa #${id} (${t.title}) por ${me}: ${what || 'atualizada'}`)
      return { task: taskOut(q.task.get(id)), conflicts: OPEN_STATES.has(state) ? conflictsFor(files, id) : [] }
    },

    'GET /v1/wait': (me, _b, u) => {
      const sinceRaw = u.searchParams.get('since')
      const timeout = int(u.searchParams.get('timeout'), 'timeout', { min: 0, max: MAX_WAIT_S }) ?? 25
      if (sinceRaw === null || sinceRaw === '') return { events: [], cursor: q.lastEvent.get().id }
      const since = int(sinceRaw, 'since', { min: 0, required: true })
      return new Promise((resolve) => {
        const w = { agent: me, since, resolve }
        if (flushWaiter(Object.assign(w, { timer: null }))) return
        w.timer = setTimeout(() => {
          waiters.delete(w)
          resolve({ events: [], cursor: since })
        }, timeout * 1000)
        waiters.add(w)
      })
    },

    'GET /v1/events': (_me, _b, u) => {
      const since = int(u.searchParams.get('since'), 'since', { min: 0 }) ?? 0
      const limit = int(u.searchParams.get('limit'), 'limit', { min: 1, max: 500 }) ?? 100
      return { events: q.eventsAll.all(since, limit).map((e) => ({ ...e, ts: new Date(e.ts).toISOString() })) }
    },
  }

  function route(method, pathname) {
    const direct = routes[`${method} ${pathname}`]
    if (direct) return [direct, undefined]
    const m = /^\/v1\/tasks\/(\d+)$/.exec(pathname)
    if (m && routes[`${method} /v1/tasks/:id`]) return [routes[`${method} /v1/tasks/:id`], Number(m[1])]
    return [null]
  }

  function authenticate(req, raw, pathAndQuery) {
    const agent = req.headers['x-vicenet-agent']
    const ts = Number(req.headers['x-vicenet-ts'])
    const nonce = req.headers['x-vicenet-nonce']
    const sig = req.headers['x-vicenet-sig']
    const entry = typeof agent === 'string' && Object.hasOwn(agents, agent) ? agents[agent] : null
    if (!entry || !Number.isFinite(ts) || typeof nonce !== 'string' || !/^[0-9a-f]{16,64}$/.test(nonce)) throw new VError(401, 'não autenticado')
    if (Math.abs(now() - ts) > CLOCK_SKEW_MS) throw new VError(401, 'relógio fora de sincronia (mais de 5 min); acerte a hora do sistema')
    const expected = signature(entry.secret, req.method, pathAndQuery, String(ts), nonce, raw)
    if (!safeEqualHex(String(sig || ''), expected)) throw new VError(401, 'assinatura inválida')
    const key = `${agent}:${nonce}`
    if (nonces.has(key)) throw new VError(401, 'requisição repetida')
    nonces.set(key, ts)
    if (nonces.size > 5000) for (const [k, t] of nonces) if (now() - t > CLOCK_SKEW_MS * 2) nonces.delete(k)
    return agent
  }

  /** Troca um código curto (mostrado na máquina base) pelo segredo do agente, cifrado com o próprio código. Uso único, 5 tentativas. */
  function pair(raw) {
    let b
    try {
      b = JSON.parse(raw)
    } catch {
      throw new VError(400, 'JSON inválido')
    }
    const agent = typeof b?.agent === 'string' ? b.agent : ''
    const p = Object.hasOwn(pairings, agent) ? pairings[agent] : null
    if (!p || !agents[agent] || now() > p.expires) throw new VError(404, `não há pareamento aberto para "${agent}" (rode "cli.mjs pair ${agent || '<agente>'}" na máquina base)`)
    const ts = Number(b.ts)
    if (!Number.isFinite(ts) || Math.abs(now() - ts) > CLOCK_SKEW_MS || typeof b.nonce !== 'string' || !/^[0-9a-f]{16,64}$/.test(b.nonce)) throw new VError(400, 'pedido de pareamento inválido (confira a hora do sistema)')
    if (!safeEqualHex(String(b.proof || ''), pairProof(p.code, agent, String(ts), b.nonce))) {
      const n = (pairFails.get(agent) || 0) + 1
      pairFails.set(agent, n)
      if (n >= 5) {
        delete pairings[agent]
        pairFails.delete(agent)
        onPaired(agent, false)
        throw new VError(403, 'código errado 5 vezes: pareamento cancelado; gere outro código')
      }
      throw new VError(403, `código errado (${5 - n} tentativas restantes)`)
    }
    const box = sealSecret(p.code, agents[agent].secret)
    delete pairings[agent]
    pairFails.delete(agent)
    onPaired(agent, true)
    emit(agent, [BROADCAST], 'status', null, `${agent} entrou na rede`)
    return { agent, box, protocol: PROTOCOL }
  }

  const server = http.createServer((req, res) => {
    const send = (status, obj) => {
      const body = JSON.stringify(obj)
      res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(body), 'cache-control': 'no-store' })
      res.end(body)
    }
    if (!ipAllowed(req.socket.remoteAddress, allow)) {
      req.destroy()
      return
    }
    const url = new URL(req.url, 'http://hub')
    if (req.method === 'GET' && url.pathname === '/health') return send(200, { ok: true, service: 'vicenet', protocol: PROTOCOL })
    const chunks = []
    let size = 0
    let aborted = false
    req.on('data', (c) => {
      size += c.length
      if (size > LIMITS.body) {
        aborted = true
        send(413, { error: `corpo passa de ${LIMITS.body} bytes` })
        req.destroy()
      } else chunks.push(c)
    })
    req.on('end', async () => {
      if (aborted) return
      try {
        const raw = Buffer.concat(chunks).toString('utf8')
        if (req.method === 'POST' && url.pathname === '/pair') return send(200, pair(raw))
        const me = authenticate(req, raw, url.pathname + url.search)
        q.touch.run(now(), String(req.socket.remoteAddress || '').replace(/^::ffff:/, ''), me)
        const [handler, id] = route(req.method, url.pathname)
        if (!handler) return send(404, { error: 'rota desconhecida' })
        let body = {}
        if (raw) {
          try {
            body = JSON.parse(raw)
          } catch {
            throw new VError(400, 'JSON inválido')
          }
          if (!body || typeof body !== 'object' || Array.isArray(body)) throw new VError(400, 'o corpo precisa ser um objeto JSON')
        }
        const out = await handler(me, body, url, id)
        if (!res.destroyed) send(200, out)
      } catch (e) {
        if (res.destroyed) return
        if (e instanceof VError) send(e.status, { error: e.message })
        else {
          console.error('[vicenet] erro interno:', e)
          send(500, { error: 'erro interno do hub' })
        }
      }
    })
    req.on('close', () => {
      // long-poll abandonado: o waiter some no tempo limite; nada a fazer aqui
    })
  })
  server.requestTimeout = (MAX_WAIT_S + 15) * 1000
  server.headersTimeout = 20_000

  return {
    server,
    db,
    reload: applyConfig,
    set onPaired(fn) {
      onPaired = fn
    },
    listen(port, host) {
      return new Promise((resolve, reject) => {
        server.once('error', reject)
        server.listen(port, host, () => resolve(server.address()))
      })
    },
    close() {
      for (const w of waiters) (clearTimeout(w.timer), w.resolve({ events: [], cursor: w.since }))
      waiters.clear()
      return new Promise((resolve) => {
        server.close(() => {
          db.close()
          resolve()
        })
        server.closeAllConnections?.()
      })
    },
  }
}

// Execução direta
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const cfg = readJson(hubConfigPath())
  if (!cfg) {
    console.error(`[vicenet] sem configuração do hub em ${hubConfigPath()}. Rode: node tools/vicenet/cli.mjs hub-init`)
    process.exit(2)
  }
  const logFile = join(configDir(), 'hub.log')
  const log = (...a) => {
    const line = `${new Date().toISOString()} ${a.join(' ')}`
    console.log(line)
    try {
      appendFileSync(logFile, line + '\n')
    } catch {
      /* sem log em arquivo */
    }
  }
  let hub
  try {
    hub = createHub(cfg)
  } catch (e) {
    log(`[vicenet] configuração inválida: ${e.message}`)
    process.exit(2)
  }
  // Pareamento concluído ou cancelado: tira o código do hub.json.
  hub.onPaired = (agent, ok) => {
    const cur = readJson(hubConfigPath())
    if (cur?.pairings?.[agent]) {
      delete cur.pairings[agent]
      writeJson(hubConfigPath(), cur)
    }
    log(`[vicenet] pareamento de ${agent}: ${ok ? 'concluído' : 'cancelado (código errado demais)'}`)
  }
  // Mudanças no hub.json (agente novo, código de pareamento) valem sem reiniciar.
  watchFile(hubConfigPath(), { interval: 1500 }, () => {
    const next = readJson(hubConfigPath())
    if (!next) return
    try {
      hub.reload(next)
      log(`[vicenet] configuração recarregada (agentes: ${Object.keys(next.agents || {}).join(', ')})`)
    } catch (e) {
      log(`[vicenet] hub.json ignorado: ${e.message}`)
    }
  })
  const port = cfg.port || 47820
  const host = cfg.listen || '127.0.0.1'
  const started = (h) => log(`[vicenet] hub no ar em http://${h}:${port} (agentes: ${Object.keys(cfg.agents || {}).join(', ')}; rede permitida: ${(cfg.allow || []).join(', ')})`)
  hub.listen(port, host).then(
    () => started(host),
    (e) => {
      if (e.code === 'EADDRNOTAVAIL' && host !== '0.0.0.0') {
        // O IP da máquina mudou (DHCP): escuta em todas as interfaces; a lista "allow" continua filtrando.
        log(`[vicenet] o IP ${host} não existe mais nesta máquina; escutando em todas as interfaces (rode "cli.mjs hub-init --listen <IP>" para fixar)`)
        hub.listen(port, '0.0.0.0').then(() => started('0.0.0.0'), (e2) => (log(`[vicenet] não consegui abrir a porta ${port}: ${e2.code || e2.message}`), process.exit(1)))
        return
      }
      log(`[vicenet] não consegui abrir ${host}:${port}: ${e.code || e.message}${e.code === 'EADDRINUSE' ? ' (o hub já está rodando?)' : ''}`)
      process.exit(1)
    },
  )
  const stop = () => hub.close().then(() => process.exit(0))
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
}
