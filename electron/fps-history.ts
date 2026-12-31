/**
 * O FPS que o próprio jogo mediu neste PC, por port e motor: a mediana das últimas cinco sessões, guardada ao fechar o jogo em
 * %APPDATA%\vice-station\fps-history.json. Menus e carregamento ficam de fora (poucos desenhos por quadro).
 */
import fs from 'node:fs';
import path from 'node:path';
import type { RenderMode } from '../shared/render-mode';
import type { LarpPort } from '../shared/types';
import { larpPaths } from './larp';
import { log } from './logger';

const LINE = /(?:^|[\s:])([\d.]+) fps, [\d.]+ ms\/frame(?:.*?([\d,]+) draws\/frame)?/;
/** Suspect Nativo: uma linha por minuto. */
const HEARTBEAT = /heartbeat: last \d+ s: ([\d.]+) fps average/;
const STAMP = /(\d{4}-\d\d-\d\dT[\d:.]+Z)/;
/** Com menos desenhos por quadro é menu, mapa ou tela de carregamento. */
const MIN_DRAWS = 1500;

export interface Measured {
  fps: number;
  at: string | null;
}

export function measuredFps(text: string): Measured | null {
  const lines: number[] = [];
  const beats: number[] = [];
  let at: string | null = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\x1b\[[0-9;]*m/g, '');
    const m = LINE.exec(line);
    const beat = m ? null : HEARTBEAT.exec(line);
    if (!m && !beat) continue;
    if (m && m[2] && Number(m[2].replace(/,/g, '')) < MIN_DRAWS) continue;
    const fps = Number((m ?? beat)![1]);
    if (!Number.isFinite(fps) || fps <= 0) continue;
    (m ? lines : beats).push(fps);
    at = STAMP.exec(line)?.[1] ?? at;
  }
  // As linhas saem a cada ~5 s, os batimentos a cada minuto: pelo menos 1 e 3 minutos de jogo.
  const use = lines.length >= 12 ? lines : beats.length >= 3 ? beats : null;
  if (!use) return null;
  const s = [...use].sort((a, b) => a - b);
  return { fps: Math.round(s[Math.floor(s.length / 2)]), at };
}

const file = (userData: string) => path.join(userData, 'fps-history.json');
const key = (port: LarpPort, mode: RenderMode | null) => (mode ? `${port}:${mode}` : port);

/** Uma sessão ruim (preparo de shaders, jogo em segundo plano) não decide sozinha. */
const KEEP = 5;

function read(userData: string): Record<string, Measured[]> {
  try {
    const v = JSON.parse(fs.readFileSync(file(userData), 'utf8')) as Record<string, Measured[]>;
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

export function measuredFor(userData: string, port: LarpPort, mode: RenderMode | null): Measured | null {
  const all = read(userData)[key(port, mode)];
  const sessions = (Array.isArray(all) ? all : []).filter(m => m && Number.isFinite(m.fps) && m.fps > 0);
  if (!sessions.length) return null;
  const fps = sessions.map(m => m.fps).sort((a, b) => a - b);
  const mid = fps.length >> 1;
  return { fps: Math.round(fps.length % 2 ? fps[mid] : (fps[mid - 1] + fps[mid]) / 2), at: sessions[sessions.length - 1].at ?? null };
}

/** Ao fechar o jogo (e ao abrir o app, para a sessão que ficou sem registrar): guarda a medição do play.log. */
export function recordFps(userData: string, larpDir: string, mode: RenderMode | null): void {
  try {
    const p = larpPaths(larpDir);
    // O fim do arquivo basta: são horas de jogo em 8 MB.
    const fd = fs.openSync(p.playLog, 'r');
    let text: string;
    try {
      const size = fs.fstatSync(fd).size;
      const buf = Buffer.alloc(Math.min(size, 8 * 1024 * 1024));
      fs.readSync(fd, buf, 0, buf.length, size - buf.length);
      text = buf.toString('utf8');
    } finally {
      fs.closeSync(fd);
    }
    const m = measuredFps(text);
    if (!m) return;
    const all = read(userData);
    const k = key(p.port, mode);
    const before = Array.isArray(all[k]) ? all[k] : [];
    // O mesmo log lido de novo (ao fechar o jogo e ao abrir o app).
    if (before.some(b => b?.at === m.at && b?.fps === m.fps)) return;
    all[k] = [...before, m].slice(-KEEP);
    fs.writeFileSync(`${file(userData)}.tmp`, JSON.stringify(all, null, 1), 'utf8');
    fs.renameSync(`${file(userData)}.tmp`, file(userData));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') log('warn', 'FPS da sessão não registrado:', error);
  }
}
