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
      ...(r.daily ? { daily: Object.fromEntries(Object.entries(r.daily ?? {}).filter(([k, v]) => /^\d{4}-\d\d-\d\d$/.test(k) && n(v) !== null)) } : {}),
    };
  } catch {
    return { ...EMPTY };
  }
}

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Divide a sessão entre os dias em que ela aconteceu (quem joga virando a noite) e guarda os 60 dias mais novos. */
export function addDays(daily: Record<string, number>, endedAt: string, sec: number): Record<string, number> {
  const next = { ...daily };
  let end = Date.parse(endedAt);
  let left = Math.min(sec, 7 * 86400);
  while (left > 0) {
    const midnight = new Date(end);
    midnight.setHours(0, 0, 0, 0);
    if (midnight.getTime() === end) midnight.setDate(midnight.getDate() - 1);
    const part = Math.min(left, Math.max(1, Math.round((end - midnight.getTime()) / 1000)));
    const key = dayKey(midnight);
    next[key] = (next[key] ?? 0) + part;
    left -= part;
    end = midnight.getTime();
  }
  return Object.fromEntries(Object.entries(next).sort(([a], [b]) => b.localeCompare(a)).slice(0, 60));
}

/** Quem já jogava antes da 4.0.0 não tem o tempo por dia: ele sai uma vez das sessões anotadas no log do VIceStation. */
export function fillDaysFromLogs(userData: string, logDir: string): void {
  let raw: Partial<PlayStats>;
  try {
    raw = JSON.parse(fs.readFileSync(file(userData), 'utf8')) as Partial<PlayStats>;
  } catch {
    return;
  }
  if (raw.daily) return;
  let daily: Record<string, number> = {};
  try {
    for (const f of fs.readdirSync(logDir).filter(n => n.endsWith('.log'))) {
      for (const m of fs.readFileSync(path.join(logDir, f), 'utf8').matchAll(/^(\S+Z) \[\w+\] Jogo encerrado \(\w+\): .* após (\d+) s$/gm)) daily = addDays(daily, m[1], Number(m[2]));
    }
  } catch {
    /* sem logs: o gráfico começa vazio */
  }
  fs.writeFileSync(file(userData), JSON.stringify({ ...raw, daily }, null, 2), 'utf8');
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
    daily: addDays(cur.daily ?? {}, endedAt, Math.round(durationSec)),
  };
  fs.mkdirSync(userData, { recursive: true });
  const tmp = `${file(userData)}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(next, null, 2), 'utf8');
  fs.renameSync(tmp, file(userData));
  return next;
}
