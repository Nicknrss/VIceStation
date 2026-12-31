/**
 * Pacotes de edição comprados no Xbox (Ultimate Edition Upgrade e Vintage Vice City Pack)
 * habilitados nesta instalação do port.
 *
 * O problema: quem comprou esses pacotes no Xbox e usa os arquivos do jogo no PC relata não ter
 * as vantagens da edição. O LARP roda offline, então a checagem de posse do XStore não tem como
 * confirmar a compra — o xstore do LARP trata todo add-on como não comprado.
 *
 * O que o VIceStation faz (só quando o usuário liga cada pacote; nada é ativado por padrão):
 *   1. grava os Store IDs escolhidos em bin\mods\durables.txt, lido pelo módulo
 *      xstore-durables.dll do UE + VCC Otter Larp Unlocker (github.com/Cupears/
 *      ue-vcc-otter-larp-unlocker, v1.0.0 fixada e conferida por SHA-256, arquivo a arquivo);
 *   2. grava LARP_OWNED=<ids> no user.env ao lado do options.ini, para builds do LARP com o
 *      suporte a owned_ids() (quem recompilou o larp.exe com esse ajuste; numa build oficial
 *      sem o ajuste a variável é ignorada).
 * O larp.exe NÃO é alterado: a integridade conferida pelo BUILD.txt continua valendo.
 * Desligar um pacote comenta ou remove o Store ID dele; IDs de outros pacotes que o usuário
 * tenha colocado no durables.txt à mão são preservados.
 *
 * Só ative pacotes que você comprou no Xbox: offline, nada distingue quem comprou de quem não
 * comprou, e o VIceStation confia na escolha do usuário.
 */
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type { EditionsChoice, EditionsState } from '../shared/types';
import { larpPaths, sha256File } from './larp';
import { USER_AGENT } from './larp-releases';
import { syncVodkaLaunchOptions } from './vodka';
import { writeClancyIni } from './clancy';
import { log } from './logger';

import { T } from './i18n';
const execFileAsync = promisify(execFile);

/** Store ID (12 caracteres) do Grand Theft Auto VI: Ultimate Edition Upgrade (Xbox). */
export const ULTIMATE_STORE_ID = '9PN4LLBR8RCH';
/** Store ID do Grand Theft Auto VI: Vintage Vice City Pack (Xbox). */
export const VINTAGE_STORE_ID = '9PLVSSH8849X';
export const EDITION_STORE_IDS = { ultimate: ULTIMATE_STORE_ID, vintage: VINTAGE_STORE_ID } as const;

/**
 * UE + VCC Otter Larp Unlocker v1.0.0 (github.com/Cupears/ue-vcc-otter-larp-unlocker):
 * xinput1_4.dll (proxy ao lado do executável) e mods\xstore-durables.dll (módulo que trata os
 * Store IDs do durables.txt como comprados). Versão e SHA-256 fixados: download que não conferir
 * não é instalado.
 */
export const OTTER_RELEASE_TAG = 'v1.0.0';
export const OTTER_ZIP_URL = `https://github.com/Cupears/ue-vcc-otter-larp-unlocker/releases/download/${OTTER_RELEASE_TAG}/ue-vcc-otter-larp-unlocker-${OTTER_RELEASE_TAG}.zip`;
export const OTTER_ZIP_SHA256 = '762fff3ff23a153db49a111c1c333a4d1af463621890a8f05424228afe77a40b';
export const OTTER_PROXY_SHA256 = 'df1aca8b6bb6733d72542dbafe472994790e359315be00e237b6d2f9d65203d9';
export const OTTER_DURABLES_SHA256 = 'ef36bd2d24d3e75ae3cb18b0cc4e83fcca2c546861b4fffa9efb5bbccbe2de6a';
export const OTTER_PAGE_URL = 'https://cupears.github.io/ue-vcc-otter-larp-unlocker/';

const STORE_ID_RE = /^[0-9A-Z]{12}$/;

/** Ports que aceitam os pacotes na própria abertura, sem desbloqueio instalado. */
const ownsEditions = (dir: string) => ['bogdy', 'lmb', 'suspect', 'tequila', 'mandy', 'darner'].includes(larpPaths(dir).port);

/** Pasta do executável do port: bin\ no LARP City, no Clancy e no LARP More Better até a 0.8; a raiz nos outros. */
export function editionsExeDir(larpDir: string): string {
  const { port, mode } = larpPaths(larpDir);
  return port === 'larpcity' || port === 'clancy' || (port === 'lmb' && mode !== 'native') ? path.join(larpDir, 'bin') : larpDir;
}

export const PROXY = 'xinput1_4.dll';
/** O nome que o VISE dá ao xinput1_4.dll que já estava na pasta, e que ele carrega em seguida. */
export const PROXY_ORIG = 'xinput1_4_orig.dll';
export const viseBeside = (exeDir: string): boolean => fs.existsSync(path.join(exeDir, 'vise_core.dll')) && fs.existsSync(path.join(exeDir, PROXY));

export function editionsPaths(larpDir: string) {
  const exeDir = editionsExeDir(larpDir);
  const modsDir = path.join(exeDir, 'mods');
  return {
    exeDir,
    modsDir,
    proxyDll: path.join(exeDir, viseBeside(exeDir) ? PROXY_ORIG : PROXY),
    durablesDll: path.join(modsDir, 'xstore-durables.dll'),
    durablesTxt: path.join(modsDir, 'durables.txt'),
    userEnv: path.join(larpDir, 'user.env'),
  };
}

/** Store IDs ativos (linhas sem comentário) de um durables.txt; 'extra' são os que não são Ultimate/Vintage. */
export function parseDurables(text: string): { active: string[]; extra: string[] } {
  const active: string[] = [];
  for (const raw of text.replace(/^﻿/, '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith(';')) continue;
    const id = line.split(/[\s;#]/)[0].toUpperCase();
    if (STORE_ID_RE.test(id) && !active.includes(id)) active.push(id);
  }
  return { active, extra: active.filter(id => id !== ULTIMATE_STORE_ID && id !== VINTAGE_STORE_ID) };
}

/** durables.txt que o VIceStation grava: cada pacote ligado entra ativo; desligado fica comentado. */
export function renderDurables(choice: EditionsChoice, extraIds: string[] = []): string {
  const pack = (name: string, id: string, on: boolean) => [`# ${name}`, on ? id : `# ${id}`];
  const lines = [
    '# VIceStation: Xbox edition packs enabled for this install.',
    '# LARP runs offline and cannot check a purchase, so the Store IDs below are',
    '# treated as owned by the xstore-durables module. Only enable packs you bought',
    '# on Xbox. Toggle them in VIceStation > My game; other IDs here are kept as-is.',
    '',
    ...pack('Ultimate Edition Upgrade', ULTIMATE_STORE_ID, choice.ultimate),
    ...pack('Vintage Vice City Pack', VINTAGE_STORE_ID, choice.vintage),
  ];
  const extras = [...new Set(extraIds.map(id => id.toUpperCase()).filter(id => STORE_ID_RE.test(id) && id !== ULTIMATE_STORE_ID && id !== VINTAGE_STORE_ID))];
  if (extras.length) lines.push('', '# Other Store IDs already in this file (kept as they were)', ...extras);
  return lines.join('\r\n') + '\r\n';
}

/** Comentário que acompanha o LARP_OWNED gravado pelo VIceStation (removido na regravação). */
const OWNED_COMMENT = '# VIceStation: Xbox edition packs treated as owned (offline LARP cannot check).';

/**
 * user.env com LARP_OWNED=<ids ativos> (builds do LARP com owned_ids()): as outras linhas são
 * preservadas; sem IDs ativos a linha sai. null = nada o que gravar (arquivo pode ser apagado).
 */
export function mergeUserEnv(text: string | null, ids: string[]): string | null {
  const eol = text && /\r\n/.test(text) ? '\r\n' : '\n';
  const kept = (text ?? '')
    .replace(/^﻿/, '')
    .split(/\r?\n/)
    .filter(line => !/^\s*LARP_OWNED\s*=/.test(line) && line.trim() !== OWNED_COMMENT);
  while (kept.length && !kept[kept.length - 1].trim()) kept.pop();
  if (ids.length) {
    if (kept.length && kept.some(l => l.trim())) kept.push('');
    kept.push(OWNED_COMMENT);
    kept.push(`LARP_OWNED=${ids.join(',')}`);
  }
  const body = kept.join(eol).trim();
  return body ? kept.join(eol).replace(/\s+$/, '') + eol : null;
}

/** IDs que a escolha liga agora, na ordem Ultimate, Vintage. */
export function activeEditionIds(choice: EditionsChoice): string[] {
  return [choice.ultimate ? ULTIMATE_STORE_ID : null, choice.vintage ? VINTAGE_STORE_ID : null].filter((id): id is string => !!id);
}

async function writeAtomic(file: string, text: string): Promise<void> {
  await fsp.mkdir(path.dirname(file), { recursive: true });
  await fsp.writeFile(`${file}.tmp`, text, 'utf8');
  await fsp.rename(`${file}.tmp`, file);
}

async function readTextOrNull(file: string): Promise<string | null> {
  try {
    return await fsp.readFile(file, 'utf8');
  } catch {
    return null;
  }
}

/** Lê o estado dos pacotes na pasta do port (durables.txt, DLLs do desbloqueio) sem escrever nada. */
export function inspectEditions(dir: string | null, choice: EditionsChoice): EditionsState {
  const empty: EditionsState = { dir, choice, activeIds: [], extraIds: [], unlockerInstalled: false, hasProxyDll: false, hasDurablesDll: false, hasDurablesTxt: false };
  if (!dir) return empty;
  // VIctory Bogdy (BOGDY_OWNED), LARP More Better e Suspect ([addons] do .toml ou variável) Tequila (LARP_OWNED), Mandy e Darner: o próprio port aceita os pacotes na abertura; não há o que instalar na pasta.
  if (ownsEditions(dir)) return { ...empty, activeIds: activeEditionIds(choice), unlockerInstalled: true };
  const p = editionsPaths(dir);
  const parsed = fs.existsSync(p.durablesTxt) ? parseDurables(fs.readFileSync(p.durablesTxt, 'utf8')) : { active: [] as string[], extra: [] as string[] };
  const hasProxyDll = fs.existsSync(p.proxyDll);
  const hasDurablesDll = fs.existsSync(p.durablesDll);
  return {
    dir,
    choice,
    activeIds: parsed.active,
    extraIds: parsed.extra,
    unlockerInstalled: hasProxyDll && hasDurablesDll,
    hasProxyDll,
    hasDurablesDll,
    hasDurablesTxt: fs.existsSync(p.durablesTxt),
  };
}

/** Grava durables.txt + user.env conforme a escolha (preservando outros IDs do arquivo). Devolve o estado. */
export async function applyEditions(dir: string, choice: EditionsChoice): Promise<EditionsState> {
  if (ownsEditions(dir)) return inspectEditions(dir, choice);
  const p = editionsPaths(dir);
  const existing = await readTextOrNull(p.durablesTxt);
  const extra = existing ? parseDurables(existing).extra : [];
  await writeAtomic(p.durablesTxt, renderDurables(choice, extra));
  const envText = await readTextOrNull(p.userEnv);
  const merged = mergeUserEnv(envText, activeEditionIds(choice));
  if (merged === null) {
    if (envText !== null) await fsp.unlink(p.userEnv).catch(() => {});
  } else if (merged !== envText) {
    await writeAtomic(p.userEnv, merged);
  }
  log('info', `Edições do Xbox gravadas em ${dir}: ${choice.ultimate ? 'Ultimate' : 'sem Ultimate'}, ${choice.vintage ? 'Vintage' : 'sem Vintage'}.`);
  // No VODKA, o launcher oficial guarda os pacotes no launcher-config.json (ultimateEdition/
  // viceCityPack) e os passa por LARP_OWNED: espelhar para os dois lados concordarem.
  const port = larpPaths(dir).port;
  if (port === 'vodka' || port === 'vodka-rdna') {
    await syncVodkaLaunchOptions(dir, { ultimateEdition: choice.ultimate, viceCityPack: choice.vintage });
  } else if (port === 'clancy') {
    // O Clancy Launcher guarda os pacotes no launcher.ini (store_ultimate/store_vice_city): os dois lados concordam.
    await writeClancyIni(dir, { store_ultimate: choice.ultimate ? 'on' : 'off', store_vice_city: choice.vintage ? 'on' : 'off' }).catch(error => log('warn', 'launcher.ini do Clancy não atualizado:', error));
  }
  return inspectEditions(dir, choice);
}

/** As DLLs do desbloqueio que estão na pasta são exatamente as da versão fixada? */
export async function unlockerHashesOk(dir: string): Promise<boolean> {
  const p = editionsPaths(dir);
  try {
    return (await sha256File(p.proxyDll)).toLowerCase() === OTTER_PROXY_SHA256 && (await sha256File(p.durablesDll)).toLowerCase() === OTTER_DURABLES_SHA256;
  } catch {
    return false;
  }
}

function tarExe(): string {
  return path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe');
}

async function copyAtomic(src: string, target: string): Promise<void> {
  await fsp.mkdir(path.dirname(target), { recursive: true });
  const tmp = `${target}.vicestation-tmp`;
  await fsp.copyFile(src, tmp);
  await fsp.rename(tmp, target);
}

/**
 * Baixa o UE + VCC Otter Larp Unlocker v1.0.0, confere o SHA-256 do zip e de cada DLL e coloca
 * xinput1_4.dll ao lado do executável e xstore-durables.dll em mods\. Se as duas DLLs já forem
 * as da versão fixada, nada é baixado. Gancho de teste: VICE_STATION_TEST_OTTER_ZIP lê o zip local.
 */
export async function installUnlocker(dir: string): Promise<void> {
  if (ownsEditions(dir)) return;
  const p = editionsPaths(dir);
  if (await unlockerHashesOk(dir)) {
    log('info', 'Desbloqueio de edições (Otter) já está na pasta com os SHA-256 esperados.');
    return;
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const tmp = path.join(os.tmpdir(), `vice-station-editions-${stamp}`);
  await fsp.mkdir(tmp, { recursive: true });
  try {
    const zipFile = path.join(tmp, 'unlocker.zip');
    const testZip = process.env.VICE_STATION_TEST_OTTER_ZIP || '';
    if (testZip) {
      await fsp.copyFile(testZip, zipFile);
    } else {
      const res = await fetch(OTTER_ZIP_URL, { headers: { 'User-Agent': USER_AGENT }, redirect: 'follow', signal: AbortSignal.timeout(120000) });
      if (!res.ok || !res.body) throw new Error(T('Falha no download do desbloqueio de edições: o servidor respondeu {v0}.', { v0: res.status }));
      const buf = Buffer.from(await res.arrayBuffer());
      const digest = createHash('sha256').update(buf).digest('hex');
      if (digest !== OTTER_ZIP_SHA256) throw new Error(T('O download do desbloqueio de edições não confere (SHA-256). Nada foi instalado.'));
      await fsp.writeFile(zipFile, buf);
    }
    const extractDir = path.join(tmp, 'extract');
    await fsp.mkdir(extractDir, { recursive: true });
    await execFileAsync(tarExe(), ['-xf', zipFile, '-C', extractDir], { windowsHide: true, timeout: 120000 });
    const proxySrc = path.join(extractDir, 'xinput1_4.dll');
    const durablesSrc = path.join(extractDir, 'xstore-durables.dll');
    const [proxyHash, durablesHash] = await Promise.all([sha256File(proxySrc), sha256File(durablesSrc)]);
    if (proxyHash.toLowerCase() !== OTTER_PROXY_SHA256 || durablesHash.toLowerCase() !== OTTER_DURABLES_SHA256) {
      throw new Error(T('Um dos arquivos do desbloqueio de edições não confere (SHA-256). Nada foi instalado.'));
    }
    try {
      await copyAtomic(proxySrc, p.proxyDll);
      await copyAtomic(durablesSrc, p.durablesDll);
    } catch (error) {
      throw new Error(T('Não foi possível gravar os arquivos do desbloqueio na pasta do port. Feche o jogo e tente de novo ({v0}).', { v0: error instanceof Error ? error.message : String(error) }));
    }
    log('info', `Desbloqueio de edições (Otter ${OTTER_RELEASE_TAG}) instalado em ${p.exeDir}.`);
  } finally {
    await fsp.rm(tmp, { recursive: true, force: true }).catch(() => {});
  }
}

/** Remove as duas DLLs do desbloqueio desta pasta (o durables.txt fica, mas sem o módulo ele não faz nada). */
export async function removeUnlocker(dir: string): Promise<void> {
  const p = editionsPaths(dir);
  for (const file of [p.proxyDll, p.durablesDll]) {
    await fsp.unlink(file).catch(() => {});
  }
  log('info', `Desbloqueio de edições removido de ${p.exeDir} (durables.txt mantido).`);
}

/**
 * Antes de jogar: regrava durables.txt/user.env se a escolha pede (inclusive depois de o port ser
 * atualizado numa pasta nova) e, com algum pacote ligado e o desbloqueio faltando, tenta
 * instalá-lo. Falha não impede o jogo: volta no aviso para a interface mostrar.
 */
export async function ensureEditions(dir: string, choice: EditionsChoice): Promise<{ note: string | null }> {
  if (ownsEditions(dir)) return { note: null };
  const state = inspectEditions(dir, choice);
  const anyOn = choice.ultimate || choice.vintage;
  if (!anyOn && !state.hasDurablesTxt && !state.unlockerInstalled) return { note: null };
  await applyEditions(dir, choice);
  if (!anyOn) return { note: null };
  const now = inspectEditions(dir, choice);
  if (now.unlockerInstalled) return { note: null };
  try {
    await installUnlocker(dir);
    return { note: null };
  } catch (error) {
    log('warn', 'Não foi possível completar o desbloqueio de edições antes de jogar:', error);
    return { note: T('Os pacotes de edição estão ligados, mas o desbloqueio não está completo nesta pasta do port: abra Meu jogo e use "Instalar desbloqueio de edições".') };
  }
}
