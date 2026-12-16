/**
 * Conquistas locais do VIceStation. Tudo fica num arquivo na pasta de dados do app; nada vai para a
 * internet nem para o Xbox Network. Cada desbloqueio guarda a origem: 'manual' (marcado pelo jogador)
 * ou 'auto' (lido do save, do achievements.txt ou do play.log).
 *
 * O jogo identifica as conquistas por um número de 1 a 54 (shared/achievement-ids.ts). Só um número fora
 * dessa tabela (conteúdo novo do jogo) fica pendente até o jogador dizer qual conquista é.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ACHIEVEMENTS, ACHIEVEMENTS_BY_ID } from '../shared/achievements';
import { achievementByNumber } from '../shared/achievement-ids';
import type { AchievementPending, AchievementsState, AchievementUnlock, UnlockSource } from '../shared/types';

import { T } from './i18n';
const FILE = 'achievements.json';
const MYTHIC = ACHIEVEMENTS.find(a => a.mythic)!;
/** Quantos eventos do play.log lembrar para não processar duas vezes. */
const SEEN_LIMIT = 1000;

interface Doc {
  unlocked: Record<string, AchievementUnlock>;
  /** id do Xbox → id da conquista na lista. */
  xboxIds: Record<string, string>;
  pending: Record<string, { at: string }>;
  /** Eventos já processados ("<data>|<id do Xbox>"). */
  seen: string[];
  corrupt: boolean;
}

export function achievementsFile(dir: string): string {
  return path.join(dir, FILE);
}

const validDate = (v: unknown): v is string => typeof v === 'string' && !Number.isNaN(Date.parse(v));
const XBOX_ID = /^[\w.-]{1,40}$/;

function load(dir: string): Doc {
  const file = achievementsFile(dir);
  const doc: Doc = { unlocked: {}, xboxIds: {}, pending: {}, seen: [], corrupt: false };
  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return doc;
    // Guarda o arquivo ruim em vez de sobrescrever em silêncio.
    try {
      fs.copyFileSync(file, `${file}.corrupt-${Date.now()}`);
    } catch {
      /* sem cópia possível: segue com estado vazio */
    }
    return { ...doc, corrupt: true };
  }
  const r = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  if (r.unlocked && typeof r.unlocked === 'object') {
    for (const [id, v] of Object.entries(r.unlocked as Record<string, unknown>)) {
      if (!ACHIEVEMENTS_BY_ID.has(id) || !v || typeof v !== 'object') continue;
      const { at, source } = v as Record<string, unknown>;
      if (!validDate(at)) continue;
      doc.unlocked[id] = { at, source: source === 'auto' || source === 'inferred' ? source : 'manual' };
    }
  }
  if (r.xboxIds && typeof r.xboxIds === 'object') {
    for (const [x, id] of Object.entries(r.xboxIds as Record<string, unknown>)) {
      if (XBOX_ID.test(x) && !achievementByNumber(x) && typeof id === 'string' && ACHIEVEMENTS_BY_ID.has(id)) doc.xboxIds[x] = id;
    }
  }
  if (r.pending && typeof r.pending === 'object') {
    for (const [x, v] of Object.entries(r.pending as Record<string, unknown>)) {
      const at = v && typeof v === 'object' ? (v as Record<string, unknown>).at : null;
      if (XBOX_ID.test(x) && !doc.xboxIds[x] && validDate(at)) doc.pending[x] = { at };
    }
  }
  if (Array.isArray(r.seen)) doc.seen = r.seen.filter((s): s is string => typeof s === 'string').slice(-SEEN_LIMIT);
  return doc;
}

function save(dir: string, doc: Doc): void {
  fs.mkdirSync(dir, { recursive: true });
  const file = achievementsFile(dir);
  const tmp = `${file}.tmp`;
  const { unlocked, xboxIds, pending } = doc;
  fs.writeFileSync(tmp, JSON.stringify({ version: 1, unlocked, xboxIds, pending, seen: doc.seen.slice(-SEEN_LIMIT) }, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}

function stateOf(doc: Doc): AchievementsState {
  const pending: AchievementPending[] = Object.entries(doc.pending)
    .map(([xboxId, v]) => ({ xboxId, at: v.at }))
    .sort((a, b) => a.at.localeCompare(b.at));
  return { unlocked: doc.unlocked, corrupt: doc.corrupt, pending, xboxIds: doc.xboxIds };
}

/** Lê o estado; arquivo ausente vale como "nada desbloqueado". Arquivo corrompido é preservado e ignorado. */
export function readAchievements(dir: string): AchievementsState {
  return stateOf(load(dir));
}

/** Desbloqueia no documento (e a Mítica, se for a vez dela); devolve os ids novos. */
function unlockIn(doc: Doc, id: string, source: UnlockSource, at: string): string[] {
  const newly: string[] = [];
  if (!doc.unlocked[id]) {
    doc.unlocked[id] = { at, source };
    newly.push(id);
  }
  const allOthers = ACHIEVEMENTS.every(a => a.mythic || doc.unlocked[a.id]);
  if (allOthers && !doc.unlocked[MYTHIC.id]) {
    doc.unlocked[MYTHIC.id] = { at, source };
    newly.push(MYTHIC.id);
  }
  return newly;
}

export interface UnlockResult {
  state: AchievementsState;
  /** Ids desbloqueados agora, na ordem em que devem aparecer (a Mítica por último). */
  newly: string[];
}

export function unlockAchievement(dir: string, id: string, source: UnlockSource, now = new Date()): UnlockResult {
  if (!ACHIEVEMENTS_BY_ID.has(id)) throw new Error(`Conquista desconhecida: ${id}`);
  if (id === MYTHIC.id) throw new Error(T('A conquista Mítica desbloqueia sozinha quando todas as outras estiverem desbloqueadas.'));
  const doc = load(dir);
  const newly = unlockIn(doc, id, source, now.toISOString());
  if (newly.length) save(dir, doc);
  return { state: stateOf(doc), newly };
}

/** Desfaz um desbloqueio. Se a Mítica estava desbloqueada, ela volta a ficar bloqueada também. */
export function lockAchievement(dir: string, id: string): AchievementsState {
  if (!ACHIEVEMENTS_BY_ID.has(id)) throw new Error(`Conquista desconhecida: ${id}`);
  const doc = load(dir);
  delete doc.unlocked[id];
  if (id !== MYTHIC.id) delete doc.unlocked[MYTHIC.id];
  save(dir, doc);
  return stateOf(doc);
}

/** Uma conquista que o jogo reportou (linha "achievement: progress reported" do play.log). */
export interface DetectedEvent {
  xboxId: string;
  percent: number;
  /** Data da linha no log (ISO). */
  at: string;
  /** Sem data própria (achievements.txt): o id conta uma vez só, seja qual for a data. */
  once?: boolean;
}

export interface DetectResult extends UnlockResult {
  /** Ids do Xbox que ficaram pendentes agora (ainda sem conquista correspondente). */
  pendingAdded: string[];
}

/**
 * Aplica o que o jogo reportou: 100% de um id conhecido desbloqueia (origem 'auto'); um id fora da tabela
 * fica pendente para o jogador identificar. Cada evento é processado uma vez só, então desmarcar uma
 * conquista não é desfeito por uma nova leitura do mesmo play.log.
 *
 * `savesRead`: os saves foram lidos, então eles decidem os palpites ('inferred') das versões até a 3.2.1:
 * confirmados viram 'auto' com a data certa; os outros são desfeitos.
 */
export function applyDetected(dir: string, events: DetectedEvent[], savesRead = false): DetectResult {
  const doc = load(dir);
  const seen = new Set(doc.seen);
  const newly: string[] = [];
  const pendingAdded: string[] = [];
  let changed = false;
  // Números que versões anteriores deixaram pendentes e que a tabela já identifica.
  for (const [x, v] of Object.entries(doc.pending)) {
    const id = achievementByNumber(x);
    if (!id) continue;
    delete doc.pending[x];
    newly.push(...unlockIn(doc, id, 'auto', v.at));
    changed = true;
  }
  for (const e of events) {
    if (!XBOX_ID.test(e.xboxId) || !validDate(e.at) || e.percent < 100) continue;
    // O achievements.txt guarda o máximo de cada id: um id com 100% conta uma vez só. Uma linha do
    // play.log desse id já vale pelo arquivo também.
    const known = achievementByNumber(e.xboxId) ?? doc.xboxIds[e.xboxId];
    if (known && doc.unlocked[known]?.source === 'inferred') {
      doc.unlocked[known] = { at: e.at, source: 'auto' };
      changed = true;
    }
    const fileKey = `file|${e.xboxId}`;
    const key = e.once ? fileKey : `${e.at}|${e.xboxId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    doc.seen.push(key);
    if (!e.once && !seen.has(fileKey)) {
      seen.add(fileKey);
      doc.seen.push(fileKey);
    }
    changed = true;
    if (known) newly.push(...unlockIn(doc, known, 'auto', e.at));
    else if (!doc.pending[e.xboxId]) {
      doc.pending[e.xboxId] = { at: e.at };
      pendingAdded.push(e.xboxId);
    }
  }
  if (savesRead) {
    for (const [id, u] of Object.entries(doc.unlocked)) {
      if (u.source !== 'inferred') continue;
      delete doc.unlocked[id];
      delete doc.unlocked[MYTHIC.id];
      changed = true;
    }
  }
  if (changed) save(dir, doc);
  return { state: stateOf(doc), newly, pendingAdded };
}

/** O jogador diz qual conquista é um id do Xbox pendente: guarda a relação e desbloqueia. */
export function assignXboxId(dir: string, xboxId: string, id: string): UnlockResult {
  if (!ACHIEVEMENTS_BY_ID.has(id)) throw new Error(`Conquista desconhecida: ${id}`);
  if (id === MYTHIC.id) throw new Error(T('A conquista Mítica desbloqueia sozinha quando todas as outras estiverem desbloqueadas.'));
  const doc = load(dir);
  const pending = doc.pending[xboxId];
  if (!pending) throw new Error(T('Esta conquista não está mais pendente.'));
  const other = Object.entries(doc.xboxIds).find(([x, v]) => v === id && x !== xboxId);
  if (other) throw new Error(T('Esta conquista já corresponde ao nº {v0} do jogo.', { v0: other[0] }));
  doc.xboxIds[xboxId] = id;
  delete doc.pending[xboxId];
  const newly = unlockIn(doc, id, 'auto', pending.at);
  save(dir, doc);
  return { state: stateOf(doc), newly };
}

/** Descarta um id pendente (por exemplo, a Mítica, que o VIceStation já desbloqueia sozinho). */
export function dismissPending(dir: string, xboxId: string): AchievementsState {
  const doc = load(dir);
  delete doc.pending[xboxId];
  save(dir, doc);
  return stateOf(doc);
}
