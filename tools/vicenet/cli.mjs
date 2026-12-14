#!/usr/bin/env node
// VIceNet: linha de comando (configuração, pareamento, watch para o Monitor, hook do Claude Code).
// Ajuda: node tools/vicenet/cli.mjs ajuda
import { randomBytes } from 'node:crypto'
import { networkInterfaces, hostname, platform } from 'node:os'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import {
  DEFAULT_PORT, AGENT_RE, BROADCAST, PRESENCE, KINDS, TASK_STATES, configDir, clientConfigPath, hubConfigPath, statePath,
  readJson, writeJson, newSecret, newPairCode, pairProof, openSecret, loadClient, request,
} from './lib.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const cmd = (args.shift() || 'ajuda').toLowerCase()

function flag(name, def) {
  const i = args.indexOf(`--${name}`)
  if (i < 0) return def
  const v = args[i + 1]
  args.splice(i, 2)
  return v
}
function bool(name) {
  const i = args.indexOf(`--${name}`)
  if (i < 0) return false
  args.splice(i, 1)
  return true
}
const die = (msg, code = 1) => {
  console.error(msg)
  process.exit(code)
}
function need() {
  const cfg = loadClient()
  if (!cfg) die(`VIceNet ainda não configurado nesta máquina (${clientConfigPath()}).\nNa máquina base: node tools/vicenet/cli.mjs pair <agente>\nAqui: node tools/vicenet/cli.mjs join <http://IP:${DEFAULT_PORT}> <agente> <código>`)
  return cfg
}
async function call(method, path, body, opts) {
  try {
    return await request(need(), method, path, body, opts)
  } catch (e) {
    die(`erro: ${e.message}`)
  }
}

/** IPv4 da rede local (primeiro endereço privado que não é loopback/virtual). */
function lanAddress() {
  const all = []
  for (const [name, list] of Object.entries(networkInterfaces())) {
    for (const a of list || []) {
      if (a.family !== 'IPv4' || a.internal) continue
      if (!/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)) continue
      const virtual = /vethernet|virtualbox|vmware|docker|wsl|hyper-v|tailscale|zerotier|loopback|vbox|br-|virbr/i.test(name)
      all.push({ name, address: a.address, netmask: a.netmask, virtual })
    }
  }
  all.sort((a, b) => Number(a.virtual) - Number(b.virtual))
  return all[0] || null
}
function cidrOf(address, netmask) {
  const bits = netmask.split('.').reduce((n, o) => n + (Number(o) >>> 0).toString(2).split('1').length - 1, 0)
  const ip = address.split('.').map(Number)
  const m = netmask.split('.').map(Number)
  return `${ip.map((o, i) => o & m[i]).join('.')}/${bits}`
}

const short = (s, n = 160) => String(s).replace(/\s+/g, ' ').slice(0, n)
const when = (iso) => (iso ? new Date(iso).toLocaleString() : '-')

const commands = {
  async ajuda() {
    console.log(`VIceNet — rede local de agentes do Claude Code (hub na máquina base)

Máquina base (uma vez):
  hub-init [--agent agente-pc] [--listen IP] [--port ${DEFAULT_PORT}]   cria hub.json e client.json locais
  hub-install            inicia o hub com o sistema (Windows: tarefa agendada; Linux: systemd --user)
  hub-uninstall          remove a inicialização automática
  hub                    roda o hub neste terminal
  pair <agente> [--min 15]  gera um código de uso único para outra máquina entrar
  firewall               mostra o comando (admin) que libera a porta só para a rede local

Outras máquinas:
  join <http://IP:${DEFAULT_PORT}> <agente> <CÓDIGO>    entra na rede com o código mostrado no "pair"

Uso diário (qualquer máquina):
  doctor                 confere configuração, hub, relógio e identidade
  agents                 quem está online e o estado de cada um
  status <${PRESENCE.filter((p) => p !== 'ausente').join('|')}> [nota]
  send <agente|${BROADCAST}> <texto...> [--kind ${KINDS.join('|')}] [--task N] [--reply N]
  inbox [--all] [--peek]  mensagens não lidas (--peek não marca como lidas)
  tasks [--open] [--mine]
  task <id>
  task-new <título> [--to agente] [--desc texto] [--files a,b] [--branch nome]
  task-set <id> [--state "${TASK_STATES.join('|')}"] [--to agente] [--note texto] [--branch nome]
  watch                  fica esperando eventos (use com a ferramenta Monitor do Claude Code)
  hook                   resumo curto para hooks do Claude Code (silencioso se não houver nada)

Configuração local: ${configDir()}`)
  },

  async 'hub-init'() {
    const agent = flag('agent', 'agente-pc')
    if (!AGENT_RE.test(agent)) die('nome de agente inválido (use letras minúsculas, números e hífen)')
    const lan = lanAddress()
    const listen = flag('listen', lan?.address || '127.0.0.1')
    const port = Number(flag('port', DEFAULT_PORT))
    const cur = readJson(hubConfigPath())
    if (cur && !bool('force')) {
      // Atualiza endereço/porta sem trocar segredos.
      cur.listen = listen
      cur.port = port
      cur.allow = [...new Set([...(cur.allow || []), lan ? cidrOf(lan.address, lan.netmask) : '127.0.0.1/32', '127.0.0.1/32'])]
      writeJson(hubConfigPath(), cur)
      console.log(`hub.json já existia: endereço atualizado para ${listen}:${port} (segredos mantidos; --force recria tudo).`)
    } else {
      const allow = [lan ? cidrOf(lan.address, lan.netmask) : '127.0.0.1/32', '127.0.0.1/32']
      writeJson(hubConfigPath(), { listen, port, allow: [...new Set(allow)], agents: { [agent]: { secret: newSecret() } }, pairings: {} })
      console.log(`hub.json criado em ${hubConfigPath()}`)
    }
    const hubCfg = readJson(hubConfigPath())
    if (!hubCfg.agents[agent]) {
      hubCfg.agents[agent] = { secret: newSecret() }
      writeJson(hubConfigPath(), hubCfg)
    }
    writeJson(clientConfigPath(), { hub: `http://${listen}:${port}`, agent, secret: hubCfg.agents[agent].secret })
    console.log(`Este computador é ${agent}. Hub em http://${listen}:${port}; rede permitida: ${hubCfg.allow.join(', ')}`)
    console.log('Próximos passos: "hub-install" (ou "hub"), "firewall" e "pair <agente>" para cada máquina.')
  },

  async hub() {
    const r = spawnSync(process.execPath, [join(HERE, 'hub.mjs')], { stdio: 'inherit' })
    process.exit(r.status ?? 1)
  },

  async 'hub-install'() {
    if (!readJson(hubConfigPath())) die('rode "hub-init" antes.')
    const node = process.execPath
    // Copia o hub para uma pasta fixa: as pastas de versão do repositório mudam a cada entrega.
    const runtime = join(configDir(), 'runtime')
    mkdirSync(runtime, { recursive: true })
    for (const f of ['hub.mjs', 'lib.mjs']) copyFileSync(join(HERE, f), join(runtime, f))
    const hubScript = join(runtime, 'hub.mjs')
    if (platform() === 'win32') {
      // Tarefa do usuário (sem admin) que inicia no logon, escondida, e reinicia se cair.
      const ps = `
$ErrorActionPreference = 'Stop'
$a = New-ScheduledTaskAction -Execute '${node.replace(/'/g, "''")}' -Argument '"${hubScript.replace(/'/g, "''")}"' -WorkingDirectory '${runtime.replace(/'/g, "''")}'
$t = New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\\$env:USERNAME"
$s = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -StartWhenAvailable -Hidden
$p = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\\$env:USERNAME" -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName 'VIceNet Hub' -Action $a -Trigger $t -Settings $s -Principal $p -Description 'Hub do VIceNet (rede local de agentes do Claude Code)' -Force | Out-Null
Start-ScheduledTask -TaskName 'VIceNet Hub'
'ok'`
      const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { encoding: 'utf8' })
      if (r.status !== 0) die(`falhou ao registrar a tarefa: ${r.stderr || r.stdout}`)
      console.log('Tarefa agendada "VIceNet Hub" criada (inicia no logon deste usuário) e iniciada.')
      console.log(`O hub roda de ${runtime} (cópia); depois de atualizar o VIceNet no repositório, rode hub-install de novo.`)
    } else {
      const unitDir = join(process.env.XDG_CONFIG_HOME || join(process.env.HOME, '.config'), 'systemd', 'user')
      mkdirSync(unitDir, { recursive: true })
      writeFileSync(join(unitDir, 'vicenet-hub.service'), `[Unit]\nDescription=VIceNet hub\nAfter=network-online.target\n\n[Service]\nExecStart=${node} ${hubScript}\nRestart=always\nRestartSec=5\n\n[Install]\nWantedBy=default.target\n`)
      for (const c of [['daemon-reload'], ['enable', '--now', 'vicenet-hub.service']]) {
        const r = spawnSync('systemctl', ['--user', ...c], { encoding: 'utf8' })
        if (r.status !== 0) die(`systemctl --user ${c.join(' ')} falhou: ${r.stderr}`)
      }
      console.log('Serviço systemd do usuário "vicenet-hub" ativo. Para rodar sem login: loginctl enable-linger $USER')
    }
  },

  async 'hub-uninstall'() {
    if (platform() === 'win32') {
      spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', "Stop-ScheduledTask -TaskName 'VIceNet Hub' -ErrorAction SilentlyContinue; Unregister-ScheduledTask -TaskName 'VIceNet Hub' -Confirm:$false -ErrorAction SilentlyContinue"], { stdio: 'inherit' })
    } else {
      spawnSync('systemctl', ['--user', 'disable', '--now', 'vicenet-hub.service'], { stdio: 'inherit' })
    }
    console.log('Inicialização automática removida (a configuração e o histórico continuam em ' + configDir() + ').')
  },

  async firewall() {
    const cfg = readJson(hubConfigPath())
    if (!cfg) die('rode "hub-init" antes.')
    const remote = (cfg.allow || []).filter((c) => !c.startsWith('127.')).join(',') || 'LocalSubnet'
    if (platform() === 'win32') {
      console.log('Rode num PowerShell como administrador (libera só TCP ' + cfg.port + ', só perfil Privado, só a rede local):\n')
      console.log(`New-NetFirewallRule -DisplayName 'VIceNet Hub' -Direction Inbound -Action Allow -Protocol TCP -LocalPort ${cfg.port} -Profile Private -RemoteAddress ${remote} -Program '${process.execPath}'`)
      console.log(`\nPara desfazer: Remove-NetFirewallRule -DisplayName 'VIceNet Hub'`)
    } else {
      console.log(`sudo ufw allow from ${remote.split(',')[0]} to any port ${cfg.port} proto tcp comment 'VIceNet'`)
    }
  },

  async pair() {
    const rotate = bool('rotate')
    const minutes = Math.min(1440, Math.max(1, Number(flag('min', 15)) || 15))
    const agent = args[0]
    if (!agent || !AGENT_RE.test(agent) || agent === BROADCAST) die('uso: pair <agente> [--min 15] [--rotate]  (ex.: pair agente-notebook)')
    const cfg = readJson(hubConfigPath())
    if (!cfg) die('rode "hub-init" antes (pair só roda na máquina base).')
    cfg.agents ||= {}
    cfg.pairings ||= {}
    const fresh = !cfg.agents[agent]
    if (fresh || rotate) cfg.agents[agent] = { secret: newSecret() }
    const code = newPairCode()
    cfg.pairings[agent] = { code, expires: Date.now() + minutes * 60_000 }
    writeJson(hubConfigPath(), cfg)
    console.log(`Código para ${agent}: ${code}  (vale ${minutes} minutos, uso único)`)
    console.log(`Na outra máquina, dentro do repositório:\n  node tools/vicenet/cli.mjs join http://${cfg.listen === '0.0.0.0' ? lanAddress()?.address : cfg.listen}:${cfg.port} ${agent} ${code}`)
    if (!fresh) console.log('(o agente já existia: o segredo foi mantido; use --rotate para trocar)')
  },

  async join() {
    const [hub, agent, code] = args
    if (!hub || !agent || !code) die('uso: join <http://IP:porta> <agente> <CÓDIGO>')
    if (!/^https?:\/\/[^/]+$/.test(hub.replace(/\/$/, ''))) die('endereço do hub inválido (ex.: http://192.168.1.80:47820)')
    const ts = String(Date.now())
    const nonce = randomBytes(12).toString('hex')
    const body = JSON.stringify({ agent, ts, nonce, proof: pairProof(code, agent, ts, nonce) })
    const res = await new Promise((resolveP) => {
      const req = http.request(new URL('/pair', hub), { method: 'POST', headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) }, timeout: 15000 }, (r) => {
        const chunks = []
        r.on('data', (c) => chunks.push(c))
        r.on('end', () => {
          let data = null
          try {
            data = JSON.parse(Buffer.concat(chunks).toString('utf8'))
          } catch {}
          resolveP({ status: r.statusCode, data })
        })
      })
      req.on('timeout', () => req.destroy(new Error('sem resposta')))
      req.on('error', (e) => resolveP({ status: 0, data: { error: `não alcancei ${hub}: ${e.code || e.message}. O hub está rodando e a porta liberada no firewall da máquina base?` } }))
      req.end(body)
    })
    if (res.status !== 200) die(`pareamento falhou: ${res.data?.error || 'HTTP ' + res.status}`)
    let secret
    try {
      secret = openSecret(code, res.data.box)
    } catch {
      die('resposta do hub não confere com o código (código errado?)')
    }
    writeJson(clientConfigPath(), { hub: hub.replace(/\/$/, ''), agent, secret })
    console.log(`Pronto: este computador (${hostname()}) agora é ${agent} na rede VIceNet. Configuração em ${clientConfigPath()}`)
    const me = await request({ hub, agent, secret }, 'GET', '/v1/me').catch((e) => ({ error: e.message }))
    console.log(me.error ? `aviso: ${me.error}` : 'Conexão autenticada conferida.')
  },

  async doctor() {
    const cfg = loadClient()
    const hubCfg = readJson(hubConfigPath())
    console.log(`Pasta de configuração: ${configDir()}`)
    console.log(`Node ${process.versions.node} ${Number(process.versions.node.split('.')[0]) >= 22 ? 'ok' : '(precisa 22.5 ou mais novo)'}`)
    if (hubCfg) console.log(`Esta é a máquina base: hub em ${hubCfg.listen}:${hubCfg.port}, agentes ${Object.keys(hubCfg.agents || {}).join(', ')}`)
    if (!cfg) return console.log('Cliente: não configurado (use join).')
    console.log(`Cliente: ${cfg.agent} → ${cfg.hub}`)
    const t0 = Date.now()
    try {
      const me = await request(cfg, 'GET', '/v1/me')
      console.log(`Hub: ok em ${Date.now() - t0} ms, autenticado como ${me.agent}`)
      const { agents } = await request(cfg, 'GET', '/v1/agents')
      for (const a of agents) console.log(`  ${a.online ? '●' : '○'} ${a.name}: ${a.status}${a.note ? ` — ${a.note}` : ''}`)
    } catch (e) {
      console.log(`Hub: ${e.message}`)
      process.exitCode = 1
    }
  },

  async agents() {
    const { agents } = await call('GET', '/v1/agents')
    for (const a of agents) console.log(`${a.online ? '●' : '○'} ${a.name.padEnd(18)} ${a.status.padEnd(11)} ${a.note || ''}  (visto: ${when(a.lastSeen)})`)
  },

  async status() {
    const [status, ...note] = args
    if (!status) die(`uso: status <${PRESENCE.filter((p) => p !== 'ausente').join('|')}> [nota]`)
    const r = await call('POST', '/v1/status', { status, note: note.join(' ') })
    console.log(`${r.name}: ${r.status}${r.note ? ` — ${r.note}` : ''}`)
  },

  async send() {
    const kind = flag('kind')
    const task = flag('task')
    const reply = flag('reply')
    const [to, ...text] = args
    if (!to || !text.length) die('uso: send <agente|todos> <texto...>')
    const r = await call('POST', '/v1/messages', { to, text: text.join(' '), kind, task_id: task && Number(task), reply_to: reply && Number(reply) })
    console.log(`mensagem #${r.id} enviada para ${r.to}`)
  },

  async inbox() {
    const all = bool('all')
    const peek = bool('peek')
    const { messages } = await call('GET', `/v1/inbox?${all ? 'all=1&' : ''}${peek ? 'mark=0' : ''}`)
    if (!messages.length) return console.log(all ? 'sem mensagens' : 'nenhuma mensagem não lida')
    for (const m of messages) console.log(`#${m.id} [${when(m.ts)}] ${m.from_agent} → ${m.to_agent} (${m.kind}${m.task_id ? `, tarefa #${m.task_id}` : ''}${m.reply_to ? `, resposta a #${m.reply_to}` : ''}):\n${m.text}\n`)
  },

  async tasks() {
    const qs = new URLSearchParams()
    if (bool('open')) qs.set('open', '1')
    if (bool('mine')) qs.set('assignee', 'eu')
    const { tasks } = await call('GET', `/v1/tasks?${qs}`)
    if (!tasks.length) return console.log('nenhuma tarefa')
    for (const t of tasks) console.log(`#${t.id} [${t.state}] ${t.title}  (de ${t.creator}${t.assignee ? `, com ${t.assignee}` : ''}${t.branch ? `, branch ${t.branch}` : ''})`)
  },

  async task() {
    const id = Number(args[0])
    if (!id) die('uso: task <id>')
    const { task, events } = await call('GET', `/v1/tasks/${id}`)
    console.log(`#${task.id} ${task.title}\nestado: ${task.state} | criador: ${task.creator} | responsável: ${task.assignee || '-'} | branch: ${task.branch || '-'}\narquivos: ${task.files.join(', ') || '-'}\n\n${task.description || '(sem descrição)'}\n`)
    for (const e of events) console.log(`  ${when(e.ts)} ${e.agent}${e.state ? ` → ${e.state}` : ''}${e.assignee ? ` (responsável ${e.assignee})` : ''}${e.note ? `: ${e.note}` : ''}`)
  },

  async 'task-new'() {
    const to = flag('to')
    const desc = flag('desc', '')
    const files = flag('files')
    const branch = flag('branch', '')
    const title = args.join(' ')
    if (!title) die('uso: task-new <título> [--to agente] [--desc texto] [--files a,b] [--branch nome]')
    const r = await call('POST', '/v1/tasks', { title, description: desc, assignee: to, files: files ? files.split(',') : [], branch })
    console.log(`tarefa #${r.task.id} criada`)
    for (const c of r.conflicts) console.log(`  atenção: arquivos em comum com #${c.task} (${c.title}, ${c.assignee || 'sem responsável'}): ${c.files.join(', ')}`)
  },

  async 'task-set'() {
    const id = Number(args.shift())
    if (!id) die('uso: task-set <id> [--state estado] [--to agente] [--note texto] [--branch nome] [--files a,b]')
    const body = {}
    const state = flag('state')
    const to = flag('to')
    const note = flag('note')
    const branch = flag('branch')
    const files = flag('files')
    if (state) body.state = state
    if (to !== undefined) body.assignee = to
    if (note) body.note = note
    if (branch !== undefined) body.branch = branch
    if (files !== undefined) body.files = files ? files.split(',') : []
    if (bool('reopen')) body.reopen = true
    const r = await call('POST', `/v1/tasks/${id}`, body)
    console.log(`#${r.task.id} [${r.task.state}] ${r.task.title} (responsável: ${r.task.assignee || '-'})`)
    for (const c of r.conflicts) console.log(`  atenção: arquivos em comum com #${c.task} (${c.title}): ${c.files.join(', ')}`)
  },

  /** Long-poll contínuo: uma linha por evento (feito para a ferramenta Monitor). Nunca sai sozinho por queda do hub. */
  async watch() {
    const cfg = need()
    const state = readJson(statePath(), {})
    const key = `${cfg.agent}@${cfg.hub}`
    let cursor = state[key]
    let offline = false
    const save = () => {
      const s = readJson(statePath(), {})
      s[key] = cursor
      writeJson(statePath(), s)
    }
    const out = (line) => process.stdout.write(`[VIceNet] ${line}\n`)
    let first = true
    for (;;) {
      try {
        if (cursor === undefined) {
          cursor = (await request(cfg, 'GET', '/v1/wait')).cursor
          save()
        }
        if (first) {
          const { messages } = await request(cfg, 'GET', '/v1/inbox?mark=0')
          out(`conectado como ${cfg.agent} em ${cfg.hub}${messages.length ? `; ${messages.length} mensagem(ns) não lida(s): use vicenet_inbox` : ''}`)
          first = false
        }
        if (offline) {
          out('hub de volta; conexão restabelecida')
          offline = false
        }
        const r = await request(cfg, 'GET', `/v1/wait?since=${cursor}&timeout=25`, undefined, { timeoutMs: 40_000 })
        for (const e of r.events) {
          const hint = e.type === 'message' ? ' → leia com vicenet_inbox' : e.type === 'task' ? ` → veja com vicenet_task (id ${e.ref_id})` : ''
          out(`${e.summary}${hint}`)
        }
        if (r.cursor !== cursor) {
          cursor = r.cursor
          save()
        }
      } catch (e) {
        if (e.status === 401) {
          out(`recusado pelo hub (${e.message}); parei. Refaça o pareamento ou acerte o relógio.`)
          process.exit(1)
        }
        if (!offline) out(`hub fora do ar (${e.code || e.message}); tentando de novo a cada 15 s, trabalhe normalmente`)
        offline = true
        await new Promise((r) => setTimeout(r, 15_000))
      }
    }
  },

  /** Para hooks (SessionStart/UserPromptSubmit): uma linha curta só quando há algo; nunca falha nem demora. */
  async hook() {
    const cfg = loadClient()
    if (!cfg) return
    try {
      const [{ messages }, { tasks }] = await Promise.all([
        request(cfg, 'GET', '/v1/inbox?mark=0&limit=20', undefined, { timeoutMs: 1500 }),
        request(cfg, 'GET', '/v1/tasks?open=1&assignee=eu', undefined, { timeoutMs: 1500 }),
      ])
      const waiting = tasks.filter((t) => t.state === 'pendente')
      const parts = []
      if (messages.length) parts.push(`${messages.length} mensagem(ns) não lida(s) de ${[...new Set(messages.map((m) => m.from_agent))].join(', ')}: use vicenet_inbox`)
      if (waiting.length) parts.push(`${waiting.length} tarefa(s) pendente(s) para você (${waiting.map((t) => `#${t.id} ${short(t.title, 60)}`).join('; ')}): veja com vicenet_tasks`)
      if (parts.length) console.log(`VIceNet (${cfg.agent}): ${parts.join(' | ')}`)
    } catch {
      /* hub fora do ar: silêncio, não atrapalha a sessão */
    }
  },
}

if (!commands[cmd]) die(`comando desconhecido: ${cmd}. Use "ajuda".`)
await commands[cmd]()
