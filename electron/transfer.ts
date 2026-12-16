/**
 * Importar e exportar configurações e saves do LARP City.
 *
 * Configurações: o mesmo formato do F10 → Export settings do LARP v1.3.0 (share.rs):
 *   [larp-settings] format = larp-settings, version = 1
 *   [settings]  opções do settings.ini
 *   [menu]      menu_style.ini
 *   [controls]  controls.ini
 * Nada específico da máquina entra (pastas, caminhos, DLLs, dispositivos, orçamentos de memória), e na
 * importação chave desconhecida é ignorada e valor inválido é pulado, como no LARP. Assim um arquivo
 * exportado aqui pode ser importado pelo F10 e vice-versa.
 *
 * Saves: um .zip com 7952987A\saves e 7952987A\storage (o LARP só reconhece o perfil com os dois).
 * Importar aceita esse .zip, um backup do VIceStation ou uma pasta, e cria data\7952987A\saves quando
 * a instalação ainda não tem (o LARP só cria a pasta data na primeira vez que o jogo roda). Antes de
 * trocar qualquer coisa, os saves atuais vão para um backup de segurança.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { anySetting, keyInPort, settingsByKeyFor, settingsFor } from '../shared/larp/port-settings';
import type { BackupEntry, ImportReport, LarpPort } from '../shared/types';
import { createBackup } from './backups';
import { LARP_CONTROLS, LARP_EXTRA_BINDINGS } from '../shared/larp/controls';
import { CONTROL_OPTIONS, decodeText, MENU_OPTIONS, readControls, readMenu, validBinding, writeControls } from './controls';
import { parseSettings, settingsFile, writeGameSettings } from './game-settings';
import { larpPaths } from './larp';
import { log } from './logger';
import { TITLE_ID, titleDir, treeStats } from './saves';

import { T } from './i18n';
const execFileAsync = promisify(execFile);
const tarExe = () => path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe');

export const SETTINGS_EXPORT_NAME = 'larp-settings-export.ini';
const FORMAT = 'larp-settings';
const VERSION = 1;
const MAX_BYTES = 1 << 20;

/** Chaves nunca exportadas nem importadas (share.rs: excluded). */
export function excludedKey(key: string): boolean {
  const k = key.toLowerCase();
  return (
    ['stream_budget', 'card_budget'].includes(k) ||
    anySetting(k)?.section === 'layer' ||
    k.endsWith('_dir') ||
    k.endsWith('_id') ||
    ['path', 'folder', 'dll', 'device', 'guid', 'serial'].some(w => k.includes(w))
  );
}

function looksLikePath(v: string): boolean {
  return v.includes(':\\') || v.includes(':/') || v.startsWith('\\\\') || v.startsWith('/') || v.includes('\\');
}

/** Opções do menu_style.ini que o LARP exporta além das do VIceStation. */
const MENU_EXTRA: Record<string, (v: string) => boolean> = {
  style: v => v === 'classic' || v === 'new',
  console: v => v === 'series-x' || v === 'series-s',
  see: v => /^\d{1,3}$/.test(v) && Number(v) <= 100,
  display_mode: v => ['windowed', 'borderless', 'fullscreen'].includes(v),
};

const CONTROL_FLAGS = ['invert_y', 'wheel_invert', 'keyboard_driving'];

// ---------------------------------------------------------------- configurações

export function renderSettingsExport(larpDir: string): string {
  const port = larpPaths(larpDir).port;
  let values: Record<string, string> = {};
  try {
    values = parseSettings(decodeText(fs.readFileSync(settingsFile(larpDir))), port);
  } catch {
    /* sem settings.ini: tudo no padrão */
  }
  const lines: string[] = [
    '; LarpCity settings export (F10 menu). Share this file and import it with',
    '; F10 > Import settings (Picture tab; Display tab in the new look).',
    '; Exported by VIceStation. Never in it: folders, paths, DLLs, device names,',
    '; memory budgets. Unknown keys are ignored and invalid values skipped.',
    '',
    `[${FORMAT}]`,
    `format = ${FORMAT}`,
    `version = ${VERSION}`,
    '',
    '[settings]',
  ];
  for (const def of settingsFor(port)) {
    if (excludedKey(def.key)) continue;
    const v = values[def.key];
    lines.push(`${def.key} = ${v !== undefined && (v === 'default' || def.choices.includes(v)) ? v : 'default'}`);
  }
  const menu = [...readMenu(larpDir).entries()].filter(([k, v]) => !excludedKey(k) && !looksLikePath(v));
  if (menu.length) lines.push('', '[menu]', ...menu.map(([k, v]) => `${k} = ${v}`));
  const ctl = readControls(larpDir);
  lines.push('', '[controls]', `profile = ${ctl.profile}`);
  for (const [k, v] of Object.entries(ctl.options)) lines.push(`${k} = ${v}`);
  if (ctl.profile === 'custom') for (const [k, v] of Object.entries(ctl.bindings)) lines.push(`${k} = ${v}`);
  return lines.join('\n') + '\n';
}

interface Line {
  section: string;
  key: string;
  value: string;
}

export function parseSettingsExport(text: string): Line[] {
  let section = '';
  const lines: Line[] = [];
  for (const raw of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const t = raw.split(/[;#]/)[0].trim();
    if (!t) continue;
    const sec = /^\[(.+)\]$/.exec(t);
    if (sec) {
      section = sec[1].trim().toLowerCase();
      continue;
    }
    const eq = t.indexOf('=');
    if (eq > 0) lines.push({ section, key: t.slice(0, eq).trim().toLowerCase(), value: t.slice(eq + 1).trim() });
  }
  const header = (k: string) => [...lines].reverse().find(l => l.section === FORMAT && l.key === k)?.value;
  const version = Number(header('version'));
  const format = header('format');
  if (!Number.isInteger(version) || (format !== undefined && format.toLowerCase() !== FORMAT)) {
    throw new Error(T('Este arquivo não é uma exportação de configurações do LARP (falta [larp-settings] version).'));
  }
  if (version < 1 || version > VERSION) throw new Error(T('Versão {v0} do arquivo não é lida por esta versão (lê até {v1}).', { v0: version, v1: VERSION }));
  // A última linha de uma chave repetida vale, como no LARP.
  const seen = new Set<string>();
  return lines
    .reverse()
    .filter(l => l.section !== FORMAT && !seen.has(`${l.section}.${l.key}`) && seen.add(`${l.section}.${l.key}`))
    .reverse();
}

function sameNumber(a: string, b: string): boolean {
  return a === b || (a.trim() !== '' && b.trim() !== '' && Number(a) === Number(b) && !Number.isNaN(Number(a)));
}

/** Confere o arquivo inteiro e devolve o que será gravado, sem gravar nada. */
export function planSettingsImport(text: string, port: LarpPort = 'larpcity') {
  const defs = settingsByKeyFor(port);
  const settings: Record<string, string> = {};
  const menu: Record<string, string> = {};
  const extraMenu: Record<string, string> = {};
  const options: Record<string, string> = {};
  const bindings: Record<string, string> = {};
  let profile: 'classic' | 'modern' | 'custom' | null = null;
  const skipped: ImportReport['skipped'] = [];
  const ignored: string[] = [];
  const controlsKeys = new Set(BINDING_KEYS);

  for (const l of parseSettingsExport(text)) {
    const name = `${l.section}.${l.key}`;
    if (excludedKey(l.key)) {
      skipped.push({ key: name, why: 'machine' });
      continue;
    }
    if (looksLikePath(l.value)) {
      skipped.push({ key: name, why: 'path' });
      continue;
    }
    if (l.section === 'settings') {
      const key = keyInPort(l.key, port);
      const def = defs[key];
      if (!def) ignored.push(name);
      else if (l.value === 'default' || def.choices.includes(l.value)) settings[key] = l.value;
      else {
        const match = def.choices.find(c => sameNumber(c, l.value) || c.toLowerCase() === l.value.toLowerCase());
        if (match) settings[key] = match;
        else skipped.push({ key: name, why: 'value' });
      }
    } else if (l.section === 'menu') {
      if (MENU_OPTIONS[l.key]) {
        if (MENU_OPTIONS[l.key].includes(l.value)) menu[l.key] = l.value;
        else skipped.push({ key: name, why: 'value' });
      } else if (MENU_EXTRA[l.key]) {
        if (MENU_EXTRA[l.key](l.value)) extraMenu[l.key] = l.value;
        else skipped.push({ key: name, why: 'value' });
      } else ignored.push(name);
    } else if (l.section === 'controls') {
      if (l.key === 'profile') {
        if (['classic', 'modern', 'custom'].includes(l.value)) profile = l.value as 'classic' | 'modern' | 'custom';
        else skipped.push({ key: name, why: 'value' });
      } else if (CONTROL_OPTIONS[l.key]) {
        const flag = CONTROL_FLAGS.includes(l.key) ? ({ on: '1', true: '1', yes: '1', off: '0', false: '0', no: '0' } as Record<string, string>)[l.value.toLowerCase()] ?? l.value : l.value;
        const match = CONTROL_OPTIONS[l.key].find(c => sameNumber(c, flag) || c === flag);
        if (match) options[l.key] = match;
        else skipped.push({ key: name, why: 'value' });
      } else if (controlsKeys.has(l.key)) {
        if (validBinding(l.value)) bindings[l.key] = l.value;
        else skipped.push({ key: name, why: 'value' });
      } else ignored.push(name); // ex.: enabled, que o F10 liga ao vivo e o controls.ini não guarda
    } else ignored.push(name);
  }
  // Teclas só valem num perfil personalizado: num preset o LARP usa as do preset.
  if (profile !== 'custom' && Object.keys(bindings).length) for (const k of Object.keys(bindings)) delete bindings[k];
  return { settings, menu, extraMenu, options, bindings, profile, skipped, ignored };
}

/** Ações do controls.ini, com os apelidos. */
const BINDING_KEYS = [...LARP_CONTROLS.map(c => c.key), ...LARP_CONTROLS.flatMap(c => c.aliases), ...LARP_EXTRA_BINDINGS];
const ALIAS_TO_KEY = new Map(LARP_CONTROLS.flatMap(c => c.aliases.map(a => [a, c.key] as [string, string])));

export async function importSettingsText(larpDir: string, text: string): Promise<ImportReport> {
  if (Buffer.byteLength(text) > MAX_BYTES) throw new Error(T('Arquivo grande demais para ser uma exportação de configurações.'));
  const plan = planSettingsImport(text, larpPaths(larpDir).port);
  let applied = 0;
  if (Object.keys(plan.settings).length) {
    await writeGameSettings(larpDir, plan.settings);
    applied += Object.keys(plan.settings).length;
  }
  const bindings: Record<string, string> = {};
  for (const [k, v] of Object.entries(plan.bindings)) bindings[ALIAS_TO_KEY.get(k) ?? k] = v;
  const menuPatch = { ...plan.menu };
  if (Object.keys(menuPatch).length || plan.profile || Object.keys(plan.options).length || Object.keys(bindings).length) {
    await writeControls(larpDir, {
      menu: Object.keys(menuPatch).length ? menuPatch : undefined,
      profile: plan.profile === 'classic' || plan.profile === 'modern' ? plan.profile : undefined,
      options: Object.keys(plan.options).length ? plan.options : undefined,
      bindings: Object.keys(bindings).length ? bindings : undefined,
    });
    applied += Object.keys(menuPatch).length + (plan.profile && plan.profile !== 'custom' ? 1 : 0) + Object.keys(plan.options).length + Object.keys(bindings).length;
  }
  if (Object.keys(plan.extraMenu).length) {
    await writeMenuExtra(larpDir, plan.extraMenu);
    applied += Object.keys(plan.extraMenu).length;
  }
  log('info', `Configurações importadas: ${applied} valores; pulados ${plan.skipped.length}; ignorados ${plan.ignored.length}.`);
  return { applied, skipped: plan.skipped, ignored: plan.ignored };
}

/** style, see, console, display_mode: o menu_style.ini em ordem alfabética, como o LARP grava. */
async function writeMenuExtra(larpDir: string, values: Record<string, string>): Promise<void> {
  const menu = readMenu(larpDir);
  for (const [k, v] of Object.entries(values)) menu.set(k, v);
  const file = path.join(titleDir(larpDir), 'menu_style.ini');
  const text = [...menu.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k} = ${v}\n`)
    .join('');
  await fsp.mkdir(path.dirname(file), { recursive: true });
  if (fs.existsSync(file)) await fsp.copyFile(file, `${file}.bak`);
  await fsp.writeFile(`${file}.vicestation-tmp`, text, 'utf8');
  await fsp.rename(`${file}.vicestation-tmp`, file);
}

export async function exportSettingsTo(larpDir: string, dest: string): Promise<void> {
  await fsp.writeFile(dest, renderSettingsExport(larpDir), 'utf8');
  log('info', `Configurações exportadas para ${dest}.`);
}

export async function importSettingsFrom(larpDir: string, file: string): Promise<ImportReport> {
  const st = await fsp.stat(file);
  if (st.size > MAX_BYTES) throw new Error(T('Arquivo grande demais para ser uma exportação de configurações.'));
  return importSettingsText(larpDir, decodeText(await fsp.readFile(file)));
}

// ---------------------------------------------------------------- saves

const SAVE_PARTS = ['saves', 'storage'] as const;

/** Cria data\7952987A\saves quando a instalação ainda não tem (o jogo nunca rodou). */
export async function ensureSavesFolder(larpDir: string): Promise<string> {
  const dir = path.join(titleDir(larpDir), 'saves');
  await fsp.mkdir(dir, { recursive: true });
  return dir;
}

export async function exportSaves(larpDir: string, dest: string): Promise<{ files: number }> {
  const tdir = titleDir(larpDir);
  const parts = SAVE_PARTS.filter(p => fs.existsSync(path.join(tdir, p)));
  const files = parts.reduce((n, p) => n + treeStats(path.join(tdir, p)).files, 0);
  if (!files) throw new Error(T('Não há saves nesta instalação do LARP City para exportar.'));
  const partial = `${dest}.partial`;
  await fsp.rm(partial, { force: true });
  try {
    await execFileAsync(tarExe(), ['-a', '-c', '-f', partial, '--format', 'zip', '-C', path.join(larpDir, 'data'), ...parts.map(p => `${TITLE_ID}/${p}`)], {
      windowsHide: true,
      timeout: 10 * 60000,
      maxBuffer: 16 * 1024 * 1024,
    });
    const entries = await zipEntries(partial);
    const count = entries.filter(e => !e.endsWith('/')).length;
    if (count !== files) throw new Error(T('Exportação incompleta: {v0} de {v1} arquivos.', { v0: count, v1: files }));
    await fsp.rm(dest, { force: true });
    await fsp.rename(partial, dest);
    log('info', `Saves exportados para ${dest} (${files} arquivos).`);
    return { files };
  } finally {
    await fsp.rm(partial, { force: true }).catch(() => {});
  }
}

async function zipEntries(zip: string): Promise<string[]> {
  const { stdout } = await execFileAsync(tarExe(), ['-tf', zip], { windowsHide: true, maxBuffer: 64 * 1024 * 1024, timeout: 120000 });
  return stdout
    .split(/\r?\n/)
    .filter(Boolean)
    .map(e => e.replace(/\\/g, '/'));
}

/**
 * Onde estão saves\ e storage\ dentro do que foi importado: na raiz, em 7952987A\ ou em
 * data\7952987A\ (com ou sem uma pasta por cima). null quando não há nenhum dos dois.
 */
export function findSaveRoot(entries: string[]): string | null {
  const norm = entries.map(e => e.replace(/\\/g, '/').replace(/^\.\//, ''));
  if (norm.some(e => e.split('/').includes('..') || /^[a-z]:/i.test(e) || e.startsWith('/'))) throw new Error(T('O arquivo tem caminhos inválidos. Nada foi importado.'));
  const roots = new Set<string>();
  for (const e of norm) {
    const parts = e.split('/');
    for (let i = 0; i < parts.length - 1; i++) {
      if ((parts[i] === 'saves' || parts[i] === 'storage') && parts.length > i + 1) {
        const prefix = parts.slice(0, i).join('/');
        // A pasta pai precisa ser a raiz, 7952987A ou uma pasta qualquer no primeiro nível.
        if (i === 0 || parts[i - 1].toUpperCase() === TITLE_ID || i === 1) roots.add(prefix);
        break;
      }
    }
  }
  if (roots.size === 0) return null;
  if (roots.size > 1) {
    // Prefere a que termina na pasta do título.
    const title = [...roots].find(r => r.split('/').pop()?.toUpperCase() === TITLE_ID);
    if (title !== undefined) return title;
    throw new Error(T('O arquivo tem mais de um conjunto de saves. Nada foi importado.'));
  }
  return [...roots][0];
}

function listTree(dir: string, base = ''): string[] {
  const out: string[] = [];
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${d.name}` : d.name;
    if (d.isDirectory()) out.push(`${rel}/`, ...listTree(path.join(dir, d.name), rel));
    else if (d.isFile()) out.push(rel);
  }
  return out;
}

export interface ImportSavesOptions {
  larpDir: string;
  source: string;
  backupsDir: string;
  larpVersion: string | null;
  containers: number;
}

export async function importSaves(o: ImportSavesOptions): Promise<{ safetyBackup: BackupEntry | null; parts: string[]; warning: 'no-storage' | null }> {
  const st = await fsp.stat(o.source);
  const isZip = st.isFile();
  if (isZip && !/\.zip$/i.test(o.source)) throw new Error(T('Escolha um arquivo .zip ou uma pasta.'));
  const entries = isZip ? await zipEntries(o.source) : listTree(o.source);
  const root = findSaveRoot(entries);
  if (root === null) throw new Error(T('Nenhuma pasta "saves" ou "storage" foi encontrada no que você escolheu. Nada foi importado.'));
  const parts = SAVE_PARTS.filter(p => entries.some(e => e.startsWith(root ? `${root}/${p}/` : `${p}/`)));

  const tdir = titleDir(o.larpDir);
  await fsp.mkdir(tdir, { recursive: true });

  // 1. Backup de segurança do que existe hoje.
  let safetyBackup: BackupEntry | null = null;
  if (SAVE_PARTS.some(p => fs.existsSync(path.join(tdir, p)) && treeStats(path.join(tdir, p)).files > 0)) {
    safetyBackup = await createBackup({
      dir: o.backupsDir,
      larpDir: o.larpDir,
      larpVersion: o.larpVersion,
      reason: 'before-restore',
      note: T('Antes de importar {v0}', { v0: path.basename(o.source) }),
      containers: o.containers,
    });
  }

  // 2. Copia para uma pasta temporária no mesmo disco e confere.
  const ts = Date.now();
  const staging = path.join(o.larpDir, 'data', `.vicestation-import-${ts}`);
  await fsp.mkdir(staging, { recursive: true });
  const moved: { part: string; old: string | null }[] = [];
  try {
    if (isZip) {
      await execFileAsync(tarExe(), ['-xf', o.source, '-C', staging], { windowsHide: true, timeout: 10 * 60000, maxBuffer: 16 * 1024 * 1024 });
    } else {
      for (const p of parts) await fsp.cp(path.join(o.source, root, p), path.join(staging, root, p), { recursive: true });
    }
    const srcRoot = path.join(staging, root);
    for (const p of parts) {
      const expected = entries.filter(e => e.startsWith(root ? `${root}/${p}/` : `${p}/`) && !e.endsWith('/')).length;
      const got = treeStats(path.join(srcRoot, p)).files;
      if (got !== expected) throw new Error(T('A cópia de {v0} ficou incompleta ({v1} de {v2} arquivos). Nada foi importado.', { v0: p, v1: got, v2: expected }));
    }
    // 3. Troca pasta a pasta; se algo falhar, devolve o que já foi trocado.
    for (const p of parts) {
      const cur = path.join(tdir, p);
      const old = fs.existsSync(cur) ? path.join(tdir, `.vicestation-old-${p}-${ts}`) : null;
      if (old) await fsp.rename(cur, old);
      moved.push({ part: p, old });
      await fsp.rename(path.join(srcRoot, p), cur);
    }
  } catch (error) {
    for (const m of moved.reverse()) {
      const cur = path.join(tdir, m.part);
      await fsp.rm(cur, { recursive: true, force: true }).catch(() => {});
      if (m.old) await fsp.rename(m.old, cur).catch(() => {});
    }
    throw error;
  } finally {
    await fsp.rm(staging, { recursive: true, force: true }).catch(() => {});
  }
  // O estado anterior está no backup de segurança.
  for (const m of moved) if (m.old) await fsp.rm(m.old, { recursive: true, force: true }).catch(() => {});
  await ensureSavesFolder(o.larpDir);
  log('info', `Saves importados de ${o.source}: ${parts.join(' + ')}. Backup de segurança: ${safetyBackup?.id ?? 'nenhum (não havia saves)'}.`);
  return { safetyBackup, parts, warning: parts.includes('storage') ? null : 'no-storage' };
}

