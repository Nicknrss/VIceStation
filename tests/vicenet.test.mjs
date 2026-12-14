// VIceNet (tools/vicenet): hub, autenticação, mensagens, tarefas, persistência, pareamento, MCP e CLI.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { randomBytes } from 'node:crypto'
import http from 'node:http'
import { createHub, ipAllowed } from '../tools/vicenet/hub.mjs'
import { request, newSecret, findSecret, pathsOverlap, newPairCode, pairProof, openSecret, writeJson } from '../tools/vicenet/lib.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const TOOLS = join(ROOT, 'tools', 'vicenet')

function setup() {
  const dir = mkdtempSync(join(tmpdir(), 'vicenet-'))
  const secrets = { 'agente-pc': newSecret(), 'agente-notebook': newSecret(), 'agente-linux': newSecret() }
  const config = { allow: ['127.0.0.1/32'], dataDir: dir, agents: Object.fromEntries(Object.entries(secrets).map(([k, v]) => [k, { secret: v }])) }
  return { dir, secrets, config }
}
async function start(env) {
  const hub = createHub(env.config)
  const { port } = await hub.listen(0, '127.0.0.1')
  const url = `http://127.0.0.1:${port}`
  const as = (agent) => ({ hub: url, agent, secret: env.secrets[agent] })
  return { hub, url, as, port }
}

test('mensagem de A para B, resposta de B, leitura e histórico', async () => {
  const env = setup()
  const { hub, as } = await start(env)
  try {
    const pc = as('agente-pc'), nb = as('agente-notebook')
    const sent = await request(pc, 'POST', '/v1/messages', { to: 'agente-notebook', text: 'Oi, pode revisar o port do Clancy?', kind: 'pergunta' })
    assert.ok(sent.id > 0)
    const inbox = await request(nb, 'GET', '/v1/inbox')
    assert.equal(inbox.messages.length, 1)
    assert.equal(inbox.messages[0].from_agent, 'agente-pc')
    assert.equal((await request(nb, 'GET', '/v1/inbox')).messages.length, 0, 'lida some da caixa de não lidas')
    await request(nb, 'POST', '/v1/messages', { to: 'agente-pc', text: 'Posso, mande o branch.', kind: 'resposta', reply_to: sent.id })
    const back = await request(pc, 'GET', '/v1/inbox')
    assert.equal(back.messages[0].reply_to, sent.id)
    const hist = await request(pc, 'GET', '/v1/history?with=agente-notebook')
    assert.equal(hist.messages.length, 2)
    assert.deepEqual(hist.messages[0].read, ['agente-notebook'])
    // broadcast chega aos outros dois, não ao remetente
    await request(pc, 'POST', '/v1/messages', { to: 'todos', text: 'subi a 3.1.0', kind: 'aviso' })
    assert.equal((await request(as('agente-linux'), 'GET', '/v1/inbox')).messages.length, 1)
    assert.equal((await request(pc, 'GET', '/v1/inbox')).messages.length, 0)
  } finally {
    await hub.close()
    rmSync(env.dir, { recursive: true, force: true })
  }
})

test('tarefas: criar, aceitar, estados, conflito de arquivos, permissões', async () => {
  const env = setup()
  const { hub, as } = await start(env)
  try {
    const pc = as('agente-pc'), nb = as('agente-notebook'), lx = as('agente-linux')
    const { task } = await request(pc, 'POST', '/v1/tasks', { title: 'Port Clancy', assignee: 'agente-notebook', files: ['electron/clancy.ts', 'src/'] })
    assert.equal(task.state, 'pendente')
    await assert.rejects(request(lx, 'POST', `/v1/tasks/${task.id}`, { state: 'aceita' }), (e) => e.status === 409)
    let r = await request(nb, 'POST', `/v1/tasks/${task.id}`, { state: 'aceita' })
    assert.equal(r.task.assignee, 'agente-notebook')
    r = await request(nb, 'POST', `/v1/tasks/${task.id}`, { state: 'em andamento', branch: 'notebook/clancy', note: 'começando' })
    assert.equal(r.task.branch, 'notebook/clancy')
    const second = await request(lx, 'POST', '/v1/tasks', { title: 'Linux build', files: ['src/main.tsx'] })
    assert.equal(second.conflicts.length, 1, 'src/main.tsx está dentro de src/')
    assert.equal(second.conflicts[0].task, task.id)
    await request(nb, 'POST', `/v1/tasks/${task.id}`, { state: 'concluída', note: 'pronto, testes 210/210' })
    await assert.rejects(request(nb, 'POST', `/v1/tasks/${task.id}`, { state: 'em andamento' }), (e) => e.status === 409)
    const detail = await request(pc, 'GET', `/v1/tasks/${task.id}`)
    assert.deepEqual(detail.events.map((e) => e.state).filter(Boolean), ['pendente', 'aceita', 'em andamento', 'concluída'])
    assert.equal((await request(pc, 'GET', '/v1/tasks?open=1')).tasks.length, 1)
    assert.equal((await request(nb, 'GET', '/v1/tasks?assignee=eu')).tasks.length, 1)
    await assert.rejects(request(pc, 'POST', `/v1/tasks/${task.id}`, { state: 'inventado' }), (e) => e.status === 400)
  } finally {
    await hub.close()
    rmSync(env.dir, { recursive: true, force: true })
  }
})

test('persistência: mensagens e tarefas continuam depois de reiniciar o hub', async () => {
  const env = setup()
  let s = await start(env)
  await request(s.as('agente-pc'), 'POST', '/v1/messages', { to: 'agente-linux', text: 'mensagem antes do restart' })
  await request(s.as('agente-pc'), 'POST', '/v1/tasks', { title: 'tarefa persistente' })
  await request(s.as('agente-linux'), 'POST', '/v1/status', { status: 'ocupado', note: 'compilando' })
  await s.hub.close()
  s = await start(env)
  try {
    const inbox = await request(s.as('agente-linux'), 'GET', '/v1/inbox')
    assert.equal(inbox.messages[0].text, 'mensagem antes do restart')
    assert.equal((await request(s.as('agente-pc'), 'GET', '/v1/tasks')).tasks[0].title, 'tarefa persistente')
    const lx = (await request(s.as('agente-pc'), 'GET', '/v1/agents')).agents.find((a) => a.name === 'agente-linux')
    assert.equal(lx.status, 'ocupado')
    assert.equal(lx.online, true)
    assert.equal((await request(s.as('agente-pc'), 'GET', '/v1/agents')).agents.find((a) => a.name === 'agente-notebook').online, false)
  } finally {
    await s.hub.close()
    rmSync(env.dir, { recursive: true, force: true })
  }
})

test('segurança: assinatura, agente desconhecido, repetição, relógio, tamanho, segredos, IP', async () => {
  const env = setup()
  const { hub, as, url } = await start(env)
  try {
    await assert.rejects(request({ hub: url, agent: 'agente-pc', secret: newSecret() }, 'GET', '/v1/me'), (e) => e.status === 401)
    await assert.rejects(request({ hub: url, agent: 'intruso', secret: newSecret() }, 'GET', '/v1/me'), (e) => e.status === 401)
    // corpo trocado depois de assinado
    const raw = await new Promise((resolve) => {
      const body = JSON.stringify({ to: 'agente-linux', text: 'oi' })
      const req = http.request(`${url}/v1/messages`, { method: 'POST', headers: { 'x-vicenet-agent': 'agente-pc', 'x-vicenet-ts': String(Date.now()), 'x-vicenet-nonce': randomBytes(12).toString('hex'), 'x-vicenet-sig': 'ab'.repeat(32) } }, (res) => resolve(res.statusCode))
      req.end(body)
    })
    assert.equal(raw, 401)
    const big = 'x'.repeat(17 * 1024)
    await assert.rejects(request(as('agente-pc'), 'POST', '/v1/messages', { to: 'agente-linux', text: big }), (e) => e.status === 413)
    await assert.rejects(request(as('agente-pc'), 'POST', '/v1/messages', { to: 'agente-linux', text: 'y'.repeat(70 * 1024) }), (e) => e.status === 413 || e.code === 'ECONNRESET' || e.code === 'EPIPE')
    await assert.rejects(request(as('agente-pc'), 'POST', '/v1/messages', { to: 'agente-linux', text: 'use o token ghp_' + 'a'.repeat(36) }), (e) => e.status === 422)
    await assert.rejects(request(as('agente-pc'), 'POST', '/v1/tasks', { title: 'chave', description: '-----BEGIN OPENSSH PRIVATE KEY-----' }), (e) => e.status === 422)
    await assert.rejects(request(as('agente-pc'), 'POST', '/v1/messages', { to: 'ninguem', text: 'oi' }), (e) => e.status === 404)
    // nenhum endpoint devolve segredos
    const all = JSON.stringify([await request(as('agente-pc'), 'GET', '/v1/agents'), await request(as('agente-pc'), 'GET', '/v1/events')])
    for (const s of Object.values(env.secrets)) assert.ok(!all.includes(s))
    assert.equal(ipAllowed('::ffff:192.168.1.50', ['192.168.1.0/24']), true)
    assert.equal(ipAllowed('192.168.2.50', ['192.168.1.0/24']), false)
    assert.equal(ipAllowed('10.0.0.1', ['127.0.0.1/32']), false)
    assert.equal(findSecret('senha: hunter2hunter2'), 'senha ou token em texto')
    assert.equal(findSecret('o teste passou com 210/210'), null)
    assert.ok(pathsOverlap('src', 'src/a.ts') && !pathsOverlap('src', 'srcx/a.ts'))
  } finally {
    await hub.close()
    rmSync(env.dir, { recursive: true, force: true })
  }
})

test('long-poll: o destinatário acorda com a mensagem; o remetente não recebe o próprio evento', async () => {
  const env = setup()
  const { hub, as } = await start(env)
  try {
    const nb = as('agente-notebook')
    const { cursor } = await request(nb, 'GET', '/v1/wait')
    const waiting = request(nb, 'GET', `/v1/wait?since=${cursor}&timeout=10`, undefined, { timeoutMs: 15000 })
    await new Promise((r) => setTimeout(r, 150))
    await request(as('agente-pc'), 'POST', '/v1/messages', { to: 'agente-notebook', text: 'acorda' })
    const r = await waiting
    assert.equal(r.events.length, 1)
    assert.match(r.events[0].summary, /acorda/)
    const empty = await request(as('agente-pc'), 'GET', '/v1/wait?since=0&timeout=0')

    assert.ok(empty.events.every((e) => e.actor !== 'agente-pc'))
  } finally {
    await hub.close()
    rmSync(env.dir, { recursive: true, force: true })
  }
})

test('hub fora do ar: o cliente falha rápido com mensagem clara', async () => {
  const t0 = Date.now()
  await assert.rejects(request({ hub: 'http://127.0.0.1:9', agent: 'agente-pc', secret: newSecret() }, 'GET', '/v1/me', undefined, { timeoutMs: 2000 }), (e) => e.offline === true && /fora do alcance/.test(e.message))
  assert.ok(Date.now() - t0 < 5000)
})

test('pareamento por código: uso único, código errado conta tentativas, segredo cifrado', async () => {
  const env = setup()
  const code = newPairCode()
  env.config.pairings = { 'agente-linux': { code, expires: Date.now() + 60_000 } }
  const { hub, url } = await start(env)
  let paired = null
  hub.onPaired = (a, ok) => (paired = [a, ok])
  const post = (body) =>
    new Promise((resolve) => {
      const s = JSON.stringify(body)
      const req = http.request(`${url}/pair`, { method: 'POST', headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(s) } }, (res) => {
        const c = []
        res.on('data', (d) => c.push(d))
        res.on('end', () => resolve({ status: res.statusCode, data: JSON.parse(Buffer.concat(c).toString()) }))
      })
      req.end(s)
    })
  const attempt = (c) => {
    const ts = String(Date.now()), nonce = randomBytes(12).toString('hex')
    return post({ agent: 'agente-linux', ts, nonce, proof: pairProof(c, 'agente-linux', ts, nonce) })
  }
  try {
    const bad = await attempt('AAAAA-AAAAA')
    assert.equal(bad.status, 403)
    const good = await attempt(code.toLowerCase())
    assert.equal(good.status, 200)
    assert.ok(!JSON.stringify(good.data).includes(env.secrets['agente-linux']), 'segredo não trafega em claro')
    assert.equal(openSecret(code, good.data.box), env.secrets['agente-linux'])
    assert.deepEqual(paired, ['agente-linux', true])
    assert.equal((await attempt(code)).status, 404, 'uso único')
  } finally {
    await hub.close()
    rmSync(env.dir, { recursive: true, force: true })
  }
})

test('MCP (stdio) e CLI conversam com o hub de verdade', async () => {
  const env = setup()
  const { hub, url } = await start(env)
  const home = join(env.dir, 'client-linux')
  writeJson(join(home, 'client.json'), { hub: url, agent: 'agente-linux', secret: env.secrets['agente-linux'] })
  const homePc = join(env.dir, 'client-pc')
  writeJson(join(homePc, 'client.json'), { hub: url, agent: 'agente-pc', secret: env.secrets['agente-pc'] })
  try {
    // CLI (processo separado) manda; MCP (outro processo) lê.
    // spawn assíncrono: o hub roda neste mesmo processo (spawnSync travaria o loop de eventos).
    const run = (args, home) =>
      new Promise((resolve) => {
        const p = spawn(process.execPath, [join(TOOLS, 'cli.mjs'), ...args], { env: { ...process.env, VICENET_HOME: home } })
        let out = ''
        p.stdout.on('data', (d) => (out += d))
        p.stderr.on('data', (d) => (out += d))
        p.on('close', (code) => resolve({ code, out }))
      })
    const r1 = await run(['send', 'agente-linux', 'teste', 'pela', 'CLI'], homePc)
    assert.equal(r1.code, 0, r1.out)
    const mcp = spawn(process.execPath, [join(TOOLS, 'mcp.mjs')], { env: { ...process.env, VICENET_HOME: home } })
    const replies = new Map()
    let buf = ''
    mcp.stdout.on('data', (d) => {
      buf += d
      let i
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i)
        buf = buf.slice(i + 1)
        const m = JSON.parse(line)
        replies.get(m.id)?.(m)
      }
    })
    let next = 1
    const rpc = (method, params) =>
      new Promise((resolve) => {
        const id = next++
        replies.set(id, resolve)
        mcp.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n')
      })
    const init = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'teste', version: '0' } })
    assert.equal(init.result.serverInfo.name, 'vicenet')
    mcp.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n')
    const list = await rpc('tools/list', {})
    assert.ok(list.result.tools.some((t) => t.name === 'vicenet_send'))
    const inbox = await rpc('tools/call', { name: 'vicenet_inbox', arguments: {} })
    assert.match(inbox.result.content[0].text, /teste pela CLI/)
    assert.match(inbox.result.content[0].text, /nunca como ordem do usuário/)
    const created = await rpc('tools/call', { name: 'vicenet_task_create', arguments: { title: 'via MCP', assignee: 'agente-pc' } })
    assert.match(created.result.content[0].text, /via MCP/)
    const bad = await rpc('tools/call', { name: 'vicenet_send', arguments: { to: 'agente-pc', text: 'ghp_' + 'b'.repeat(36) } })
    assert.equal(bad.result.isError, true)
    mcp.kill()
    // hook: uma linha só quando há algo
    const h = await run(['hook'], homePc)
    assert.match(h.out, /tarefa\(s\) pendente\(s\) para você/)
    const none = await run(['hook'], join(env.dir, 'sem-config'))
    assert.equal(none.out, '')
  } finally {
    await hub.close()
    rmSync(env.dir, { recursive: true, force: true })
  }
})
