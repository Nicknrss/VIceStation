/**
 * Status do Discord (Rich Presence): enquanto o jogo roda, o perfil mostra "Jogando <nome do aplicativo do
 * Discord>" com o tempo de jogo e as conquistas. O nome que aparece é o do aplicativo cadastrado no portal de
 * desenvolvedores do Discord (DISCORD_APP_ID); por isso ele se chama "Grand Theft Auto VI".
 *
 * Fala com o Discord aberto no PC pelo pipe local \\?\pipe\discord-ipc-N (o mesmo protocolo do SDK oficial):
 * cada mensagem é opcode (int32 LE) + tamanho (int32 LE) + JSON. Nada passa pela internet a partir daqui; se o
 * Discord não estiver aberto, tenta de novo de tempos em tempos, sem erro na tela.
 */
import net from 'node:net';
import { randomUUID } from 'node:crypto';
import { log } from './logger';

/** Aplicativo "Grand Theft Auto VI" no portal de desenvolvedores do Discord (criado pelo Nicknrss). Vazio: o recurso fica parado. */
export const DISCORD_APP_ID = '1580654353629581414';

const OP_HANDSHAKE = 0;
const OP_FRAME = 1;
const OP_CLOSE = 2;
const OP_PING = 3;
const OP_PONG = 4;

export interface PresenceInfo {
  /** Início da sessão (ISO); vira o contador "há 12:34" do Discord. */
  startedAt: string | null;
  details: string;
  state?: string;
  largeText: string;
}

export function encodeFrame(op: number, payload: unknown): Buffer {
  const json = Buffer.from(JSON.stringify(payload), 'utf8');
  const head = Buffer.alloc(8);
  head.writeInt32LE(op, 0);
  head.writeInt32LE(json.length, 4);
  return Buffer.concat([head, json]);
}

/** Separa os quadros completos de um buffer; devolve o que sobrou (quadro incompleto). */
export function decodeFrames(buf: Buffer): { frames: { op: number; data: unknown }[]; rest: Buffer } {
  const frames: { op: number; data: unknown }[] = [];
  let at = 0;
  while (buf.length - at >= 8) {
    const op = buf.readInt32LE(at);
    const len = buf.readInt32LE(at + 4);
    if (buf.length - at - 8 < len) break;
    let data: unknown = null;
    try {
      data = JSON.parse(buf.subarray(at + 8, at + 8 + len).toString('utf8'));
    } catch {
      data = null;
    }
    frames.push({ op, data });
    at += 8 + len;
  }
  return { frames, rest: buf.subarray(at) };
}

/** A atividade no formato do comando SET_ACTIVITY do Discord. */
export function buildActivity(info: PresenceInfo): Record<string, unknown> {
  const start = info.startedAt ? Date.parse(info.startedAt) : NaN;
  const activity: Record<string, unknown> = {
    type: 0,
    details: info.details.slice(0, 128),
    assets: { large_image: 'cover', large_text: info.largeText.slice(0, 128) },
    instance: false,
  };
  if (info.state) activity.state = info.state.slice(0, 128);
  if (Number.isFinite(start)) activity.timestamps = { start };
  return activity;
}

function pipePaths(): string[] {
  const forced = process.env.VICE_STATION_DISCORD_PIPE;
  if (forced) return [forced];
  return Array.from({ length: 10 }, (_, i) => `\\\\?\\pipe\\discord-ipc-${i}`);
}

function connectOne(p: string, timeoutMs: number): Promise<net.Socket> {
  return new Promise((resolve, reject) => {
    const sock = net.createConnection(p);
    const timer = setTimeout(() => {
      sock.destroy();
      reject(new Error('timeout'));
    }, timeoutMs);
    sock.once('connect', () => {
      clearTimeout(timer);
      resolve(sock);
    });
    sock.once('error', err => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

export interface DiscordPresence {
  /** Mostra (ou atualiza) o status; null limpa. */
  set(info: PresenceInfo | null): void;
  stop(): void;
  /** Só para os testes: true depois do READY do Discord. */
  readonly ready: boolean;
}

export function startDiscordPresence(opts: { appId?: string; retryMs?: number } = {}): DiscordPresence {
  const appId = opts.appId ?? (process.env.VICE_STATION_DISCORD_APP_ID || DISCORD_APP_ID);
  const retryMs = opts.retryMs ?? 15000;
  let sock: net.Socket | null = null;
  let ready = false;
  let connecting = false;
  let stopped = false;
  let wanted: PresenceInfo | null = null;
  let retryTimer: NodeJS.Timeout | null = null;
  let warned = false;

  const send = (op: number, payload: unknown) => {
    if (sock && !sock.destroyed) sock.write(encodeFrame(op, payload));
  };

  const push = () => {
    if (!ready) return;
    send(OP_FRAME, {
      cmd: 'SET_ACTIVITY',
      args: { pid: process.pid, ...(wanted ? { activity: buildActivity(wanted) } : {}) },
      nonce: randomUUID(),
    });
  };

  const drop = () => {
    ready = false;
    if (sock) {
      sock.removeAllListeners();
      sock.destroy();
      sock = null;
    }
  };

  const scheduleRetry = () => {
    if (stopped || retryTimer || !wanted) return;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      void connect();
    }, retryMs);
  };

  const connect = async () => {
    if (stopped || connecting || sock || !appId) return;
    connecting = true;
    try {
      for (const p of pipePaths()) {
        try {
          sock = await connectOne(p, 2000);
          break;
        } catch {
          sock = null;
        }
      }
    } finally {
      connecting = false;
    }
    if (!sock) {
      if (!warned) log('info', 'Discord: não encontrado aberto neste PC; nova tentativa mais tarde.');
      warned = true;
      scheduleRetry();
      return;
    }
    if (stopped) return drop();
    let buf: Buffer = Buffer.alloc(0);
    sock.on('data', (chunk: Buffer) => {
      const { frames, rest } = decodeFrames(Buffer.concat([buf, chunk]));
      buf = rest;
      for (const f of frames) {
        const d = (f.data ?? {}) as Record<string, unknown>;
        if (f.op === OP_PING) send(OP_PONG, f.data);
        else if (f.op === OP_CLOSE) {
          log('warn', 'Discord fechou a conexão:', JSON.stringify(f.data));
          drop();
          scheduleRetry();
        } else if (f.op === OP_FRAME && d.cmd === 'DISPATCH' && d.evt === 'READY') {
          ready = true;
          warned = false;
          log('info', 'Discord: conectado; status de jogo disponível.');
          push();
        } else if (f.op === OP_FRAME && d.evt === 'ERROR') {
          log('warn', 'Discord recusou o status:', JSON.stringify(d.data));
        }
      }
    });
    sock.on('error', () => undefined);
    sock.on('close', () => {
      drop();
      scheduleRetry();
    });
    send(OP_HANDSHAKE, { v: 1, client_id: appId });
  };

  if (!appId) log('info', 'Discord: sem ID de aplicativo configurado; status desligado.');

  return {
    set(info) {
      wanted = info;
      if (stopped || !appId) return;
      if (ready) push();
      else if (info) void connect();
      // Sem nada para mostrar e sem conexão: não há o que limpar.
    },
    stop() {
      stopped = true;
      if (retryTimer) clearTimeout(retryTimer);
      retryTimer = null;
      if (ready && wanted) {
        wanted = null;
        push();
      }
      setTimeout(drop, 200);
    },
    get ready() {
      return ready;
    },
  };
}
