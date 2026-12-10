/**
 * Ajuste automático depois de cada sessão (opcional, desligado por padrão).
 *
 * Quando o jogo fecha normalmente, o VIceStation lê o FPS medido pelo LARP nesta sessão, recalcula a
 * configuração recomendada e grava o que mudou. Antes, guarda uma cópia do settings.ini, do options.ini
 * e do perfil, para o usuário desfazer com um clique.
 *
 * Não mexe quando: o jogo fechou com erro (o Solucionador cuida disso), a sessão foi curta demais para
 * medir, não há medição desta sessão, ou nada mudou (a meta já foi atingida). Para não ficar
 * alternando, depois de descer um nível ele não sobe de novo sozinho.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { AutoTuneEntry, AutoTuneState, Profile, Recommendation, RecommendationsInfo } from '../shared/types';

export const MIN_SESSION_SEC = Number(process.env.VICE_STATION_AUTOTUNE_MIN_SEC ?? 120);
const KEEP_BACKUPS = 5;

const stateFile = (userData: string) => path.join(userData, 'auto-tune.json');
const backupsDir = (userData: string) => path.join(userData, 'auto-tune-backups');

export function readAutoTune(userData: string): AutoTuneState {
  try {
    const j = JSON.parse(fs.readFileSync(stateFile(userData), 'utf8')) as AutoTuneState;
    return { last: j.last ?? null, lastShift: j.lastShift ?? null };
  } catch {
    return { last: null, lastShift: null };
  }
}

export function writeAutoTune(userData: string, state: AutoTuneState): void {
  const file = stateFile(userData);
  fs.writeFileSync(file + '.tmp', JSON.stringify(state, null, 1), 'utf8');
  fs.renameSync(file + '.tmp', file);
}

export interface SessionEnd {
  at: string;
  durationSec: number;
  code: number | null;
  stoppedByUser?: boolean;
}

export type SkipReason = 'crash' | 'short' | 'no-perf' | 'old-perf' | 'hold' | 'nothing';

/** O que aplicar depois desta sessão, ou por que não aplicar nada. */
export function decideAutoTune(info: RecommendationsInfo, session: SessionEnd, state: AutoTuneState, minSec = MIN_SESSION_SEC): { items: Recommendation[] } | { skip: SkipReason } {
  if (session.code !== 0 && !session.stoppedByUser) return { skip: 'crash' };
  if (session.durationSec < minSec) return { skip: 'short' };
  const perf = info.input.perf;
  if (!perf) return { skip: 'no-perf' };
  const started = Date.parse(session.at) - session.durationSec * 1000 - 5000;
  if (perf.at && Date.parse(perf.at) < started) return { skip: 'old-perf' };
  if (info.tierShift === 'up' && state.lastShift === 'down') return { skip: 'hold' };
  const items = info.items.filter(i => !i.done);
  return items.length ? { items } : { skip: 'nothing' };
}

/** Cópia do settings.ini, do options.ini e do perfil antes de mudar. Fica com as 5 mais recentes. */
export function backupConfig(userData: string, files: { settings: string; options: string }, profile: Profile | null): string {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dir = path.join(backupsDir(userData), stamp);
  fs.mkdirSync(dir, { recursive: true });
  const meta: Record<string, unknown> = { profile, settings: files.settings, options: files.options, had: {} };
  for (const [name, file] of Object.entries(files)) {
    const exists = fs.existsSync(file);
    (meta.had as Record<string, boolean>)[name] = exists;
    if (exists) fs.copyFileSync(file, path.join(dir, `${name}.ini`));
  }
  fs.writeFileSync(path.join(dir, 'backup.json'), JSON.stringify(meta, null, 1), 'utf8');
  const all = fs.readdirSync(backupsDir(userData)).sort();
  for (const old of all.slice(0, Math.max(0, all.length - KEEP_BACKUPS))) fs.rmSync(path.join(backupsDir(userData), old), { recursive: true, force: true });
  return stamp;
}

/** Volta os arquivos para a cópia. Devolve o perfil que estava em uso. */
export function restoreConfig(userData: string, stamp: string): Profile | null {
  if (!/^[\w-]+$/.test(stamp)) throw new Error('backup inválido');
  const dir = path.join(backupsDir(userData), stamp);
  const meta = JSON.parse(fs.readFileSync(path.join(dir, 'backup.json'), 'utf8')) as { profile: Profile | null; settings: string; options: string; had: Record<string, boolean> };
  for (const name of ['settings', 'options'] as const) {
    const target = meta[name];
    if (meta.had[name]) fs.copyFileSync(path.join(dir, `${name}.ini`), target);
    else if (name === 'settings' && fs.existsSync(target)) fs.rmSync(target); // não existia: o VIceStation criou
  }
  return meta.profile;
}

export function entryFor(info: RecommendationsInfo, items: Recommendation[], backup: string): AutoTuneEntry {
  return {
    at: new Date().toISOString(),
    fps: info.input.perf?.fps ?? null,
    busy: info.input.perf?.busy ?? null,
    tier: info.tier,
    shift: info.tierShift,
    changes: items.map(i => ({ target: i.target, key: i.key, from: i.current, to: i.value })),
    backup,
    undone: false,
  };
}
