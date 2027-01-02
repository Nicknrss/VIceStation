/**
 * O preparo dos shaders do CNF antes de jogar (4.1.1). Ele compila tudo na tela de carregamento da história, e guarda: medido
 * numa RX 9070 XT, a primeira carga espera 52 s por shaders, e a seguinte, nada. Não há comando para fazer isso sem abrir o
 * jogo, então o VIceStation o abre atrás das outras janelas, mudo, entra na história e o fecha assim que os shaders acabam.
 * Quem segura a janela e aperta o botão é o native/viceprep, um xinput1_4.dll que só fica em bin\ durante o preparo.
 *
 * Só com um save de história: sem ele, o botão começaria a configuração do primeiro jogo no lugar do jogador.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { GamePreparing } from '../shared/types';
import { larpPaths } from './larp';
import { log } from './logger';

export type CnfStage = { at: 'start' } | { at: 'hold'; total: number } | { at: 'made'; n: number } | { at: 'done' };

/** O que uma linha do log do CNF diz sobre o preparo. */
export function cnfStage(line: string): CnfStage | null {
  if (line.includes('front end: start screen')) return { at: 'start' };
  const hold = /the loading screen stays for (\d+) pipelines/.exec(line);
  if (hold) return { at: 'hold', total: Number(hold[1]) };
  if (/the loading screen stayed [\d.]+ s for pipelines/.test(line)) return { at: 'done' };
  const made = /\bpipelines: \d+ of \d+ programs \((\d+) made, (\d+) loaded/.exec(line);
  return made ? { at: 'made', n: Number(made[1]) + Number(made[2]) } : null;
}

/** Alguma abertura desta pasta já terminou de compilar? Quem já jogava não precisa preparar de novo. */
export function cnfAlreadyPlayed(dir: string): boolean {
  const { logsDir } = larpPaths(dir);
  try {
    return fs.readdirSync(logsDir).filter(f => /^cnf-.*\.log$/i.test(f)).some(f => /the loading screen stayed [\d.]+ s for pipelines/.test(fs.readFileSync(path.join(logsDir, f), 'utf8')));
  } catch {
    return false;
  }
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
/** Tempos, encurtados nos testes. */
const scale = () => Number(process.env.VICE_STATION_TEST_CNF_SPEED) || 1;

export interface CnfPrep {
  /** Pede para parar; o jogo fecha do jeito dele, para gravar o que já compilou. */
  stop(): void;
  done: Promise<{ ok: boolean; why: string }>;
}

export function runCnfPrep(dir: string, o: { command: { exe: string; args: string[]; env: NodeJS.ProcessEnv }; helper: string; onProgress(p: GamePreparing): void }): CnfPrep {
  const proxy = path.join(dir, 'bin', 'xinput1_4.dll');
  const flag = path.join(os.tmpdir(), `vicestation-cnf-${process.pid}-${Date.now()}`);
  let child: ChildProcess | null = null;
  let stopped = false;
  let ready = false;
  let closing = false;

  const close = async () => {
    if (closing || !child?.pid || child.exitCode !== null) return;
    closing = true;
    // Fechado à força, o CNF acha que a última opção de vídeo o derrubou e a desliga. Só em último caso.
    for (let i = 0; i < 8 && child.exitCode === null && child.signalCode === null; i++) {
      fs.writeFileSync(`${flag}.quit`, '');
      await sleep(5000 / scale());
    }
    if (child.exitCode === null && child.signalCode === null) {
      log('warn', 'CNF: o preparo não fechou sozinho; encerrado à força.');
      child.kill();
    }
  };

  const run = async (): Promise<{ ok: boolean; why: string }> => {
    fs.copyFileSync(o.helper, proxy);
    fs.mkdirSync(larpPaths(dir).logsDir, { recursive: true });
    const out = fs.createWriteStream(path.join(larpPaths(dir).logsDir, 'prepare.log'), { flags: 'w' });
    o.onProgress({ step: 1, steps: 2, done: null });
    const last: string[] = [];
    let base: number | null = null;
    let made = 0;
    let total = 0;
    let pressed = 0;
    let moved = Date.now();
    const press = () => {
      pressed++;
      moved = Date.now();
      fs.writeFileSync(flag, '');
    };
    const line = (text: string) => {
      if (/ (ERROR|FATAL) /.test(text)) last.push(text.trim());
      const s = cnfStage(text);
      if (!s) return;
      if (s.at === 'start') setTimeout(() => !closing && !total && !pressed && press(), 2500 / scale());
      else if (s.at === 'hold') {
        total = s.total;
        base = made;
        moved = Date.now();
        o.onProgress({ step: 2, steps: 2, done: 0 });
      } else if (s.at === 'made') {
        if (s.n > made + 20) moved = Date.now();
        made = s.n;
        if (total) o.onProgress({ step: 2, steps: 2, done: Math.min(0.99, Math.max(0, (made - (base ?? made)) / total)) });
      } else if (s.at === 'done') {
        ready = true;
        o.onProgress({ step: 2, steps: 2, done: 1 });
        void close();
      }
    };
    const code = await new Promise<number | null>(resolve => {
      // Como ao jogar: com a janela escondida o CNF fecha.
      child = spawn(o.command.exe, o.command.args, { cwd: dir, env: { ...o.command.env, VICESTATION_CNF_PREP: flag }, windowsHide: false, stdio: ['ignore', 'pipe', 'pipe'] });
      if (stopped) void close();
      const timer = setInterval(() => {
        const idle = (Date.now() - moved) * scale();
        // O botão às vezes chega antes da tela estar pronta: mais duas tentativas, só enquanto nada começou a carregar.
        if (pressed && pressed < 3 && !total && idle > 25_000) press();
        // Parado demais: a primeira abertura converte o áudio do jogo, e isso leva minutos sem uma linha no log.
        else if (idle > (pressed ? 240_000 : 900_000)) void close();
      }, 1000 / scale());
      const reader = () => {
        let rest = '';
        return (chunk: Buffer) => {
          out.write(chunk);
          const lines = (rest + chunk.toString('utf8')).split(/\r?\n/);
          rest = lines.pop() ?? '';
          lines.forEach(line);
        };
      };
      child.stdout?.on('data', reader());
      child.stderr?.on('data', reader());
      child.once('error', error => {
        last.push(error.message);
        clearInterval(timer);
        resolve(-1);
      });
      child.once('close', c => {
        clearInterval(timer);
        resolve(c);
      });
    });
    out.end();
    return { ok: ready, why: last.at(-1) ?? `${code}` };
  };

  const done = run().finally(() => {
    for (const f of [proxy, flag, `${flag}.quit`]) fs.rmSync(f, { force: true });
  });
  return {
    stop() {
      stopped = true;
      void close();
    },
    done,
  };
}
