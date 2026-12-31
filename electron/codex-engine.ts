/**
 * O motor do VIce Codex: o leitor de saves, as metas, as marcações, o celular e os consoles do próprio Codex, sem janela
 * (codex/engine). Um JSON por linha na entrada e na saída. Só lê os saves; o que o jogador marca fica na pasta do Codex.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { log } from './logger';

export interface EngineDirs {
  /** Pasta do pacote: web\ e engine\. */
  app: string;
  /** Marcações, ajustes e chaves do Codex. */
  home: string;
  /** Dados do VIceStation: o port em uso e as conquistas. */
  station: string;
  images: string;
}
type Pending = { resolve(v: unknown): void; reject(e: Error): void };

export class CodexEngine {
  private child: ChildProcess | null = null;
  private waiting = new Map<number, Pending>();
  private next = 0;
  private falls: number[] = [];

  constructor(
    private readonly dirs: () => EngineDirs,
    private readonly onEvent: (event: string, payload: unknown) => void,
  ) {}

  private start(): ChildProcess {
    if (this.child) return this.child;
    // Caiu três vezes em meio minuto: para de insistir até passar esse tempo.
    this.falls = this.falls.filter(t => Date.now() - t < 30_000);
    if (this.falls.length >= 3) throw new Error('vicecodex-engine');
    const d = this.dirs();
    const dir = path.join(d.app, 'engine');
    fs.mkdirSync(d.home, { recursive: true });
    const child = spawn(path.join(dir, 'vicecodex-engine.exe'), [path.join(d.app, 'web'), dir, d.home, d.station, d.images], { cwd: d.home, windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
    this.child = child;
    let buf = '';
    child.stdout!.setEncoding('utf8');
    child.stdout!.on('data', (chunk: string) => {
      buf += chunk;
      const lines = buf.split('\n');
      buf = lines.pop()!;
      for (const line of lines) this.read(line);
    });
    child.stdin!.on('error', () => undefined);
    const gone = (why: string) => {
      if (this.child !== child) return;
      this.child = null;
      this.falls.push(Date.now());
      log('warn', 'Motor do VIce Codex encerrado:', why);
      for (const p of this.waiting.values()) p.reject(new Error(why));
      this.waiting.clear();
    };
    child.on('error', e => gone(e.message));
    child.on('exit', code => gone(`código ${code}`));
    return child;
  }

  private read(line: string): void {
    try {
      const m = JSON.parse(line) as { id?: number; ok?: unknown; error?: string; event?: string; payload?: unknown };
      if (m.event) return this.onEvent(m.event, m.payload);
      const p = this.waiting.get(m.id!);
      this.waiting.delete(m.id!);
      if (m.error !== undefined) p?.reject(new Error(m.error));
      else p?.resolve(m.ok);
    } catch {
      /* linha que não é nossa */
    }
  }

  ask<T = unknown>(cmd: string, args: unknown = {}): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const child = this.start();
      const id = ++this.next;
      this.waiting.set(id, { resolve: resolve as (v: unknown) => void, reject });
      child.stdin!.write(`${JSON.stringify({ id, cmd, args })}\n`);
    });
  }

  /** Fecha a entrada, e o motor sai sozinho; se não sair em 3 s, é encerrado. */
  async stop(): Promise<void> {
    const child = this.child;
    if (!child) return;
    this.child = null;
    for (const p of this.waiting.values()) p.reject(new Error('fechado'));
    this.waiting.clear();
    const gone = new Promise<void>(r => child.once('exit', () => r()));
    child.stdin!.end();
    const timer = setTimeout(() => child.kill(), 3000);
    await gone;
    clearTimeout(timer);
  }
}
