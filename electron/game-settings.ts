/**
 * Ajustes do jogo (os mesmos do menu F10 do LARP City): data\7952987A\settings.ini.
 *
 * Mesmas regras do LARP (crates/larp-hle/src/settings/file.rs):
 *  - linhas "chave = valor" sob [seção]; comentários com ";" ou "#", inclusive no fim da linha;
 *  - vale a ÚLTIMA linha de uma chave; chaves antigas renomeadas contam como as atuais;
 *  - mudar um valor troca só aquela linha e mantém o comentário dela; chave ausente vai para o fim
 *    da sua seção (ou para uma seção nova no fim do arquivo);
 *  - "default" deixa o valor do próprio jogo.
 * O F10 grava nesse arquivo enquanto o jogo roda; por isso o VIceStation só edita com o jogo fechado.
 */
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { LARP_RENAMED_KEYS, LARP_SETTINGS_BY_KEY, LARP_SETTINGS_VERSION } from '../shared/larp/catalog';
import type { GameSettingsInfo } from '../shared/types';
import { decodeText } from './controls';
import { larpPaths } from './larp';
import { isVodkaPort, syncLaunchOptions } from './vodka-bindings';
import { log } from './logger';
import { titleDir } from './saves';

import { T } from './i18n';
const RENAMED = new Map(LARP_RENAMED_KEYS);

/** Opções que o launch.ps1 oficial define por variável de ambiente (vencem o arquivo). */
const ENV_FROM_LAUNCHER: Record<string, string> = { frame_rate: 'options.ini (frame_rate) → LARP_FRAME_RATE' };

export function settingsFile(larpDir: string): string {
  return path.join(titleDir(larpDir), 'settings.ini');
}

function entry(line: string): { key: string; value: string } | null {
  const t = line.trim();
  if (!t || t.startsWith(';') || t.startsWith('#') || t.startsWith('[')) return null;
  const eq = t.indexOf('=');
  if (eq < 0) return null;
  const key = t.slice(0, eq).trim();
  const value = t.slice(eq + 1).split(/[;#]/)[0].trim();
  return { key: RENAMED.get(key) ?? key, value };
}

function inlineComment(line: string): string | null {
  const eq = line.indexOf('=');
  if (eq < 0) return null;
  const rest = line.slice(eq + 1);
  const at = rest.search(/[;#]/);
  return at < 0 ? null : rest.slice(at).trimEnd();
}

export function parseSettings(text: string): Record<string, string> {
  const values: Record<string, string> = {};
  for (const line of text.replace(/^﻿/, '').split(/\r?\n/)) {
    const e = entry(line);
    if (e) values[e.key] = e.value;
  }
  return values;
}

/** Aplica as mudanças como o menu F10 faria, preservando todo o resto do arquivo. */
export function applySettings(text: string, patch: Record<string, string>): string {
  const eol = /\r\n/.test(text) ? '\r\n' : '\n';
  const lines = text.replace(/^﻿/, '').split(/\r?\n/);
  if (lines.length && lines[lines.length - 1] === '') lines.pop();
  for (const [key, value] of Object.entries(patch)) {
    const def = LARP_SETTINGS_BY_KEY[key];
    const line = `${key} = ${value}`;
    let last = -1;
    lines.forEach((l, i) => {
      if (entry(l)?.key === key) last = i;
    });
    if (last >= 0) {
      const comment = inlineComment(lines[last]);
      lines[last] = comment ? `${line} ${comment}` : line;
      continue;
    }
    const header = `[${def.section}]`;
    const start = lines.findIndex(l => l.trim() === header);
    if (start < 0) {
      lines.push('', header, line);
      continue;
    }
    let end = lines.length;
    for (let i = start + 1; i < lines.length; i++) {
      if (lines[i].trim().startsWith('[')) {
        end = i;
        break;
      }
    }
    let after = start;
    for (let i = end - 1; i > start; i--) {
      if (entry(lines[i])) {
        after = i;
        break;
      }
    }
    lines.splice(after + 1, 0, line);
  }
  return lines.join(eol) + eol;
}

export function validatePatch(patch: unknown): Record<string, string> {
  if (!patch || typeof patch !== 'object') throw new Error(T('Ajustes inválidos.'));
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(patch as Record<string, unknown>)) {
    const def = LARP_SETTINGS_BY_KEY[key];
    if (!def) throw new Error(`Ajuste desconhecido: ${key}.`);
    if (typeof value !== 'string' || (value !== 'default' && !def.choices.includes(value))) throw new Error(T('Valor inválido para {v0}: {v1}.', { v0: key, v1: String(value) }));
    out[key] = value;
  }
  return out;
}

/**
 * Opções de abertura do launcher do VODKA (launcher-config.json › launch): o launcher guarda
 * resolução/VSync lá e passa por ambiente, e ao salvar apaga essas chaves do settings.ini.
 * Para os dois lados concordarem, a leitura funde o launch por cima do arquivo e a gravação
 * espelha as chaves de abertura nos dois lugares.
 */
function readLaunchOptions(larpDir: string): Record<string, unknown> {
  try {
    const config = JSON.parse(fs.readFileSync(larpPaths(larpDir).launcherConfig, 'utf8').replace(/^﻿/, '')) as Record<string, unknown>;
    const launch = config?.launch;
    return launch && typeof launch === 'object' && !Array.isArray(launch) ? (launch as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

async function mirrorLaunchOptions(larpDir: string, patch: Record<string, unknown>): Promise<void> {
  if (!Object.keys(patch).length) return;
  await syncLaunchOptions(larpDir, { launch: patch }).catch(error => log('warn', 'Não foi possível espelhar no launcher-config.json do VODKA:', error));
}

export function readGameSettings(larpDir: string, larpVersion: string | null): GameSettingsInfo {
  const file = settingsFile(larpDir);
  let text = '';
  let exists = false;
  try {
    text = decodeText(fs.readFileSync(file));
    exists = true;
  } catch {
    /* o LARP cria o arquivo na primeira execução */
  }
  const values = parseSettings(text);
  if (isVodkaPort(larpPaths(larpDir).port)) {
    const launch = readLaunchOptions(larpDir);
    if (typeof launch.resolution === 'string' && launch.resolution && launch.resolution !== 'default') values.resolution = launch.resolution;
    if (launch.vsync === true) values.sync_interval = '1';
  }
  return {
    file,
    exists,
    values,
    unknownKeys: Object.keys(values).filter(k => !LARP_SETTINGS_BY_KEY[k]),
    catalogVersion: LARP_SETTINGS_VERSION,
    larpVersion,
    overriddenBy: ENV_FROM_LAUNCHER,
  };
}

export async function writeGameSettings(larpDir: string, patch: Record<string, string>): Promise<void> {
  const file = settingsFile(larpDir);
  await fsp.mkdir(path.dirname(file), { recursive: true });
  let text = '';
  try {
    text = decodeText(await fsp.readFile(file));
    await fsp.copyFile(file, `${file}.bak`);
  } catch {
    text = '; Ajustes do LARP City para este jogo (os mesmos do menu F10). Criado pelo VIceStation.\n; "default" mantém o valor do próprio jogo.\n';
  }
  const next = applySettings(text, patch);
  const tmp = `${file}.vicestation-tmp`;
  await fsp.writeFile(tmp, next, 'utf8');
  await fsp.rename(tmp, file);
  log('info', `settings.ini atualizado (${Object.entries(patch).map(([k, v]) => `${k}=${v}`).join(', ')}).`);
  // VODKA: espelha resolução/VSync no launcher-config.json, que é de onde o launcher dele os lê.
  if (isVodkaPort(larpPaths(larpDir).port)) {
    const final = parseSettings(next);
    const launchPatch: Record<string, unknown> = {};
    if ('resolution' in final) launchPatch.resolution = final.resolution;
    if ('sync_interval' in final) launchPatch.vsync = final.sync_interval === '1';
    await mirrorLaunchOptions(larpDir, launchPatch);
  }
}
