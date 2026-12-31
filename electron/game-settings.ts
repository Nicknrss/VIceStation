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
import { catalogVersionFor, renamedFor, settingsByKeyFor, usesToml, type SettingsPort } from '../shared/larp/port-settings';
import type { GameSettingsInfo } from '../shared/types';
import { decodeText } from './controls';
import { bogdyNative, larpPaths } from './larp';
import { applyLmb, lmbValues } from './lmb-toml';
import { isVodkaPort, syncLaunchOptions } from './vodka-bindings';
import { log } from './logger';
import { titleDir } from './saves';

import { T } from './i18n';
/**
 * Opções que o launch.ps1 oficial (e a abertura do VODKA) define por variável de ambiente, vencendo o arquivo.
 * O Clancy e o VIctory Bogdy não têm options.ini: neles vale o settings.ini.
 */
const ENV_FROM_LAUNCHER: Record<string, string> = { frame_rate: 'options.ini (frame_rate) → LARP_FRAME_RATE' };

/**
 * VIctory Bogdy: o motor só trata a resolução como escolhida pelo jogador quando esta nota acompanha o valor
 * (o F10 dele grava "f10"); sem ela, troca pela da tela. Vai junto com toda resolução gravada aqui.
 */
export const BOGDY_PICKED_KEY = 'resolution_picked';

/** settings.ini do save; no LARP More Better e no Suspect Classic, o .toml da pasta deles. */
export function settingsFile(larpDir: string): string {
  const port = settingsPortOf(larpDir);
  if (usesToml(port)) return path.join(larpDir, port === 'suspect' ? 'suspect.toml' : 'lmb.toml');
  return path.join(titleDir(larpDir), 'settings.ini');
}

/** O catálogo da pasta: o do port, ou o do motor que tem os seus próprios ajustes (DELUXE do VIctory Bogdy, Suspect Nativo). */
export function settingsPortOf(larpDir: string): SettingsPort {
  const native = bogdyNative(larpDir);
  if (native) return native === 'NVIDIA' ? 'bogdy-nvidia' : 'bogdy-deluxe';
  const { port, mode } = larpPaths(larpDir);
  return port === 'suspect' && mode === 'native' ? 'suspect-native' : port;
}

/** Resolução e VSync ficam no launcher-config.json do port, e não (só) no settings.ini. */
const mirrorsLaunch = (port: SettingsPort): boolean => port === 'tequila' || isVodkaPort(port);

function entry(line: string, port: SettingsPort): { key: string; value: string } | null {
  const t = line.trim();
  if (!t || t.startsWith(';') || t.startsWith('#') || t.startsWith('[')) return null;
  const eq = t.indexOf('=');
  if (eq < 0) return null;
  const key = t.slice(0, eq).trim();
  const value = t.slice(eq + 1).split(/[;#]/)[0].trim();
  return { key: renamedFor(port).get(key) ?? key, value };
}

function inlineComment(line: string): string | null {
  const eq = line.indexOf('=');
  if (eq < 0) return null;
  const rest = line.slice(eq + 1);
  const at = rest.search(/[;#]/);
  return at < 0 ? null : rest.slice(at).trimEnd();
}

/** Valores com mais de um nome no VIctory Bogdy: o motor os lê assim, e o padrão do pacote usa "fullscreen". */
const BOGDY_ALIASES: Record<string, Record<string, string>> = {
  display_mode: { fullscreen: 'borderless', exclusive: 'borderless', 'borderless-fullscreen': 'borderless', borderless_fullscreen: 'borderless', window: 'windowed' },
  frame_generator: { mvfg: 'fsr' },
};

export function parseSettings(text: string, port: SettingsPort = 'larpcity'): Record<string, string> {
  if (usesToml(port)) return lmbValues(text);
  const values: Record<string, string> = {};
  for (const line of text.replace(/^﻿/, '').split(/\r?\n/)) {
    const e = entry(line, port);
    if (e) values[e.key] = (port === 'bogdy' && BOGDY_ALIASES[e.key]?.[e.value.toLowerCase()]) || e.value;
  }
  return values;
}

/** Aplica as mudanças como o menu F10 faria, preservando todo o resto do arquivo. */
export function applySettings(text: string, patch: Record<string, string>, port: SettingsPort = 'larpcity'): string {
  if (usesToml(port)) return applyLmb(text, patch);
  const defs = settingsByKeyFor(port);
  const eol = /\r\n/.test(text) ? '\r\n' : '\n';
  const lines = text.replace(/^﻿/, '').split(/\r?\n/);
  if (lines.length && lines[lines.length - 1] === '') lines.pop();
  for (const [key, value] of Object.entries(patch)) {
    const def = defs[key];
    const line = `${key} = ${value}`;
    let last = -1;
    lines.forEach((l, i) => {
      if (entry(l, port)?.key === key) last = i;
    });
    if (last >= 0) {
      const comment = inlineComment(lines[last]);
      lines[last] = comment ? `${line} ${comment}` : line;
      continue;
    }
    const header = `[${def?.ini ?? def?.section ?? 'picture'}]`;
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
      if (entry(lines[i], port)) {
        after = i;
        break;
      }
    }
    lines.splice(after + 1, 0, line);
  }
  return lines.join(eol) + eol;
}

/** Só aceita o que o port instalado oferece: o XeSS vale no VODKA e no VIctory Bogdy, e não no LARP City. */
export function validatePatch(patch: unknown, port: SettingsPort = 'larpcity'): Record<string, string> {
  if (!patch || typeof patch !== 'object') throw new Error(T('Ajustes inválidos.'));
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(patch as Record<string, unknown>)) {
    const def = settingsByKeyFor(port)[key];
    if (!def) throw new Error(T('Ajuste desconhecido: {v0}.', { v0: key }));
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
  const port = settingsPortOf(larpDir);
  const values = parseSettings(text, port);
  if (port === 'bogdy') delete values[BOGDY_PICKED_KEY];
  if (mirrorsLaunch(port)) {
    const launch = readLaunchOptions(larpDir);
    if (typeof launch.resolution === 'string' && launch.resolution && launch.resolution !== 'default') values.resolution = launch.resolution;
    if (launch.vsync === true) values.sync_interval = '1';
  }
  return {
    port,
    file,
    exists,
    values,
    unknownKeys: Object.keys(values).filter(k => !settingsByKeyFor(port)[k]),
    catalogVersion: catalogVersionFor(port),
    larpVersion,
    overriddenBy: port === 'larpcity' || (port !== 'tequila' && mirrorsLaunch(port)) ? ENV_FROM_LAUNCHER : {},
  };
}

export async function writeGameSettings(larpDir: string, patch: Record<string, string>): Promise<void> {
  const file = settingsFile(larpDir);
  const port = settingsPortOf(larpDir);
  await fsp.mkdir(path.dirname(file), { recursive: true });
  let text = '';
  try {
    text = decodeText(await fsp.readFile(file));
    await fsp.copyFile(file, `${file}.bak`);
  } catch {
    text = usesToml(port) ? '' : '; Ajustes do LARP City para este jogo (os mesmos do menu F10). Criado pelo VIceStation.\n; "default" mantém o valor do próprio jogo.\n';
  }
  const full = port === 'bogdy' && 'resolution' in patch ? { ...patch, [BOGDY_PICKED_KEY]: patch.resolution === 'default' ? 'none' : 'f10' } : patch;
  const next = applySettings(text, full, port);
  const tmp = `${file}.vicestation-tmp`;
  await fsp.writeFile(tmp, next, 'utf8');
  await fsp.rename(tmp, file);
  log('info', `${path.basename(file)} atualizado (${Object.entries(patch).map(([k, v]) => `${k}=${v}`).join(', ')}).`);
  // VODKA: espelha resolução/VSync no launcher-config.json, que é de onde o launcher dele os lê.
  if (mirrorsLaunch(port)) {
    const final = parseSettings(next, port);
    const launchPatch: Record<string, unknown> = {};
    if ('resolution' in final) launchPatch.resolution = final.resolution;
    if ('sync_interval' in final) launchPatch.vsync = final.sync_interval === '1';
    await mirrorLaunchOptions(larpDir, launchPatch);
  }
}
