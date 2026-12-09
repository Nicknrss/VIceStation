/**
 * Conquistas locais do VIceStation. Tudo fica num arquivo na pasta de dados do app; nada vai para a
 * internet nem para o Xbox Network. Cada desbloqueio guarda a origem: 'manual' (marcado pelo jogador)
 * ou 'auto' (reservado para um detector futuro, caso o LARP passe a expor as conquistas do jogo).
 */
import fs from 'node:fs';
import path from 'node:path';
import { ACHIEVEMENTS, ACHIEVEMENTS_BY_ID } from '../shared/achievements';
import type { AchievementsState, AchievementUnlock, UnlockSource } from '../shared/types';

const FILE = 'achievements.json';
const MYTHIC = ACHIEVEMENTS.find(a => a.mythic)!;

export function achievementsFile(dir: string): string {
  return path.join(dir, FILE);
}

/** Lê o estado; arquivo ausente vale como "nada desbloqueado". Arquivo corrompido é preservado e ignorado. */
export function readAchievements(dir: string): AchievementsState {
  const file = achievementsFile(dir);
  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { unlocked: {}, corrupt: false };
    // Guarda o arquivo ruim em vez de sobrescrever em silêncio.
    try {
      fs.copyFileSync(file, `${file}.corrupt-${Date.now()}`);
    } catch {
      /* sem cópia possível: segue com estado vazio */
    }
    return { unlocked: {}, corrupt: true };
  }
  const unlocked: Record<string, AchievementUnlock> = {};
  const src = raw && typeof raw === 'object' ? (raw as { unlocked?: unknown }).unlocked : null;
  if (src && typeof src === 'object') {
    for (const [id, v] of Object.entries(src as Record<string, unknown>)) {
      if (!ACHIEVEMENTS_BY_ID.has(id) || !v || typeof v !== 'object') continue;
      const { at, source } = v as Record<string, unknown>;
      if (typeof at !== 'string' || Number.isNaN(Date.parse(at))) continue;
      unlocked[id] = { at, source: source === 'auto' ? 'auto' : 'manual' };
    }
  }
  return { unlocked, corrupt: false };
}

function write(dir: string, unlocked: Record<string, AchievementUnlock>): void {
  fs.mkdirSync(dir, { recursive: true });
  const file = achievementsFile(dir);
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify({ version: 1, unlocked }, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}

export interface UnlockResult {
  state: AchievementsState;
  /** Ids desbloqueados agora, na ordem em que devem aparecer (a Mítica por último). */
  newly: string[];
}

export function unlockAchievement(dir: string, id: string, source: UnlockSource, now = new Date()): UnlockResult {
  if (!ACHIEVEMENTS_BY_ID.has(id)) throw new Error(`Conquista desconhecida: ${id}`);
  if (id === MYTHIC.id) throw new Error('A conquista Mítica desbloqueia sozinha quando todas as outras estiverem desbloqueadas.');
  const { unlocked } = readAchievements(dir);
  const newly: string[] = [];
  if (!unlocked[id]) {
    unlocked[id] = { at: now.toISOString(), source };
    newly.push(id);
  }
  const allOthers = ACHIEVEMENTS.every(a => a.mythic || unlocked[a.id]);
  if (allOthers && !unlocked[MYTHIC.id]) {
    unlocked[MYTHIC.id] = { at: now.toISOString(), source };
    newly.push(MYTHIC.id);
  }
  if (newly.length) write(dir, unlocked);
  return { state: { unlocked, corrupt: false }, newly };
}

/** Desfaz um desbloqueio. Se a Mítica estava desbloqueada, ela volta a ficar bloqueada também. */
export function lockAchievement(dir: string, id: string): AchievementsState {
  if (!ACHIEVEMENTS_BY_ID.has(id)) throw new Error(`Conquista desconhecida: ${id}`);
  const { unlocked } = readAchievements(dir);
  delete unlocked[id];
  if (id !== MYTHIC.id) delete unlocked[MYTHIC.id];
  write(dir, unlocked);
  return { unlocked, corrupt: false };
}
