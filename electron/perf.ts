/**
 * Desempenho medido pelo próprio LARP: a cada ~5 s o play.log traz uma linha como
 *   "larp_gpu::host: 22.5 fps, 44.4 ms/frame (...) the card about 97% busy".
 * Lemos as linhas da última sessão (o LARP recria o play.log a cada abertura), descartamos as
 * primeiras (carregamento) e ficamos com a mediana. Só leitura.
 */
import fs from 'node:fs';
import { larpPaths } from './larp';
import type { PerfSample } from '../shared/types';

const LINE = /(?:larp|clancy|bogdy|suspect|leonida)_gpu::host: ([\d.]+) fps, ([\d.]+) ms\/frame.*?the card about (\d+)% busy/;
const STAMP = /(\d{4}-\d\d-\d\dT[\d:.]+Z)/;
const SKIP = 6;
const KEEP = 120;

const median = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export function parsePerf(text: string): PerfSample | null {
  const rows: { fps: number; busy: number; at: string | null }[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\x1b\[[0-9;]*m/g, '');
    const m = LINE.exec(line);
    if (!m) continue;
    const fps = Number(m[1]);
    const busy = Number(m[3]);
    if (!Number.isFinite(fps) || !Number.isFinite(busy)) continue;
    rows.push({ fps, busy, at: STAMP.exec(line)?.[1] ?? null });
  }
  const use = rows.slice(SKIP).slice(-KEEP);
  if (use.length < 3) return null;
  return {
    fps: Math.round(median(use.map(r => r.fps)) * 10) / 10,
    busy: Math.round(median(use.map(r => r.busy))),
    samples: use.length,
    at: use[use.length - 1].at,
  };
}

export function readPerf(larpDir: string): PerfSample | null {
  try {
    return parsePerf(fs.readFileSync(larpPaths(larpDir).playLog, 'utf8'));
  } catch {
    return null;
  }
}
