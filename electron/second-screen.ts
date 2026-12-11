/**
 * Segunda tela: o mapa interativo no celular (ou outro PC) pela rede local, como no Hyrule Tracker.
 *
 * Um servidor HTTP na rede local (porta 5191, ou a próxima livre até 5199) serve a página do mapa
 * (build/renderer/second.html) e uma API pequena:
 *   GET  /api/state    pacote + progresso + idioma
 *   GET  /api/image    imagem do mapa
 *   GET  /api/events   Server-Sent Events: o progresso a cada mudança (do PC ou de outro aparelho)
 *   POST /api/action   { type: 'done', id, done } ou { type: 'note', id, text } (só application/json)
 *
 * Aberta, sem código (escolha do usuário, igual ao Hyrule): quem estiver na mesma rede e souber o endereço
 * vê o mapa e marca o que foi feito. Não há mais nada exposto: só a página do mapa e essas rotas, sem acesso
 * a arquivos, saves ou ao jogo. POST só aceita JSON, então um site qualquer aberto no celular não consegue
 * mandar ações por formulário, e não há CORS, então outro site não lê as respostas.
 *
 * Não depende de 'electron' (roda nos testes com node --test).
 */
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import type { MapAction, MapState, SecondScreenState } from '../shared/map';
import type { MapStore } from './map-store';

export const SECOND_SCREEN_PORTS = [5191, 5192, 5193, 5194, 5195, 5196, 5197, 5198, 5199];
const MAX_BODY = 16 * 1024;
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'";

export interface SecondScreenOptions {
  store: MapStore;
  /** build/renderer: second.html e assets\. */
  staticDir: string;
  locale(): string;
  /** Portas a tentar, em ordem (os testes usam 0 = qualquer livre). */
  ports?: number[];
  host?: string;
  log?(level: 'info' | 'warn' | 'error', msg: string): void;
}

/** Endereços IPv4 da rede local, os de rede doméstica primeiro (192.168, 10, 172.16-31). */
export function lanAddresses(nets: NodeJS.Dict<os.NetworkInterfaceInfo[]> = os.networkInterfaces()): string[] {
  const list: string[] = [];
  for (const [name, infos] of Object.entries(nets)) {
    if (/vEthernet|VirtualBox|VMware|WSL|Hyper-V|Loopback|ZeroTier|Tailscale/i.test(name)) continue;
    for (const i of infos ?? []) if (i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254.')) list.push(i.address);
  }
  const rank = (a: string) => (a.startsWith('192.168.') ? 0 : a.startsWith('10.') ? 1 : /^172\.(1[6-9]|2\d|3[01])\./.test(a) ? 2 : 3);
  return [...new Set(list)].sort((a, b) => rank(a) - rank(b));
}

export class SecondScreen {
  private server: http.Server | null = null;
  private port: number | null = null;
  private error: string | undefined;
  private clients = new Set<http.ServerResponse>();
  private offStore: (() => void) | null = null;
  private listeners = new Set<(s: SecondScreenState) => void>();
  private enabled = false;

  constructor(private readonly opts: SecondScreenOptions) {}

  onState(fn: (s: SecondScreenState) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emitState(): void {
    const s = this.state();
    for (const fn of this.listeners) fn(s);
  }

  state(): SecondScreenState {
    const running = !!this.server && this.port !== null;
    return {
      enabled: this.enabled,
      running,
      port: running ? this.port : null,
      urls: running ? lanAddresses().map(a => `http://${a}:${this.port}`) : [],
      clients: this.clients.size,
      ...(this.error ? { error: this.error } : {}),
    };
  }

  async start(): Promise<SecondScreenState> {
    this.enabled = true;
    if (this.server) return this.state();
    this.error = undefined;
    for (const port of this.opts.ports ?? SECOND_SCREEN_PORTS) {
      const server = http.createServer((req, res) => void this.route(req, res));
      try {
        await new Promise<void>((resolve, reject) => {
          server.once('error', reject);
          server.listen(port, this.opts.host ?? '0.0.0.0', () => resolve());
        });
        this.server = server;
        this.port = (server.address() as { port: number }).port;
        this.offStore = this.opts.store.onChange(s => this.broadcast(s));
        this.opts.log?.('info', `Segunda tela na porta ${this.port}: ${this.state().urls.join(', ') || 'sem rede local'}`);
        this.emitState();
        return this.state();
      } catch (error) {
        server.close();
        this.error = error instanceof Error ? error.message : String(error);
      }
    }
    this.opts.log?.('warn', `Segunda tela não iniciou: ${this.error}`);
    this.emitState();
    return this.state();
  }

  async stop(): Promise<SecondScreenState> {
    this.enabled = false;
    this.offStore?.();
    this.offStore = null;
    for (const c of this.clients) c.end();
    this.clients.clear();
    const server = this.server;
    this.server = null;
    this.port = null;
    if (server) await new Promise<void>(resolve => server.close(() => resolve()));
    this.emitState();
    return this.state();
  }

  private broadcast(s: MapState): void {
    const data = `event: state\ndata: ${JSON.stringify(eventPayload(s))}\n\n`;
    for (const c of this.clients) c.write(data);
  }

  private send(res: http.ServerResponse, status: number, body: string | Buffer, type: string, extra: Record<string, string> = {}): void {
    res.writeHead(status, {
      'Content-Type': type,
      'Content-Length': Buffer.byteLength(body),
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': CSP,
      ...extra,
    });
    res.end(body);
  }

  private json(res: http.ServerResponse, status: number, value: unknown): void {
    this.send(res, status, JSON.stringify(value), 'application/json; charset=utf-8', { 'Cache-Control': 'no-store' });
  }

  private async route(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    try {
      const url = new URL(req.url ?? '/', 'http://local');
      const p = url.pathname;
      if (req.method === 'GET' && p === '/api/state') return this.json(res, 200, { state: this.opts.store.state(), locale: this.opts.locale() });
      if (req.method === 'GET' && p === '/api/image') return this.image(res);
      if (req.method === 'GET' && p === '/api/texts') return this.json(res, 200, this.opts.store.texts(url.searchParams.get('lang') ?? ''));
      if (req.method === 'GET' && p === '/api/events') return this.events(req, res);
      if (req.method === 'POST' && p === '/api/action') return await this.action(req, res);
      if (req.method === 'GET' || req.method === 'HEAD') return this.file(res, p === '/' ? '/second.html' : p);
      this.send(res, 405, 'Method not allowed', 'text/plain; charset=utf-8');
    } catch (error) {
      this.opts.log?.('warn', `Segunda tela: ${error instanceof Error ? error.message : String(error)}`);
      if (!res.headersSent) this.send(res, 500, 'Error', 'text/plain; charset=utf-8');
    }
  }

  private image(res: http.ServerResponse): void {
    const file = this.opts.store.imagePath();
    if (!file) return this.send(res, 404, 'No map', 'text/plain; charset=utf-8');
    const type = TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
    const st = fs.statSync(file);
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': st.size, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
    fs.createReadStream(file).pipe(res);
  }

  /** Só arquivos de build/renderer: second.html e assets\ (nunca fora da pasta, nunca o index.html do app). */
  private file(res: http.ServerResponse, urlPath: string): void {
    let rel: string;
    try {
      rel = decodeURIComponent(urlPath).replace(/^\/+/, '');
    } catch {
      return this.send(res, 400, 'Bad path', 'text/plain; charset=utf-8');
    }
    const allowed = rel === 'second.html' || /^assets\/[A-Za-z0-9_.-]+$/.test(rel) || /^[A-Za-z0-9_-]+\.(png|svg|ico)$/.test(rel);
    const full = path.resolve(this.opts.staticDir, rel);
    if (!allowed || !full.startsWith(path.resolve(this.opts.staticDir) + path.sep) || !fs.existsSync(full) || !fs.statSync(full).isFile())
      return this.send(res, 404, 'Not found', 'text/plain; charset=utf-8');
    const cache = rel.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
    this.send(res, 200, fs.readFileSync(full), TYPES[path.extname(full).toLowerCase()] ?? 'application/octet-stream', { 'Cache-Control': cache });
  }

  private events(req: http.IncomingMessage, res: http.ServerResponse): void {
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Content-Type-Options': 'nosniff' });
    res.write(`retry: 3000\nevent: state\ndata: ${JSON.stringify(eventPayload(this.opts.store.state()))}\n\n`);
    this.clients.add(res);
    this.emitState();
    // Comentário a cada 25 s: mantém a conexão viva em roteadores e no navegador do celular.
    const ping = setInterval(() => res.write(': ping\n\n'), 25000);
    req.on('close', () => {
      clearInterval(ping);
      this.clients.delete(res);
      this.emitState();
    });
  }

  private async action(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    if (!/^application\/json\b/i.test(req.headers['content-type'] ?? '')) return this.json(res, 415, { error: 'JSON only' });
    let size = 0;
    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      size += (chunk as Buffer).length;
      if (size > MAX_BODY) return this.json(res, 413, { error: 'Too large' });
      chunks.push(chunk as Buffer);
    }
    let action: MapAction;
    try {
      action = JSON.parse(Buffer.concat(chunks).toString('utf8')) as MapAction;
    } catch {
      return this.json(res, 400, { error: 'Invalid JSON' });
    }
    // Do celular: marcar como feito e notas. Criar ou apagar marcadores fica no PC.
    if (!action || (action.type !== 'done' && action.type !== 'note')) return this.json(res, 400, { error: 'Unsupported action' });
    try {
      const s = this.opts.store.apply(action);
      this.json(res, 200, { progress: s.progress });
    } catch (error) {
      this.json(res, 400, { error: error instanceof Error ? error.message : String(error) });
    }
  }
}

/** O que vai a cada evento: o progresso e o que identifica o pacote (se mudar, a página recarrega o estado). */
export function eventPayload(s: MapState): { packId: string | null; imageVersion: string | null; progress: MapState['progress'] } {
  return { packId: s.pack?.id ?? null, imageVersion: s.imageVersion, progress: s.progress };
}
