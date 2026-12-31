/**
 * Clancy (github.com/ka1qux/clancy-larp): compatibilidade derivada do LARP, um pacote só para AMD, NVIDIA e
 * Intel Arc. O VIceStation assume o papel do "Clancy Launcher.exe" (apps/clancy-launcher, v1.9.0):
 *
 *   bin\clancy.exe run "<jogo>\game_scarlett_master.exe" --execute --console series-x|series-s [--stream-budget N]
 *   cwd = pasta do Clancy; stdout → logs\play-out.log, stderr → logs\play.log; sem janela de console
 *   CLANCY_GAME_DIR, CLANCY_DATA_DIR (<pasta>\data), CLANCY_CACHE_DIR (<pasta>\cache ou o cache_dir escolhido),
 *   CLANCY_SHADER_REPLACE (bin\shader-replace), CLANCY_FSR_PATH (bin\fsr), CLANCY_DLSS_PATH (bin\dlss) ...
 *   As variáveis CLANCY_* herdadas do sistema são tiradas, como o launcher faz (play.rs › launch).
 *
 * Componentes de terceiros (deps.rs): o pacote não traz. Cada um vem da fonte oficial, com o SHA-256 fixo
 * conferido e a assinatura digital do fabricante verificada pelo Windows antes de ficar na pasta:
 *   bin\D3D12\  D3D12Core.dll, d3d12SDKLayers.dll — Agility SDK (nuget.org, Microsoft.Direct3D.D3D12)  obrigatório
 *   bin\fsr\    FidelityFX SDK v2.4.0 signedbin (GitHub da AMD)                                       recomendado
 *   bin\dlss\   DLSS v310.9.16 (GitHub da NVIDIA), só com placa NVIDIA                                 recomendado
 *
 * As escolhas do Clancy Launcher ficam no launcher.ini ao lado dele (settings.rs: "chave = valor", mesmas
 * chaves e padrões). O VIceStation lê e grava esse mesmo arquivo: abrir o Clancy Launcher à parte mostra as
 * mesmas escolhas, e o contrário também.
 */
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type { ClancyLaunchOptions, PortComponent, Profile } from '../shared/types';
import { readGameSettings } from './game-settings';
import { larpPaths } from './larp';
import { log } from './logger';
import { fetchToFile } from './net-download';
import { T } from './i18n';

const execFileAsync = promisify(execFile);

/** Versão do Agility SDK que o pacote pede (bin\D3D12\WHAT-GOES-HERE.txt); a do Clancy 1.9.0 quando o texto não diz. */
const AGILITY_DEFAULT = '1.620.2';
/** SHA-256 conhecidos (deps.rs do Clancy 1.9.0). Versão nova sem hash aqui: vale a assinatura da Microsoft. */
const AGILITY_KNOWN: Record<string, { pkg: string; files: Record<string, string> }> = {
  '1.620.2': {
    pkg: '70489669C2BBEAF318B62D72B0AC3E753D521387BFC848C9763791C4E920BFCC',
    files: {
      'D3D12Core.dll': '70A6D47D335B4A15180544C01A35B84474522A369DC582D85FE057313A3AEAA0',
      'd3d12SDKLayers.dll': '3140822F550003D322B0A0681E0C40AF7364C561296A1D7EEB96B3258C9CD32D',
    },
  },
};
export const FSR_BASE = 'https://raw.githubusercontent.com/GPUOpen-LibrariesAndSDKs/FidelityFX-SDK/v2.4.0/Kits/FidelityFX/signedbin/';
export const FSR_FILES: Record<string, string> = {
  'amd_fidelityfx_loader_dx12.dll': 'E2191D3C0828BE45EB8AFFD4E3EC0378F2293ADC345B772A7170EDCF3B021ECB',
  'amd_fidelityfx_upscaler_dx12.dll': 'AAD4FCCCCB29084A655F9A4F9F613BD22C8C03FB4A0F8840148CC6543B4CCACE',
  'amd_fidelityfx_framegeneration_dx12.dll': 'E6843252F58B0341A0D80F6A20BC0D840643EE95BC48C22CAC08745344577BB6',
};
export const DLSS_BASE = 'https://raw.githubusercontent.com/NVIDIA/DLSS/v310.9.16/lib/Windows_x86_64/rel/';
export const DLSS_FILES: Record<string, string> = {
  'nvngx_dlss.dll': 'D00B5B0AB29C3CA101B70C3A5ECB3A01B7EF33766A3383A28A18623083E6123E',
  'nvngx_dlssg.dll': '8D59D49B36410DD6B62FEF2503A5871D347415BD85D943FA0848563A95DD50C7',
  'nvngx_dlssd.dll': 'B49435AE346F227FEAFE7BBE937D88277EA0EE7323975EC06488F377FDB46CEE',
};

export type ClancyComponent = 'D3D12' | 'FSR' | 'DLSS';

/** Arquivo que mostra que cada componente está na pasta. */
function marker(dir: string, c: ClancyComponent): string {
  const bin = path.join(dir, 'bin');
  if (c === 'D3D12') return path.join(bin, 'D3D12', 'D3D12Core.dll');
  if (c === 'FSR') return path.join(bin, 'fsr', 'amd_fidelityfx_loader_dx12.dll');
  return path.join(bin, 'dlss', 'nvngx_dlss.dll');
}

/** Componentes do Clancy neste PC: D3D12 (obrigatório), FSR e, com NVIDIA, DLSS (opcionais). */
export function clancyComponents(dir: string, nvidia: boolean): PortComponent[] {
  const list: ClancyComponent[] = ['D3D12', 'FSR', ...(nvidia ? (['DLSS'] as const) : [])];
  return list.map(id => ({ id, ok: fs.existsSync(marker(dir, id)), optional: id !== 'D3D12' }));
}

export function agilityVersion(dir: string): string {
  try {
    const text = fs.readFileSync(path.join(dir, 'bin', 'D3D12', 'WHAT-GOES-HERE.txt'), 'utf8');
    return /Microsoft\.Direct3D\.D3D12[^\d]{0,40}(\d+\.\d+\.\d+)/i.exec(text)?.[1] ?? /\b(1\.\d{3}\.\d+)\b/.exec(text)?.[1] ?? AGILITY_DEFAULT;
  } catch {
    return AGILITY_DEFAULT;
  }
}

export async function download(url: string, to: string, signal?: AbortSignal): Promise<string> {
  await fetchToFile(url, to, { signal: signal ?? AbortSignal.timeout(10 * 60000) });
  return sha256Of(to);
}

export async function sha256Of(file: string): Promise<string> {
  const hash = createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk as Buffer);
  return hash.digest('hex').toUpperCase();
}

/** Assinatura Authenticode válida e de quem (o Windows confere a cadeia). Só no Windows. */
async function signers(files: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (process.platform !== 'win32' || !files.length) return out;
  const q = (v: string) => `'${v.replace(/'/g, "''")}'`;
  const script = `${files.map(q).join(',')} | ForEach-Object { $s = Get-AuthenticodeSignature -LiteralPath $_; "$($_)|$($s.Status)|$($s.SignerCertificate.Subject)" }`;
  const { stdout } = await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true, timeout: 60000, maxBuffer: 4 * 1024 * 1024 });
  for (const line of stdout.split(/\r?\n/)) {
    const [file, status, subject] = line.split('|');
    if (file && status === 'Valid') out.set(path.resolve(file).toLowerCase(), subject ?? '');
  }
  return out;
}

export async function requireSigned(files: string[], who: string): Promise<void> {
  if (process.env.VICE_STATION_TEST_CLANCY_SKIP_SIGNATURE === '1') return;
  const ok = await signers(files);
  for (const f of files) {
    const subject = ok.get(path.resolve(f).toLowerCase());
    if (subject === undefined || !subject.includes(who)) {
      for (const g of files) await fsp.rm(g, { force: true });
      throw new Error(T('{v0} não tem a assinatura digital de {v1}; nada foi mantido.', { v0: path.basename(f), v1: who }));
    }
  }
}

export function tarExe(): string {
  return path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe');
}

async function installAgility(dir: string, temp: string, signal?: AbortSignal): Promise<void> {
  const version = agilityVersion(dir);
  const known = AGILITY_KNOWN[version];
  const target = path.join(dir, 'bin', 'D3D12');
  await fsp.mkdir(target, { recursive: true });
  const pkg = path.join(temp, `Microsoft.Direct3D.D3D12.${version}.nupkg`);
  const got = await download(`https://www.nuget.org/api/v2/package/Microsoft.Direct3D.D3D12/${version}`, pkg, signal);
  if (known && got !== known.pkg) throw new Error(T('O arquivo baixado está corrompido: o SHA-256 não confere com o publicado. Nada foi instalado.'));
  const x = path.join(temp, 'agility');
  await fsp.mkdir(x, { recursive: true });
  const members = ['D3D12Core.dll', 'd3d12SDKLayers.dll'].map(n => `build/native/bin/x64/${n}`);
  await execFileAsync(tarExe(), ['-xf', pkg, '-C', x, ...members], { windowsHide: true, timeout: 120000 });
  const placed: string[] = [];
  for (const n of ['D3D12Core.dll', 'd3d12SDKLayers.dll']) {
    const from = path.join(x, 'build', 'native', 'bin', 'x64', n);
    if (!fs.existsSync(from)) throw new Error(T('{v0} não está no pacote do Agility SDK.', { v0: n }));
    if (known && (await sha256Of(from)) !== known.files[n]) throw new Error(T('O arquivo baixado está corrompido: o SHA-256 não confere com o publicado. Nada foi instalado.'));
    const to = path.join(target, n);
    await fsp.copyFile(from, to);
    placed.push(to);
  }
  await requireSigned(placed, 'Microsoft Corporation');
  log('info', `Clancy: Agility SDK ${version} instalado em ${target} (assinado pela Microsoft${known ? ', SHA-256 conferido' : ''}).`);
}

/** Baixa cada arquivo da fonte oficial para a pasta, com SHA-256 fixo e assinatura do fabricante conferidos. */
export async function installSignedFiles(target: string, base: string, files: Record<string, string>, who: string, label: string, signal?: AbortSignal): Promise<void> {
  await fsp.mkdir(target, { recursive: true });
  const placed: string[] = [];
  for (const [name, sha] of Object.entries(files)) {
    const to = path.join(target, name);
    if (fs.existsSync(to) && (await sha256Of(to)) === sha) continue;
    const part = `${to}.part`;
    const got = await download(base + name, part, signal);
    if (got !== sha) {
      await fsp.rm(part, { force: true });
      throw new Error(T('O arquivo baixado está corrompido: o SHA-256 não confere com o publicado. Nada foi instalado.'));
    }
    await fsp.rename(part, to);
    placed.push(to);
  }
  await requireSigned(placed, who);
  log('info', `${label}: ${path.basename(target)} pronto em ${target} (${placed.length} arquivo(s) baixado(s), assinados por ${who}, SHA-256 conferido).`);
}

/**
 * Baixa o que falta: o Direct3D 12 é obrigatório (sem ele o clancy.exe não cria o dispositivo); FSR e DLSS são
 * recomendados e uma falha neles só vira aviso. `nvidia` decide o DLSS. Devolve os avisos.
 */
export async function installClancyRuntimes(dir: string, nvidia: boolean, signal?: AbortSignal): Promise<string[]> {
  if (process.env.VICE_STATION_TEST_CLANCY_RUNTIMES === 'skip') return [];
  const missing = clancyComponents(dir, nvidia).filter(c => !c.ok).map(c => c.id as ClancyComponent);
  if (!missing.length) return [];
  log('info', `Clancy: baixando componentes (${missing.join(', ')}) para ${dir}`);
  const temp = await fsp.mkdtemp(path.join(os.tmpdir(), 'vicestation-clancy-'));
  const notes: string[] = [];
  try {
    if (missing.includes('D3D12')) {
      try {
        await installAgility(dir, temp, signal);
      } catch (error) {
        if (signal?.aborted) throw error;
        log('error', 'Clancy: Agility SDK não instalado:', error);
        throw new Error(T('Não foi possível baixar o Direct3D 12 (Agility SDK) do Clancy: {v0}', { v0: error instanceof Error ? error.message : String(error) }));
      }
    }
    const optional: Array<[ClancyComponent, () => Promise<void>]> = [
      ['FSR', () => installSignedFiles(path.join(dir, 'bin', 'fsr'), FSR_BASE, FSR_FILES, 'Advanced Micro Devices', 'Clancy', signal)],
      ['DLSS', () => installSignedFiles(path.join(dir, 'bin', 'dlss'), DLSS_BASE, DLSS_FILES, 'NVIDIA Corporation', 'Clancy', signal)],
    ];
    for (const [id, run] of optional) {
      if (!missing.includes(id)) continue;
      try {
        await run();
      } catch (error) {
        if (signal?.aborted) throw error;
        log('warn', `Clancy: ${id} não instalado:`, error);
        notes.push(T('{v0} do Clancy não foi baixado ({v1}); o jogo abre sem ele.', { v0: id, v1: error instanceof Error ? error.message : String(error) }));
      }
    }
  } finally {
    await fsp.rm(temp, { recursive: true, force: true }).catch(() => {});
  }
  return notes;
}

// ---------------- launcher.ini ----------------

/** Padrões do Clancy Launcher 1.9.0 (settings.rs › DEFAULTS) para as chaves que o VIceStation usa. */
export const CLANCY_DEFAULTS: Record<string, string> = {
  game_dir: '',
  engine: '',
  console: 'series-x',
  skip_intro: 'off',
  window_mode: 'borderless',
  monitor: 'primary',
  screen_size: 'on',
  frame_rate: '60',
  stream_budget: 'default',
  fsr_version: 'newest',
  audio_lock: 'auto',
  weather_fix: 'off',
  cache_dir: '',
  rt_omm: 'on',
  metrics: 'off',
  pipelines_all: 'off',
  even_pacing: 'off',
  priority: 'on',
  mmcss: 'on',
  mods: 'on',
  store_ultimate: 'off',
  store_vice_city: 'off',
  store_owned: '',
  extra: '',
};

/** Lê o launcher.ini como o Clancy Launcher: "chave = valor", chaves em minúsculas e _, a última vence. */
export function parseClancyIni(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/^\uFEFF/, '');
    const eq = line.indexOf('=');
    if (eq < 0) continue;
    const key = line.slice(0, eq).trim();
    if (!key || !/^[a-z_]+$/.test(key)) continue;
    out[key] = line.slice(eq + 1).trim();
  }
  return out;
}

/** Troca os valores de chaves existentes e acrescenta as que faltam; mantém o resto do arquivo como está. */
export function applyClancyIni(text: string, values: Record<string, string>): string {
  const eol = text.includes('\r\n') || !text ? '\r\n' : '\n';
  const pending = new Map(Object.entries(values));
  const lines = text ? text.split(/\r?\n/) : ['; Clancy launcher settings (written by the Clancy launcher)'];
  if (lines.length && lines[lines.length - 1] === '') lines.pop();
  const out = lines.map(line => {
    const eq = line.indexOf('=');
    if (eq < 0) return line;
    const key = line.slice(0, eq).trim().replace(/^\uFEFF/, '');
    if (!pending.has(key)) return line;
    const v = pending.get(key)!;
    pending.delete(key);
    return `${key} = ${v}`;
  });
  for (const [k, v] of pending) out.push(`${k} = ${v}`);
  return out.join(eol) + eol;
}

export function readClancyIni(dir: string): Record<string, string> {
  try {
    return { ...CLANCY_DEFAULTS, ...parseClancyIni(fs.readFileSync(larpPaths(dir).clancyIni, 'utf8')) };
  } catch {
    return { ...CLANCY_DEFAULTS };
  }
}

export async function writeClancyIni(dir: string, values: Record<string, string>): Promise<void> {
  const file = larpPaths(dir).clancyIni;
  let text = '';
  try {
    text = await fsp.readFile(file, 'utf8');
  } catch {
    /* ainda não existe: o Clancy Launcher completa as outras chaves com os padrões dele */
  }
  const next = applyClancyIni(text, values);
  if (next === text) return;
  await fsp.writeFile(`${file}.tmp`, next, 'utf8');
  await fsp.rename(`${file}.tmp`, file);
}

const on = (v: string | undefined) => v === 'on';

export function readClancyLaunch(dir: string): ClancyLaunchOptions {
  const s = readClancyIni(dir);
  const budget = Number(s.stream_budget);
  return {
    windowMode: s.window_mode === 'fullscreen' ? 'fullscreen' : 'borderless',
    screenSize: on(s.screen_size),
    weatherFix: on(s.weather_fix),
    rtOmm: on(s.rt_omm),
    priority: on(s.priority),
    mmcss: on(s.mmcss),
    mods: on(s.mods),
    evenPacing: on(s.even_pacing),
    pipelinesAll: on(s.pipelines_all),
    metrics: on(s.metrics),
    audioLock: s.audio_lock === 'on' || s.audio_lock === 'off' ? s.audio_lock : 'auto',
    streamBudget: Number.isInteger(budget) && budget >= 2000 && budget <= 16000 ? budget : null,
    fsrVersion: s.fsr_version === '3.1' ? '3.1' : 'newest',
    extra: s.extra ?? '',
  };
}

/** Confere e converte um pedido da tela para as chaves do launcher.ini (só o que veio no pedido). */
export function clancyPatchToIni(patch: Partial<ClancyLaunchOptions>): Record<string, string> {
  const out: Record<string, string> = {};
  const flag = (key: keyof ClancyLaunchOptions, ini: string) => {
    if (patch[key] === undefined) return;
    if (typeof patch[key] !== 'boolean') throw new Error(T('Valor inválido para {v0}.', { v0: key }));
    out[ini] = patch[key] ? 'on' : 'off';
  };
  flag('screenSize', 'screen_size');
  flag('weatherFix', 'weather_fix');
  flag('rtOmm', 'rt_omm');
  flag('priority', 'priority');
  flag('mmcss', 'mmcss');
  flag('mods', 'mods');
  flag('evenPacing', 'even_pacing');
  flag('pipelinesAll', 'pipelines_all');
  flag('metrics', 'metrics');
  if (patch.windowMode !== undefined) {
    if (patch.windowMode !== 'borderless' && patch.windowMode !== 'fullscreen') throw new Error(T('Valor inválido para {v0}.', { v0: 'windowMode' }));
    out.window_mode = patch.windowMode;
  }
  if (patch.audioLock !== undefined) {
    if (!['auto', 'on', 'off'].includes(patch.audioLock)) throw new Error(T('Valor inválido para {v0}.', { v0: 'audioLock' }));
    out.audio_lock = patch.audioLock;
  }
  if (patch.fsrVersion !== undefined) {
    if (patch.fsrVersion !== 'newest' && patch.fsrVersion !== '3.1') throw new Error(T('Valor inválido para {v0}.', { v0: 'fsrVersion' }));
    out.fsr_version = patch.fsrVersion;
  }
  if (patch.streamBudget !== undefined) {
    const b = patch.streamBudget;
    if (b !== null && !(Number.isInteger(b) && b >= 2000 && b <= 16000)) throw new Error(T('O orçamento de streaming do Clancy vai de 2000 a 16000 MB.'));
    out.stream_budget = b === null ? 'default' : String(b);
  }
  if (patch.extra !== undefined) {
    if (typeof patch.extra !== 'string' || patch.extra.length > 2000 || /[\r\n]/.test(patch.extra)) throw new Error(T('Valor inválido para {v0}.', { v0: 'extra' }));
    out.extra = patch.extra.trim();
  }
  return out;
}

// ---------------- abertura ----------------

const GAME_EXE = 'game_scarlett_master.exe';
function gameExeIn(gameDir: string): string {
  for (const name of [GAME_EXE, 'Game_Scarlett_Master.exe']) if (fs.existsSync(path.join(gameDir, name))) return path.join(gameDir, name);
  return path.join(gameDir, GAME_EXE);
}

/** Store IDs dos pacotes de edição (os mesmos do Clancy Launcher e do VODKA). */
const STORE_ULTIMATE = '9PN4LLBR8RCH';
const STORE_VICE_CITY = '9PLVSSH8849X';

/** Tamanhos que o menu do jogo já tem: os outros vão por CLANCY_RESOLUTION (system.rs › RES_SIZES). */
const CLANCY_RES_SIZES = ['3840x2160', '2560x1440', '1920x1080', '1664x936', '1600x900', '1280x720', '5120x2160', '3840x1600', '3440x1440', '2560x1080', '5120x1440', '3840x1080'];

/** CLANCY_RESOLUTION para uma escolha de resolução (play.rs › resolution_variable); "monitor" usa a tela escolhida. */
export function clancyResolutionVariable(choice: string | undefined, monitor: string | undefined): string | null {
  const c = (choice ?? '').trim();
  if (!c || c === 'default') return null;
  let size: string | null = c;
  if (c === 'monitor') {
    size = null;
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { screen } = require('electron') as typeof import('electron');
      const displays = screen?.getAllDisplays?.() ?? [];
      const want = (monitor ?? 'primary').trim();
      const primary = screen.getPrimaryDisplay();
      const d = want && want !== 'primary' ? (displays.find(x => x.label && x.label.toLowerCase() === want.toLowerCase()) ?? primary) : primary;
      const w = Math.round(d.size.width * d.scaleFactor);
      const h = Math.round(d.size.height * d.scaleFactor);
      if (w > 0 && h > 0 && w % 2 === 0 && h % 2 === 0) size = `${w}x${h}`;
    } catch {
      /* fora do Electron (testes): sem a tela, fica o tamanho do jogo */
    }
  }
  if (!size || !/^\d+x\d+$/.test(size) || CLANCY_RES_SIZES.includes(size)) return null;
  return size;
}

/** Comando e ambiente para abrir o jogo pelo Clancy, como o Clancy Launcher monta (play.rs › environment/arguments). */
export function clancyCommand(
  dir: string,
  gameDir: string,
  profile: Profile,
  env: NodeJS.ProcessEnv = process.env,
  skipIntro = true,
  ownedIds: string[] = [],
): { exe: string; args: string[]; env: NodeJS.ProcessEnv } {
  const p = larpPaths(dir);
  const s = readClancyIni(dir);
  const out: NodeJS.ProcessEnv = {};
  // As CLANCY_* do sistema não passam: só o que o launcher define.
  for (const [k, v] of Object.entries(env)) if (!k.toUpperCase().startsWith('CLANCY_')) out[k] = v;
  const set = (k: string, v: string) => {
    for (const key of Object.keys(out)) if (key.toUpperCase() === k) delete out[key];
    out[k] = v;
  };
  const bin = path.join(dir, 'bin');
  const data = path.join(dir, 'data');
  const cacheChoice = (s.cache_dir ?? '').trim().replace(/\\+$/, '');
  const cache = cacheChoice ? cacheChoice : path.join(dir, 'cache');
  for (const d of [data, cache, p.logsDir]) fs.mkdirSync(d, { recursive: true });
  set('CLANCY_GAME_DIR', gameDir);
  set('CLANCY_DATA_DIR', data);
  set('CLANCY_CACHE_DIR', cache);
  if (fs.existsSync(p.shaderReplace)) set('CLANCY_SHADER_REPLACE', p.shaderReplace);
  if (skipIntro) set('CLANCY_SKIP_INTRO', '1');
  if (s.window_mode === 'fullscreen') set('CLANCY_DISPLAY_MODE', 'fullscreen');
  if (on(s.screen_size)) set('CLANCY_DISPLAY_SIZE', 'host');
  if (fs.existsSync(path.join(bin, 'dlss', 'nvngx_dlss.dll'))) set('CLANCY_DLSS_PATH', path.join(bin, 'dlss'));
  if (s.monitor && s.monitor !== 'primary') set('CLANCY_MONITOR', s.monitor);
  if (fs.existsSync(path.join(bin, 'fsr', 'amd_fidelityfx_loader_dx12.dll'))) {
    set('CLANCY_FSR_PATH', path.join(bin, 'fsr'));
    if (s.fsr_version === '3.1') set('CLANCY_FSR_VERSION', '3');
  }
  // O que o Clancy 1.10 passa e o VIceStation não passava (play.rs › environment): XeSS FG, resolução fora da
  // lista do jogo, anisotropia, distância de texturas, SDL3, DLSS antigo, teclado nativo (TrueKeys) e espera de
  // pipelines. Sem elas o jogo abria diferente do launcher do Clancy com os mesmos ajustes.
  const xess = ({ 'xess 2x': '2', 'xess 3x': '3', 'xess 4x': '4' } as Record<string, string>)[s.frame_generation ?? ''];
  if (xess && ['libxess_fg.dll', 'libxell.dll'].every(f => fs.existsSync(path.join(bin, 'xess', f)))) {
    set('CLANCY_XESS_FG', xess);
    set('CLANCY_XESS_PATH', path.join(bin, 'xess'));
  }
  const size = clancyResolutionVariable(s.resolution, s.monitor);
  if (size) set('CLANCY_RESOLUTION', size);
  if (on(s.anisotropy)) set('CLANCY_ANISOTROPY', '16');
  if (on(s.amd_texture_distance)) set('CLANCY_AMD_TEXTURE_DISTANCE', '1');
  if (s.audio_lock === 'on') set('CLANCY_AUDIO_LOCK', '1');
  else if (s.audio_lock === 'off') set('CLANCY_AUDIO_LOCK', '0');
  // Uma variável vence o settings.ini do port: o que foi escolhido nos Ajustes do jogo não pode ser anulado por ela.
  let chosen: Record<string, string> = {};
  try {
    chosen = readGameSettings(dir, null).values;
  } catch {
    /* sem settings.ini */
  }
  const isChosen = (key: string) => !!chosen[key] && chosen[key] !== 'default';
  if (on(s.weather_fix) && !isChosen('weather_fix')) set('CLANCY_WEATHER_FIX', '1');
  if (!on(s.rt_omm)) set('CLANCY_RT_OMM', '0');
  // Taxa de quadros fora dos degraus do menu (30/40/60): só por variável.
  const rate = Number.parseInt(s.frame_rate, 10);
  if (Number.isInteger(rate) && rate > 0 && ![30, 40, 60].includes(rate) && !isChosen('frame_rate')) set('CLANCY_FRAME_RATE', String(rate));
  if (on(s.sdl_pads) && fs.existsSync(path.join(bin, 'sdl', 'SDL3.dll'))) set('CLANCY_SDL_PATH', path.join(bin, 'sdl'));
  const dlssVersion = (s.dlss_version ?? 'newest').trim();
  if (dlssVersion && dlssVersion !== 'newest' && fs.existsSync(path.join(bin, `dlss-${dlssVersion}`, 'nvngx_dlss.dll'))) {
    set('CLANCY_DLSS_PATH', path.join(bin, `dlss-${dlssVersion}`));
    if (dlssVersion.startsWith('3.')) set('CLANCY_DLSS_PRESET', '0');
  }
  if (on(s.native_keys) && ['amd_fidelityfx_loader_xbox_original.dll', 'amd_fidelityfx_loader_xbox.dll', 'truekeys.ini'].every(f => fs.existsSync(path.join(gameDir, f))))
    set('CLANCY_CONTROLS', 'pad');
  if (on(s.even_pacing)) set('CLANCY_EVEN_PACING', '1');
  if (on(s.metrics)) set('CLANCY_METRICS', path.join(p.logsDir, `metrics-${new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15)}.csv`));
  if (on(s.pipelines_all)) set('CLANCY_PIPELINES_ALL', '1');
  if (on(s.priority)) set('CLANCY_PRIORITY', 'above_normal');
  if (on(s.mmcss)) set('CLANCY_MMCSS', '1');
  if (s.pipeline_wait && s.pipeline_wait !== 'off') set('CLANCY_PIPELINE_WAIT_MS', s.pipeline_wait);
  if (!on(s.mods)) set('CLANCY_NO_MODS', '1');
  // Edições: as do VIceStation (parâmetro) unidas às do launcher.ini.
  const owned = [
    ...ownedIds,
    ...(on(s.store_ultimate) ? [STORE_ULTIMATE] : []),
    ...(on(s.store_vice_city) ? [STORE_VICE_CITY] : []),
    ...(s.store_owned ?? '').split(',').map(x => x.trim()).filter(Boolean),
  ];
  const ownedUnique = [...new Set(owned)];
  if (ownedUnique.length) set('CLANCY_OWNED', ownedUnique.join(','));
  // Variáveis extras (as últimas vencem), só nomes CLANCY_[A-Z0-9_]+.
  for (const piece of (s.extra ?? '').split(';')) {
    const eq = piece.indexOf('=');
    if (eq < 0) continue;
    const name = piece.slice(0, eq).trim();
    if (name.length > 7 && /^CLANCY_[A-Za-z0-9_]+$/i.test(name)) set(name.toUpperCase(), piece.slice(eq + 1).trim());
  }
  const args = ['run', gameExeIn(gameDir), '--execute', '--console', profile === 'series-s' ? 'series-s' : 'series-x'];
  const budget = Number(s.stream_budget);
  if (Number.isInteger(budget) && budget >= 2000 && budget <= 16000) args.push('--stream-budget', String(budget));
  return { exe: p.clancyExe, args, env: out };
}

/** Grava a pasta do jogo onde o Clancy procura: launcher.ini (game_dir) e game-dir.txt (UTF-8 sem BOM, como os .bat dele). */
export async function configureClancyGameDir(dir: string, gameDir: string): Promise<void> {
  await fsp.writeFile(larpPaths(dir).gameDirTxt, `${gameDir}\r\n`, 'utf8');
  await writeClancyIni(dir, { game_dir: gameDir });
}

/** "clancy.exe nv-profile --mb N": perfil do driver NVIDIA (shader heap). Precisa de administrador. */
export function clancyNvProfileArgs(mb: number): string[] {
  return ['nv-profile', '--mb', String(mb === 1024 ? 1024 : 2048)];
}
