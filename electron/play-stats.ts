/**
 * Tempo de jogo das sessões abertas pelo VIceStation (play-stats.json na pasta de dados do app).
 * Só conta o que o VIceStation viu: sessões iniciadas fora dele não entram. Nada sai do PC.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { PlayStats } from '../shared/types';

const EMPTY: PlayStats = { totalSec: 0, sessions: 0, lastPlayedAt: null, lastDurationSec: null };

function file(userData: string): string {
  return path.join(userData, 'play-stats.json');
}

export function readPlayStats(userData: string): PlayStats {
  try {
    const r = JSON.parse(fs.readFileSync(file(userData), 'utf8')) as Partial<PlayStats>;
    const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
    return {
      totalSec: n(r.totalSec) ?? 0,
      sessions: n(r.sessions) ?? 0,
      lastPlayedAt: typeof r.lastPlayedAt === 'string' && !Number.isNaN(Date.parse(r.lastPlayedAt)) ? r.lastPlayedAt : null,
      lastDurationSec: n(r.lastDurationSec),
    };
  } catch {
    return { ...EMPTY };
  }
}

/** Soma uma sessão encerrada. A mesma sessão (mesmo horário de fim) não é contada duas vezes. */
export function recordSession(userData: string, endedAt: string, durationSec: number): PlayStats {
  const cur = readPlayStats(userData);
  if (cur.lastPlayedAt === endedAt || !(durationSec >= 0) || Number.isNaN(Date.parse(endedAt))) return cur;
  const next: PlayStats = {
    totalSec: cur.totalSec + Math.round(durationSec),
    sessions: cur.sessions + 1,
    lastPlayedAt: endedAt,
    lastDurationSec: Math.round(durationSec),
  };
  fs.mkdirSync(userData, { recursive: true });
  const tmp = `${file(userData)}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(next, null, 2), 'utf8');
  fs.renameSync(tmp, file(userData));
  return next;
}
