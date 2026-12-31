/**
 * O motor nativo do Vodka Continued prepara em três etapas, e o "prepare" dele só faz a primeira:
 *   1. traduz os programas gráficos do jogo (vodka-native.exe prepare);
 *   2. abre o jogo uma vez para saber o que ele cria: o jogador começa a história e o jogo fecha sozinho;
 *   3. compila tudo para a placa e o driver, antes de abrir o jogo.
 * As etapas 2 e 3 acontecem dentro do "play", numa janela dele (classe hustler-waiting). O VIceStation acompanha pelo log e
 * mostra a tela dele no lugar: a janela fica escondida, e os botões viram as mensagens que ela mesma entende.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { log } from './logger';

export type VodkaStage = { at: 'first' | 'opened' | 'listed' | 'done' | 'left' | 'game' } | { at: 'missing'; n: number } | { at: 'compiling'; done: number };

/** O que uma linha do log do motor diz sobre o preparo. */
export function vodkaStage(line: string): VodkaStage | null {
  if (line.includes('nobody knows yet what the engine creates')) return { at: 'first' };
  if (line.includes('the engine has said what it creates')) return { at: 'listed' };
  if (/start: this version: /.test(line)) return { at: 'opened' };
  if (line.includes('everything is in place; the game begins')) return { at: 'game' };
  if (line.includes('everything is compiled before play')) return { at: 'done' };
  if (/are compiled before play, .*the next start|pipelines are not compiled before play|nobody waited for the rest/.test(line)) return { at: 'left' };
  const missing = /: (\d+) of the engine's pipelines are not finished/.exec(line);
  if (missing) return { at: 'missing', n: Number(missing[1]) };
  const work = /compiling before play: .*?\((\d+) ms on \d+ threads, (\d+) to go/.exec(line);
  if (work) {
    const [spent, left] = [Number(work[1]), Number(work[2])];
    return { at: 'compiling', done: spent + left ? spent / (spent + left) : 0 };
  }
  return null;
}

/** Com menos que isto, o motor termina em segundos e nem abre a janela dele. */
const MANY = 5000;

export interface VodkaView {
  step: number;
  steps: number;
  done: number | null;
  /** Falta o jogador mandar abrir o jogo para a etapa 2. */
  ask?: boolean;
}

/** Junta as linhas de uma abertura. `packed`: a etapa 1 acabou de ser feita, e conta. */
export function followVodka(packed: boolean, o: { show(v: VodkaView | null): void; compiled(): void; game(): void }): (line: string) => void {
  const base = packed ? 1 : 0;
  let collecting: 'no' | 'asked' | 'open' | 'listed' = 'no';
  const compile = (done: number | null) => {
    const n = base + (collecting === 'listed' ? 2 : 1);
    o.show({ step: n, steps: n, done });
  };
  return line => {
    const s = vodkaStage(line);
    if (!s) return;
    if (s.at === 'first') {
      collecting = 'asked';
      return o.show({ step: base + 1, steps: base + 2, done: null, ask: true });
    }
    if (collecting === 'asked' || collecting === 'open') {
      // O jogo aberto só para listar escreve no mesmo log: até ele terminar, só isto interessa.
      if (s.at === 'opened' && collecting === 'asked') {
        collecting = 'open';
        o.show(null);
      } else if (s.at === 'listed') {
        collecting = 'listed';
        compile(null);
      }
      return;
    }
    if (s.at === 'missing' && s.n >= MANY) compile(null);
    else if (s.at === 'compiling') compile(s.done);
    else if (s.at === 'done') {
      o.compiled();
      o.show(null);
    } else if (s.at === 'left') o.show(null);
    else if (s.at === 'game') {
      o.show(null);
      o.game();
    }
  };
}

/** O motor já listou e compilou tudo alguma vez, e com este driver? Quem confere de verdade é ele, ao abrir. */
export function vodkaCompiled(dir: string, driver: string | null | undefined): boolean {
  const pc = path.join(dir, 'cache', 'native', 'cache', 'pipelines', 'pc');
  try {
    if (!fs.existsSync(path.join(pc, 'collected.txt')) || !fs.readdirSync(pc).some(f => /^ready-.*\.bin$/i.test(f))) return false;
  } catch {
    return false;
  }
  try {
    const kept = fs.readFileSync(driverFile(dir), 'utf8').trim();
    return !kept || !driver || kept === driver;
  } catch {
    return true;
  }
}
/** Quantas etapas ainda vêm depois da primeira. */
export const vodkaLater = (dir: string): number => (fs.existsSync(path.join(dir, 'cache', 'native', 'cache', 'pipelines', 'pc', 'collected.txt')) ? 1 : 2);
const driverFile = (dir: string) => path.join(dir, 'cache', 'vicestation-driver.txt');
export function noteVodkaCompiled(dir: string, driver: string | null | undefined): void {
  try {
    fs.writeFileSync(driverFile(dir), driver ?? '', 'utf8');
  } catch (error) {
    log('warn', 'Driver do preparo não anotado:', error);
  }
}

/** hide/show: a janela de espera do motor. end: fechá-la, que é desistir. go: "Open the game" ou "Play now", como o Enter nela. */
export type WindowOrder = 'hide' | 'show' | 'go' | 'end';
const CONTROL = `
Add-Type -TypeDefinition @'
using System; using System.Text; using System.Threading; using System.Diagnostics; using System.Runtime.InteropServices;
public static class W {
  delegate bool Each(IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(Each e, IntPtr l);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetClassNameW(IntPtr w, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr w, out uint p);
  [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr w, int c);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr w);
  [DllImport("user32.dll")] static extern bool PostMessageW(IntPtr w, uint m, IntPtr a, IntPtr b);
  static volatile string mode = ""; static volatile bool go, close, end;
  static readonly string kind = Environment.GetEnvironmentVariable("VICESTATION_WAIT_CLASS");
  static bool Mine(IntPtr w, string exe) {
    var s = new StringBuilder(64); GetClassNameW(w, s, 64);
    if (s.ToString() != kind) return false;
    uint p; GetWindowThreadProcessId(w, out p);
    try { return string.Equals(Process.GetProcessById((int)p).MainModule.FileName, exe, StringComparison.OrdinalIgnoreCase); } catch { return false; }
  }
  public static void Run(string exe) {
    var t = new Thread(() => { string l; while ((l = Console.In.ReadLine()) != null) { l = l.Trim(); if (l == "go") go = true; else if (l == "end") close = true; else mode = l; } end = true; });
    t.IsBackground = true; t.Start();
    while (!end) {
      EnumWindows((w, x) => {
        if (!Mine(w, exe)) return true;
        if (go) { go = false; PostMessageW(w, 0x100, (IntPtr)13, (IntPtr)1); }
        if (close) { close = false; PostMessageW(w, 0x10, IntPtr.Zero, IntPtr.Zero); }
        bool seen = IsWindowVisible(w);
        if (mode == "hide" && seen) ShowWindowAsync(w, 0); else if (mode == "show" && !seen) ShowWindowAsync(w, 5);
        return true;
      }, IntPtr.Zero);
      Thread.Sleep(60);
    }
  }
}
'@
[W]::Run($env:VICESTATION_WAIT_EXE)`;

/** Comanda a janela de espera do motor aberto por `exe`. Sem o ajudante, a janela dele aparece e tudo segue por ela. */
export class WaitingWindow {
  private child: ChildProcess | null = null;
  constructor(private readonly exe: string, private readonly windowClass = 'hustler-waiting') {}
  order(what: WindowOrder): void {
    if (!this.child && what === 'show') return;
    if (!this.child) {
      const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(CONTROL, 'utf16le').toString('base64')], {
        windowsHide: true,
        stdio: ['pipe', 'ignore', 'pipe'],
        env: { ...process.env, VICESTATION_WAIT_EXE: this.exe, VICESTATION_WAIT_CLASS: this.windowClass },
      });
      child.on('error', error => log('warn', 'Janela de espera do motor:', error));
      child.stdin?.on('error', () => undefined);
      child.stderr?.on('data', (d: Buffer) => log('warn', `Janela de espera do motor: ${d.toString('utf8').slice(0, 300)}`));
      this.child = child;
    }
    this.child.stdin?.write(`${what}\n`);
  }
  close(): void {
    this.child?.stdin?.end();
    this.child = null;
  }
}
