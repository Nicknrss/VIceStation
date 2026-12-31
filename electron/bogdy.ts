/**
 * VIctory Bogdy (victorybogdy.xyz/git/victory-bogdy/victory-bogdy): derivado do LARP, um pacote só, feito e testado em Radeon.
 * O VIceStation assume o papel do "VIctory-Bogdy-Launcher.exe" e dos scripts PLAY do pacote (v2.4.0), sem
 * depender do PowerShell 7 que eles pedem:
 *
 *   victory-amd.exe run "<jogo>\game_scarlett_master.exe" --execute --console series-x|series-s
 *                   [--stream-budget N] [--card-budget N] -- [-skipToIIS]
 *   cwd = pasta do port; stderr → logs\play.log, stdout → logs\play-out.log; sem janela de console
 *   BOGDY_GAME_DIR, BOGDY_DATA_DIR (<pasta>\data), BOGDY_CACHE_DIR (<pasta>\cache), BOGDY_FSR_PATH, BOGDY_DLSS_PATH
 *   As variáveis BOGDY_* e VICTORY_* herdadas do sistema são tiradas.
 *
 * Componentes: Direct3D 12, FSR, XeSS e SDL3 já vêm no pacote. Com placa NVIDIA, o VIceStation baixa o DLSS e o
 * Streamline (geração de quadros DLSS) da NVIDIA, com SHA-256 fixo e assinatura digital conferidos.
 *
 * O Visual C++ x64, que o victory-amd.exe usa, é instalado da Microsoft quando falta (o Windows pede administrador).
 *
 * Os ajustes do jogo ficam em data\7952987A\settings.ini (game-settings.ts). As poucas escolhas de abertura que
 * não são ajustes do jogo ficam em vicestation-bogdy.json, na pasta do port.
 *
 * V3.2 DELUXE (deluxe.json na raiz): outro motor, nativo, só para Radeon RX 6000 ou mais nova com Resizable BAR. Abre como
 * o scripts\\PLAY_AMD.ps1 dela: victory-amd.exe sem argumentos, tudo por variáveis (deluxeCommand). Ele prepara os
 * gráficos na primeira vez (uns 25 minutos), cria o jogo em native\\, abre-o e termina: o launcher.ts segue o segundo processo.
 * O script guarda tudo em %LOCALAPPDATA%\\VIctoryBogdy\\deluxe; aqui BOGDY_HOME e BOGDY_DATA_DIR são a pasta do port.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type { BogdyLaunchOptions, GpuVendor, PortComponent, Profile } from '../shared/types';
import { DLSS_BASE, DLSS_FILES, download, installSignedFiles, requireSigned, sha256Of, tarExe } from './clancy';
import { decodeText } from './controls';
import { BOGDY_PICKED_KEY, parseSettings, settingsFile } from './game-settings';
import { settingsByKeyFor } from '../shared/larp/port-settings';
import { T } from './i18n';
import { bogdyNative, isDeluxeDir, larpPaths } from './larp';
import { log } from './logger';
import { readVodkaBindings } from './vodka-bindings';

const execFileAsync = promisify(execFile);

/** O que a abertura precisa saber deste PC. */
export interface BogdyHost {
  vendor: GpuVendor | null;
  gpuName: string | null;
  vramGB: number | null;
  ramGB: number | null;
  logicalCores: number | null;
  /** Há placa integrada e dedicada: o port precisa saber qual usar. */
  hybrid: boolean;
  display: { width: number; height: number } | null;
}

export const NO_HOST: BogdyHost = { vendor: null, gpuName: null, vramGB: null, ramGB: null, logicalCores: null, hybrid: false, display: null };

// ---------------- componentes ----------------

const STREAMLINE_URL = 'https://github.com/NVIDIA-RTX/Streamline/releases/download/v2.14.16/streamline-sdk-v2.14.16.zip';
const STREAMLINE_FILES: Record<string, string> = {
  'sl.interposer.dll': 'B1D7395AEBD7B9722841D64DCF7433680020B6A8E421F851C16D5BA0C2182EDF',
  'sl.common.dll': '38EEA3B4209AFC455636EA372B5933D65FCC13BECEC6C84D101DCFC4D8648F75',
  'sl.dlss.dll': '18871EEA87C90345DA97D8109FAA81EA7D5840E8D99B51B55B0E46CFA177F84E',
  'sl.dlss_g.dll': '3ED9538DF724993BEA8A050195A6A78B9C8C8A566D5B05ADE477AAB3C390E90F',
  'sl.reflex.dll': '443577E869352436FF7EC8F4D9C90418D3E95368436CE219261E0F4F07A38122',
  'sl.pcl.dll': '5698C38E722318681F215C9FE68E45B9BEDD51378ACC699D8EEE26E961E57770',
};

/** Arquivos do próprio pacote que cada componente precisa. */
const BUNDLED: Array<[string, string, boolean]> = [
  ['D3D12', 'D3D12\\D3D12Core.dll', false],
  ['FSR', 'fsr\\amd_fidelityfx_loader_dx12.dll', true],
  ['XeSS', 'xess\\libxess.dll', true],
  ['SDL3', 'SDL3.dll', true],
];
const DOWNLOADED: Array<[string, string]> = [
  ['DLSS', 'dlss\\nvngx_dlss.dll'],
  ['Streamline', 'streamline\\sl.interposer.dll'],
];

const has = (dir: string, rel: string) => fs.existsSync(path.join(dir, ...rel.split('\\')));

export function bogdyComponents(dir: string, nvidia: boolean): PortComponent[] {
  return [
    ...BUNDLED.map(([id, rel, optional]) => ({ id, ok: has(dir, rel), optional })),
    ...(nvidia ? DOWNLOADED.map(([id, rel]) => ({ id, ok: has(dir, rel), optional: true })) : []),
  ];
}

async function installStreamline(dir: string, signal?: AbortSignal): Promise<void> {
  const temp = await fsp.mkdtemp(path.join(os.tmpdir(), 'vicestation-bogdy-'));
  try {
    const zip = path.join(temp, 'streamline.zip');
    await download(STREAMLINE_URL, zip, signal);
    const names = Object.keys(STREAMLINE_FILES);
    await execFileAsync(tarExe(), ['-xf', zip, '-C', temp, ...names.map(n => `bin/x64/${n}`)], { windowsHide: true, timeout: 120000 });
    const from = (n: string) => path.join(temp, 'bin', 'x64', n);
    for (const n of names) {
      if (!fs.existsSync(from(n)) || (await sha256Of(from(n))) !== STREAMLINE_FILES[n]) {
        throw new Error(T('O arquivo baixado está corrompido: o SHA-256 não confere com o publicado. Nada foi instalado.'));
      }
    }
    await requireSigned(names.map(from), 'NVIDIA Corporation');
    const target = path.join(dir, 'streamline');
    await fsp.mkdir(target, { recursive: true });
    for (const n of names) await fsp.copyFile(from(n), path.join(target, n));
    log('info', `VIctory Bogdy: Streamline pronto em ${target} (SHA-256 e assinatura conferidos).`);
  } finally {
    await fsp.rm(temp, { recursive: true, force: true }).catch(() => {});
  }
}

const VC_REDIST_URL = 'https://aka.ms/vs/17/release/vc_redist.x64.exe';
const VC_FILES = ['msvcp140.dll', 'vcruntime140.dll', 'vcruntime140_1.dll'];
/** Códigos do vc_redist que querem dizer "instalado": 0, 1638 (já há um mais novo) e 3010 (falta reiniciar). */
const VC_OK = [0, 1638, 3010];

/** Falta alguma biblioteca do Visual C++ x64, tanto na pasta do port quanto no Windows? */
export function vcRuntimeMissing(dir: string, system = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32')): boolean {
  const missingIn = (d: string) => VC_FILES.some(f => !fs.existsSync(path.join(d, f)));
  return missingIn(dir) && missingIn(system);
}

/**
 * Baixa o instalador da Microsoft e o executa como administrador. A assinatura é conferida com o arquivo aberto
 * só para leitura, até o fim da execução: ninguém o troca entre a conferência e o uso.
 */
async function installVcRuntime(signal?: AbortSignal): Promise<void> {
  const temp = await fsp.mkdtemp(path.join(os.tmpdir(), 'vicestation-vcredist-'));
  try {
    const exe = path.join(temp, 'vc_redist.x64.exe');
    await download(VC_REDIST_URL, exe, signal);
    const script = [
      "$ErrorActionPreference = 'Stop'",
      '$f = $env:VICESTATION_VCREDIST',
      "$lock = [IO.File]::Open($f, 'Open', 'Read', 'Read')",
      'try {',
      '  $s = Get-AuthenticodeSignature -LiteralPath $f',
      "  if ($s.Status -ne 'Valid' -or $s.SignerCertificate.Subject -notmatch '(^|, )O=Microsoft Corporation(,|$)') { exit 90001 }",
      "  try { $p = Start-Process -FilePath $f -ArgumentList '/install','/quiet','/norestart' -Verb RunAs -Wait -PassThru } catch { exit 1223 }",
      '  exit $p.ExitCode',
      '} finally { $lock.Dispose() }',
    ].join('\n');
    const code = await new Promise<number | string>(resolve => {
      execFile(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')],
        { windowsHide: true, timeout: 10 * 60000, env: { ...process.env, VICESTATION_VCREDIST: exe } },
        error => resolve(error ? (error.code ?? '?') : 0),
      );
    });
    if (code === 90001) throw new Error(T('{v0} não tem a assinatura digital de {v1}; nada foi mantido.', { v0: 'vc_redist.x64.exe', v1: 'Microsoft Corporation' }));
    if (code === 1223) throw new Error(T('A execução como administrador foi cancelada no aviso do Windows.'));
    if (!VC_OK.includes(code as number)) throw new Error(`vc_redist.x64.exe: ${code}`);
    log('info', `VIctory Bogdy: Visual C++ x64 instalado (código ${code}).`);
  } finally {
    await fsp.rm(temp, { recursive: true, force: true }).catch(() => {});
  }
}

/** Instala o que falta: o Visual C++ x64 e, com placa NVIDIA, DLSS e Streamline. Uma falha só vira aviso. */
export async function installBogdyRuntimes(dir: string, nvidia: boolean, signal?: AbortSignal): Promise<string[]> {
  if (process.env.VICE_STATION_TEST_BOGDY_RUNTIMES === 'skip') return [];
  const notes: string[] = [];
  if (vcRuntimeMissing(dir)) {
    try {
      await installVcRuntime(signal);
    } catch (error) {
      if (signal?.aborted) throw error;
      log('warn', 'VIctory Bogdy: Visual C++ não instalado:', error);
      notes.push(T('O Visual C++ x64 da Microsoft, que o VIctory Bogdy precisa para abrir, não foi instalado ({v0}). O VIceStation tenta de novo ao abrir o jogo.', { v0: error instanceof Error ? error.message : String(error) }));
    }
  }
  // O pacote nativo já traz o DLSS e o Streamline que usa.
  if (!nvidia || isDeluxeDir(dir)) return notes;
  for (const [id, rel] of DOWNLOADED) {
    if (has(dir, rel)) continue;
    try {
      if (id === 'DLSS') await installSignedFiles(path.join(dir, 'dlss'), DLSS_BASE, DLSS_FILES, 'NVIDIA Corporation', 'VIctory Bogdy', signal);
      else await installStreamline(dir, signal);
    } catch (error) {
      if (signal?.aborted) throw error;
      log('warn', `VIctory Bogdy: ${id} não instalado:`, error);
      notes.push(T('{v0} do VIctory Bogdy não foi baixado ({v1}); o jogo abre sem ele.', { v0: id, v1: error instanceof Error ? error.message : String(error) }));
    }
  }
  return notes;
}

// ---------------- escolhas de abertura ----------------

const DEFAULT_OPTIONS: BogdyLaunchOptions = { streamBudget: null, mods: true, amdTuning: true, extra: '' };
const optionsFile = (dir: string) => path.join(dir, 'vicestation-bogdy.json');
const EXTRA_VAR = /^((?:BOGDY|VICTORY)_[A-Z0-9_]+)\s*=\s*(.*)$/;

export function readBogdyLaunch(dir: string): BogdyLaunchOptions {
  try {
    const raw = JSON.parse(fs.readFileSync(optionsFile(dir), 'utf8')) as Partial<BogdyLaunchOptions>;
    return { ...DEFAULT_OPTIONS, ...validateBogdyPatch(raw) };
  } catch {
    return { ...DEFAULT_OPTIONS };
  }
}

export function validateBogdyPatch(patch: unknown): Partial<BogdyLaunchOptions> {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw new Error(T('Ajustes inválidos.'));
  const out: Partial<BogdyLaunchOptions> = {};
  for (const [k, v] of Object.entries(patch)) {
    if (k === 'streamBudget') {
      if (v !== null && (!Number.isInteger(v) || (v as number) < 2000 || (v as number) > 16000)) throw new Error(T('Valor inválido para {v0}.', { v0: k }));
      out.streamBudget = v as number | null;
    } else if (k === 'mods' || k === 'amdTuning') {
      if (typeof v !== 'boolean') throw new Error(T('Valor inválido para {v0}.', { v0: k }));
      out[k] = v;
    } else if (k === 'extra') {
      if (typeof v !== 'string' || v.length > 2000 || /[\r\n\0]/.test(v)) throw new Error(T('Valor inválido para {v0}.', { v0: k }));
      out.extra = v.trim();
    } else throw new Error(T('Ajuste desconhecido: {v0}.', { v0: k }));
  }
  return out;
}

export async function writeBogdyLaunch(dir: string, patch: unknown): Promise<BogdyLaunchOptions> {
  const next = { ...readBogdyLaunch(dir), ...validateBogdyPatch(patch) };
  const file = optionsFile(dir);
  await fsp.writeFile(`${file}.tmp`, JSON.stringify(next, null, 2) + '\n', 'utf8');
  await fsp.rename(`${file}.tmp`, file);
  return next;
}

// ---------------- primeira abertura ----------------

/** Radeon anteriores à RX 6000: sem ray tracing por hardware (scripts do pacote). */
const OLD_RADEON = /\bRX\s*(4\d0|5\d0|5\d{3})\b|\bVega\b|\bRadeon\s+VII\b|\bR[579]\s*\d{3}\b|\bHD\s*\d{4}\b/i;
const isOldRadeon = (h: BogdyHost) => h.vendor === 'AMD' && OLD_RADEON.test(h.gpuName ?? '');

/** Chaves que o padrão do pacote ajusta para Radeon; nas outras placas ficam como o jogo define. */
const AMD_ONLY = ['upscaler', 'upscaler_sharpening', 'fsr_version', 'frame_generator', 'ray_tracing', 'antilag2', 'reflex', 'directional_shadow_quality', 'local_shadow_quality', 'reflection_quality', 'tex_lod_scale_global'];
const SETTINGS_MARKER = 'victory-tested-settings-v23';

/** O settings.ini que o pacote usa na primeira abertura, acertado para esta placa e esta tela. */
export function firstSettings(text: string, host: BogdyHost): string {
  const set = (s: string, key: string, value: string) => s.replace(new RegExp(`^(\\s*${key}\\s*=\\s*)[^;#\\r\\n]*`, 'm'), `$1${value}`);
  let out = text;
  if (host.display && Math.min(host.display.width, host.display.height) <= 1080 && /^\s*resolution\s*=\s*2560x1440/m.test(out)) out = set(out, 'resolution', '1920x1080');
  if (host.vendor !== 'AMD') for (const key of AMD_ONLY) out = set(out, key, 'default');
  else if (isOldRadeon(host) && /^\s*frame_generator\s*=\s*xess/m.test(out)) out = set(out, 'frame_generator', 'fsr');
  return out;
}

/** Marca, ao lado do settings.ini, que ele é da DELUXE. */
const DELUXE_MARK = 'vicestation-deluxe-settings.txt';

/**
 * A DELUXE e a versão comum leem o mesmo settings.ini com opções diferentes. Ao trocar de uma para a outra, o da que
 * saiu fica guardado ao lado (settings-classic.ini ou settings-deluxe.ini) e volta com ela. Os saves são os mesmos.
 */
export function swapDeluxeSettings(dir: string): void {
  const deluxe = isDeluxeDir(dir);
  const file = settingsFile(dir);
  const at = (name: string) => path.join(path.dirname(file), name);
  if (deluxe === fs.existsSync(at(DELUXE_MARK))) return;
  const [keep, back] = deluxe ? [at('settings-classic.ini'), at('settings-deluxe.ini')] : [at('settings-deluxe.ini'), at('settings-classic.ini')];
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (fs.existsSync(file)) fs.renameSync(file, keep);
  if (fs.existsSync(back)) fs.renameSync(back, file);
  if (deluxe) fs.writeFileSync(at(DELUXE_MARK), '', 'utf8');
  else fs.rmSync(at(DELUXE_MARK), { force: true });
  log('info', `VIctory Bogdy: settings.ini trocado para o da ${deluxe ? 'DELUXE' : 'versão comum'}; o outro ficou em ${path.basename(keep)}.`);
}

/** O settings.ini inicial da DELUXE, com a resolução desta tela quando ela a oferece. */
export function firstDeluxeSettings(text: string, host: BogdyHost, port: 'bogdy-deluxe' | 'bogdy-nvidia' = 'bogdy-deluxe'): string {
  const own = host.display ? `${host.display.width}x${host.display.height}` : '';
  return settingsByKeyFor(port).resolution.choices.includes(own) ? text.replace(/^(\s*resolution\s*=\s*)[^;#\r\n]*/m, `$1${own}`) : text;
}

/** Cria o settings.ini na primeira abertura, como os scripts do pacote. Nunca mexe num que já exista. */
export function ensureFirstSettings(dir: string, host: BogdyHost): void {
  swapDeluxeSettings(dir);
  const file = settingsFile(dir);
  if (fs.existsSync(file)) return;
  const source = path.join(dir, 'scripts', 'default-settings.ini');
  if (!fs.existsSync(source)) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (isDeluxeDir(dir)) {
    fs.writeFileSync(file, firstDeluxeSettings(decodeText(fs.readFileSync(source)), host, bogdyNative(dir) === 'NVIDIA' ? 'bogdy-nvidia' : 'bogdy-deluxe'), 'utf8');
    log('info', 'VIctory Bogdy DELUXE: settings.ini criado a partir do padrão do pacote.');
    return;
  }
  fs.writeFileSync(file, firstSettings(decodeText(fs.readFileSync(source)), host), 'utf8');
  fs.writeFileSync(path.join(path.dirname(file), SETTINGS_MARKER), '', 'utf8');
  log('info', 'VIctory Bogdy: settings.ini criado a partir do padrão do pacote.');
}

// ---------------- diagnóstico de travamento da placa ----------------

const hangMarker = (dir: string) => path.join(dir, 'logs', 'gpu-hang-dred-next.txt');
/** O mesmo arquivo do PLAY_AMD.ps1 (V2.6+): aberturas que ainda vão sem o reuso de cópias. */
const slabMarker = (dir: string) => path.join(dir, 'logs', 'gpu-hang-slab-reuse-off.txt');
const SLAB_STARTS = 3;
const SLAB_OFF = /^\s*(0|off|false|no)\s*$/i;
const HANG = /host GPU device removed|DXGI_ERROR_DEVICE_HUNG|stall: no frame begun/;
/** Fechar a janela do console (Ctrl+C) também dá código diferente de zero. */
const CTRL_C = 0xc000013a;

/** Depois de um travamento da placa, a próxima abertura liga uma vez o registro detalhado do Direct3D (DRED). */
export function noteBogdyExit(
  dir: string,
  code: number | null,
  text: string,
  stoppedByUser: boolean,
  { vendor = null, slab = null }: { vendor?: GpuVendor | null; slab?: SlabState | null } = {},
): void {
  if (stoppedByUser || !code || code >>> 0 === CTRL_C || !HANG.test(text)) return;
  try {
    fs.writeFileSync(hangMarker(dir), `${new Date().toISOString()}\r\n`, 'utf8');
  } catch (error) {
    log('warn', 'VIctory Bogdy: marcador de travamento não gravado:', error);
  }
  noteSlabHang(dir, text, vendor, slab);
}

/** Como a abertura tratou o reuso de cópias: desligado pela rede de segurança, ou o valor pedido. */
export interface SlabState {
  forcedOff: boolean;
  asked: string | undefined;
}

/** O motor diz no play.log se o reuso estava ligado ("BOGDY_COPY_SLAB_REUSE ... on=true"), perto do começo. */
function slabWasOn(dir: string, asked: string | undefined, vendor: GpuVendor | null): boolean {
  try {
    const fd = fs.openSync(path.join(dir, 'logs', 'play.log'), 'r');
    try {
      const buf = Buffer.alloc(2 * 1024 * 1024);
      const n = fs.readSync(fd, buf, 0, buf.length, 0);
      const m = /BOGDY_COPY_SLAB_REUSE.*?\son=(true|false)\b/.exec(buf.toString('utf8', 0, n));
      if (m) return m[1] === 'true';
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    /* sem play.log: vale o padrão do motor */
  }
  return vendor === 'AMD' && !SLAB_OFF.test(asked ?? '');
}

/**
 * Rede de segurança do pacote (V2.6+, só AMD): um travamento da placa com o reuso de cópias ligado faz as 3 próximas
 * aberturas irem com BOGDY_COPY_SLAB_REUSE=0; depois volta sozinho. Um travamento com ele já desligado não muda nada.
 */
function noteSlabHang(dir: string, text: string, vendor: GpuVendor | null, slab: SlabState | null): void {
  if (vendor !== 'AMD' || slab?.forcedOff || !slabWasOn(dir, slab?.asked, vendor)) return;
  const line = text.split(/\r?\n/).filter(l => HANG.test(l)).pop()?.trim() ?? '';
  try {
    fs.writeFileSync(slabMarker(dir), `${SLAB_STARTS}\r\nplay.log: ${line.slice(0, 380)}\r\n`, 'utf8');
    log('warn', T('{port}: a placa travou com o reuso de cópias ligado; as 3 próximas aberturas vão sem ele, como no launcher oficial.'));
  } catch (error) {
    log('warn', 'VIctory Bogdy: marcador da rede de segurança não gravado:', error);
  }
}

/** Consome uma das aberturas sem o reuso de cópias (contada já, como no PLAY_AMD.ps1). */
export function takeSlabFallback(dir: string, vendor: GpuVendor | null): { left: number } | null {
  const file = slabMarker(dir);
  if (vendor !== 'AMD' || !fs.existsSync(file)) return null;
  let lines: string[] = [];
  try {
    lines = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/);
  } catch {
    /* ilegível: conta como um travamento anotado */
  }
  const first = (lines[0] ?? '').trim();
  const left = /^\d{1,6}$/.test(first) ? Math.min(Number(first), SLAB_STARTS) : 1;
  try {
    if (left > 1) fs.writeFileSync(file, `${left - 1}\r\n${(lines[1] ?? '').trim()}\r\n`, 'utf8');
    else fs.rmSync(file, { force: true });
  } catch (error) {
    log('warn', 'VIctory Bogdy: contador da rede de segurança não atualizado:', error);
  }
  return left > 0 ? { left: left - 1 } : null;
}

function takeHangMarker(dir: string): boolean {
  if (!fs.existsSync(hangMarker(dir))) return false;
  fs.rmSync(hangMarker(dir), { force: true });
  return true;
}

// ---------------- abertura ----------------

const gameExeIn = (gameDir: string) => {
  const names = ['game_scarlett_master.exe', 'Game_Scarlett_Master.exe'];
  return path.join(gameDir, names.find(n => fs.existsSync(path.join(gameDir, n))) ?? names[0]);
};

/** O picture_mode do settings.ini escolhe o console; no padrão, vale o perfil do VIceStation. */
export function consoleFor(pictureMode: string | undefined, profile: Profile): Profile {
  if (pictureMode === 'series-s' || pictureMode === 'series-s-fsr') return 'series-s';
  if (pictureMode && ['series-x', '1080p-to-1440p', '1080p-fsr', 'native-1440p'].includes(pictureMode)) return 'series-x';
  return profile;
}

/** A resolução foi escolhida pelo jogador (o motor a respeita) ou é só o padrão (ele usa a da tela)? */
function resolutionSource(values: Record<string, string>, host: BogdyHost): 'picked' | 'default' {
  const note = values[BOGDY_PICKED_KEY];
  if (note === 'f10') return 'picked';
  if (note) return 'default';
  if (values.resolution === '2560x1440') return 'default';
  if (values.resolution === '1920x1080') return host.display && Math.min(host.display.width, host.display.height) > 1080 ? 'picked' : 'default';
  return 'picked';
}

/** RX 9000 (RDNA 4): o pacote 2.7 usa a cadeia de troca da AMD para a geração de quadros, sem a interface nela. */
const isRx9000 = (host: BogdyHost) => /RX\s*9\d{3}|PRO\s+R9\d{3}/i.test(host.gpuName ?? '');

/** Ajustes do motor que o pacote liga em Radeon (scripts/ENV_AMD.ps1 da v2.7.0). */
export function amdEnv(host: BogdyHost): Record<string, string> {
  const ram = host.ramGB ?? 0;
  const vram = host.vramGB ?? 0;
  // Placa de até 8,5 GB: o pacote deixa o limite de mips com o motor, compila sob demanda e não guarda pipelines extras.
  const small = vram > 0 && vram <= 8.5;
  const env: Record<string, string> = {
    BOGDY_HOST_MAX_WAVE: '32',
    BOGDY_DSTORAGE_STAGING_MB: '256',
    BOGDY_DSTORAGE_PRIORITY: 'above',
    BOGDY_THIN_BOOST: 'highest',
    BOGDY_THIN_REWRITE_BOOST: '1',
    BOGDY_DSTORAGE_YIELD_MS: '4',
    BOGDY_THIN_SLOW_MS: '30',
    BOGDY_FSR_FG_PROXY: '0',
    BOGDY_OPT_VIEW_MIRROR: '1',
    BOGDY_OPT_RELEASE_HELD: '1',
    BOGDY_FEED_QUEUES: '1',
    BOGDY_CORE_THREADS: 'main',
    BOGDY_COLD_SKIP: '1',
    // V2.7 (testados pelo autor numa RX 9060 XT: mais FPS e menos engasgos, sem mudar a imagem).
    BOGDY_EMPTY_LIST_FAST: '1',
    BOGDY_HIRES_SLEEP: '1',
    BOGDY_CONST_BARRIER_MERGE: '1',
    BOGDY_IDLE_SCRATCH_FREE: '1',
    BOGDY_EMPTY_HEAP_RELEASE_S: '10',
    BOGDY_AMD_KEPT_GHOSTS: '1',
    BOGDY_CARD_HEAP_AHEAD: '1',
    BOGDY_ASYNC_SAVES: '1',
    BOGDY_RETIRE_HOLD: '1',
    BOGDY_VRAM_TARGET_PCT: '88',
    BOGDY_FSR_FG_PACING_TUNING: '1',
  };
  if (isRx9000(host)) Object.assign(env, { BOGDY_FSR_FG_PROXY: '1', BOGDY_FSR_HUDLESS: '1', BOGDY_FSR_FG_PROXY_HUDLESS: '1' });
  if (!small) env.BOGDY_KEPT_MIPS_MB = vram >= 15 ? '2048' : '1024';
  else Object.assign(env, { BOGDY_PIPELINE_FAMILY: '1', BOGDY_PIPELINE_HOLD: 'drawn' });
  if (host.logicalCores && host.logicalCores <= 12) env.BOGDY_SUBRENDER_WORKERS = '6';
  // O Windows informa um pouco menos que o instalado (16 GB aparecem como 15,x).
  if (!small && ram >= 15) Object.assign(env, { BOGDY_KEEP_DRAWN_PIPELINES: '1', BOGDY_PRELOAD_NO_DEPTH: 'all' });
  if (!small && ram >= 31) env.BOGDY_KEEP_QUAD = 'all';
  if (ram >= 31) env.BOGDY_DSTORAGE_PREFETCH_MB = '6144';
  return env;
}

/** A abertura do motor nativo, como o scripts\\PLAY_AMD.ps1 ou o PLAY_NVIDIA.ps1 do pacote: sem argumentos, só variáveis. */
export function deluxeCommand(
  dir: string,
  gameDir: string,
  profile: Profile,
  env: NodeJS.ProcessEnv = process.env,
  { skipIntro = true, ownedIds = [] }: { skipIntro?: boolean; ownedIds?: string[] } = {},
): { exe: string; args: string[]; env: NodeJS.ProcessEnv } {
  const out: NodeJS.ProcessEnv = {};
  for (const [k, v] of Object.entries(env)) if (!/^(BOGDY|VICTORY)_/i.test(k)) out[k] = v;
  const cache = path.join(dir, 'cache-deluxe');
  fs.mkdirSync(path.join(dir, 'data', '7952987A'), { recursive: true });
  fs.mkdirSync(cache, { recursive: true });
  const game = gameDir.replace(/[\\/]+$/, '');
  Object.assign(out, {
    BOGDY_HOME: dir,
    BOGDY_DATA_DIR: path.join(dir, 'data'),
    BOGDY_CACHE_DIR: cache,
    BOGDY_GAME_DIR: /^[A-Za-z]:$/.test(game) ? `${game}\\` : game,
    ...(bogdyNative(dir) === 'NVIDIA' ? { BOGDY_DLSS_PATH: path.join(dir, 'dlss') } : {}),
    BOGDY_FSR_PATH: path.join(dir, 'fsr'),
    BOGDY_XESS_PATH: path.join(dir, 'xess'),
    BOGDY_UPDATE_CHECK: '0',
    BOGDY_ENGINE: 'native',
    BOGDY_CONSOLE: profile,
    BOGDY_NO_MODS: readBogdyLaunch(dir).mods && fs.existsSync(path.join(dir, 'mods')) ? '0' : '1',
  });
  if (skipIntro) out.BOGDY_SKIP_INTRO = '1';
  if (ownedIds.length) out.BOGDY_OWNED = ownedIds.join(',');
  const bindings = path.join(dir, 'bindings.ini');
  if (fs.existsSync(bindings)) out.BOGDY_MNK_BINDINGS = bindings;
  return { exe: larpPaths(dir).bogdyExe, args: [], env: out };
}

/** O log do jogo da DELUXE nesta abertura (logs\\bogdy-play-…-native.log), para o Diagnóstico ler no play.log. */
export function deluxeGameLog(dir: string, since: number): string | null {
  const logs = path.join(dir, 'logs');
  try {
    const found = fs
      .readdirSync(logs)
      .filter(n => /^bogdy-play-.*-native\.log$/i.test(n))
      .map(n => ({ file: path.join(logs, n), at: fs.statSync(path.join(logs, n)).mtimeMs }))
      .filter(x => x.at >= since)
      .sort((a, b) => b.at - a.at)[0];
    return found?.file ?? null;
  } catch {
    return null;
  }
}

export function bogdyCommand(
  dir: string,
  gameDir: string,
  profile: Profile,
  env: NodeJS.ProcessEnv = process.env,
  {
    skipIntro = true,
    ownedIds = [],
    host = NO_HOST,
    dred = false,
    compat = false,
    slabOff = false,
  }: { skipIntro?: boolean; ownedIds?: string[]; host?: BogdyHost; dred?: boolean; compat?: boolean; slabOff?: boolean } = {},
): { exe: string; args: string[]; env: NodeJS.ProcessEnv } {
  if (isDeluxeDir(dir)) return deluxeCommand(dir, gameDir, profile, env, { skipIntro, ownedIds });
  const out: NodeJS.ProcessEnv = {};
  for (const [k, v] of Object.entries(env)) if (!/^(BOGDY|VICTORY)_/i.test(k)) out[k] = v;
  const data = path.join(dir, 'data');
  const cache = path.join(dir, 'cache');
  fs.mkdirSync(path.join(data, '7952987A'), { recursive: true });
  fs.mkdirSync(cache, { recursive: true });
  let values: Record<string, string> = {};
  try {
    values = parseSettings(decodeText(fs.readFileSync(settingsFile(dir))), 'bogdy');
  } catch {
    /* sem settings.ini: valem os padrões do port */
  }
  const launch = readBogdyLaunch(dir);
  const game = gameDir.replace(/[\\/]+$/, '');
  Object.assign(out, {
    NO_COLOR: '1',
    BOGDY_GAME_DIR: /^[A-Za-z]:$/.test(game) ? `${game}\\` : game,
    BOGDY_DATA_DIR: data,
    BOGDY_CACHE_DIR: cache,
    BOGDY_FSR_PATH: path.join(dir, 'fsr'),
    BOGDY_PROMPTS: 'auto',
    BOGDY_PRELOAD_THREADS: 'max',
    BOGDY_REVERB_BYPASS: '1',
    VICTORY_ULTRAWIDE: values.ultrawide === 'on' || values.ultrawide === 'off' ? values.ultrawide : 'auto',
  });
  if (has(dir, 'dlss\\nvngx_dlss.dll')) out.BOGDY_DLSS_PATH = path.join(dir, 'dlss');
  if (has(dir, 'streamline\\sl.interposer.dll')) out.BOGDY_STREAMLINE_DIR = path.join(dir, 'streamline');
  if (host.hybrid && (host.vendor === 'AMD' || host.vendor === 'NVIDIA')) out.BOGDY_GPU_VENDOR = host.vendor;
  if (values.resolution && values.resolution !== 'default') {
    out.BOGDY_RESOLUTION = values.resolution;
    out.VICTORY_RESOLUTION_SOURCE = resolutionSource(values, host);
  }
  // Teclado e mouse: o bindings.ini da pasta do port (a tela Controles grava nele).
  const bindings = path.join(dir, 'bindings.ini');
  if (fs.existsSync(bindings)) {
    out.BOGDY_MNK_BINDINGS = bindings;
    out.BOGDY_PROMPTS = readVodkaBindings(bindings).state.prompts || 'auto';
  }
  let budget = launch.streamBudget;
  if (host.vendor === 'AMD') {
    // Os ajustes Radeon do ENV_AMD da v2.7.0: na abertura compatível o motor fica com os padrões dele
    // (motores mais novos mudaram o significado de algumas dessas variáveis).
    if (launch.amdTuning && !compat) Object.assign(out, amdEnv(host));
    if (budget === null && host.vramGB !== null) budget = host.vramGB <= 6.5 ? 2000 : host.vramGB <= 8.5 ? 2500 : null;
    if (values.host_ray_tracing === 'off' && !isOldRadeon(host)) Object.assign(out, { BOGDY_RT: 'hardware', BOGDY_RT_PRESET: 'off', VICTORY_RT_OFF_FROM_FILE: '1' });
  }
  if (!launch.mods) out.BOGDY_NO_MODS = '1';
  if (ownedIds.length) out.BOGDY_OWNED = ownedIds.join(',');
  if (dred) out.BOGDY_D3D12_DRED = '1';
  // As variáveis extras vêm por último e vencem.
  for (const part of launch.extra.split(';')) {
    const m = EXTRA_VAR.exec(part.trim());
    if (m) out[m[1]] = m[2].trim();
  }
  // A rede de segurança vale sobre qualquer valor, como no PLAY_AMD.ps1.
  if (slabOff && host.vendor === 'AMD') out.BOGDY_COPY_SLAB_REUSE = '0';
  const args = ['run', gameExeIn(gameDir), '--execute', '--console', consoleFor(values.picture_mode, profile)];
  if (budget !== null) args.push('--stream-budget', String(budget));
  args.push('--', ...(skipIntro ? ['-skipToIIS'] : []));
  return { exe: larpPaths(dir).bogdyExe, args, env: out };
}

/** Por que a placa não roda este motor do VIctory Bogdy. */
export const bogdyBlockText = (mode: 'native' | 'legacy'): string =>
  mode === 'native'
    ? T('O motor nativo do VIctory Bogdy não roda nesta placa: ele tem uma edição para AMD Radeon RX 6000 ou mais nova e outra para NVIDIA GTX 16 e RTX. Troque para a edição certa ou para o Legacy em Atualizações.')
    : T('O VIctory Bogdy Legacy não roda nesta placa. Use o Nativo.');

/** Antes de abrir: pasta do jogo, componentes e settings.ini da primeira vez. */
export async function prepareBogdyLaunch(dir: string, host: BogdyHost): Promise<{ ok: true; gameDir: string; note: string | null; dred: boolean; slabOff: boolean } | { ok: false; message: string }> {
  const p = larpPaths(dir);
  let gameDir: string | null = null;
  try {
    gameDir = fs.readFileSync(p.gameDirTxt, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)[0].trim() || null;
  } catch {
    /* sem game-dir.txt */
  }
  if (!gameDir) return { ok: false, message: T('Selecione o executável do jogo em Meu jogo.') };
  if (!fs.existsSync(p.d3d12Core)) return { ok: false, message: T('A pasta D3D12\\ do VIctory Bogdy não está na pasta: extraia o pacote inteiro ou reinstale o VIctory Bogdy pela página Atualizações.') };
  const notes = await installBogdyRuntimes(dir, host.vendor === 'NVIDIA');
  ensureFirstSettings(dir, host);
  if (isDeluxeDir(dir)) {
    // O launcher do autor também a recusa; sem o nome da placa (detecção falhou), o motor decide.
    if (host.vendor && host.vendor !== bogdyNative(dir)) return { ok: false, message: bogdyBlockText('native') };
    if (!fs.existsSync(path.join(dir, 'native', 'render.pack'))) notes.push(T('Motor nativo do VIctory Bogdy: a primeira abertura prepara os gráficos e leva uns 25 minutos, com 12 GB livres no disco. Deixe o Resizable BAR ligado na BIOS.'));
    return { ok: true, gameDir, note: notes.length ? notes.join(' ') : null, dred: false, slabOff: false };
  }
  const slab = takeSlabFallback(dir, host.vendor);
  if (slab) notes.push(T('A placa travou numa sessão recente: esta abertura vai sem o reuso de cópias do motor (faltam {v0} depois desta), como no launcher oficial do VIctory Bogdy.', { v0: slab.left }));
  return { ok: true, gameDir, note: notes.length ? notes.join(' ') : null, dred: takeHangMarker(dir), slabOff: slab !== null };
}

/**
 * Logo depois de instalar: a pasta do jogo registrada e o settings.ini da primeira vez acertado para esta placa,
 * para Jogar abrir direto e Ajustes do jogo já mostrar os valores. Abrir o jogo refaz o que faltar.
 */
export function finishBogdyInstall(dir: string, gameExe: string | null, host: BogdyHost): void {
  try {
    if (gameExe && fs.existsSync(gameExe)) configureBogdyGameDir(dir, path.dirname(gameExe));
    ensureFirstSettings(dir, host);
  } catch (error) {
    log('warn', 'VIctory Bogdy: preparo depois da instalação incompleto (a abertura tenta de novo):', error);
  }
}

/** A pasta do jogo, no arquivo do VIceStation e no que o launcher e os scripts do pacote leem. */
export function configureBogdyGameDir(dir: string, gameDir: string): void {
  fs.writeFileSync(larpPaths(dir).gameDirTxt, gameDir, 'utf8');
  fs.writeFileSync(path.join(dir, 'game-folder.txt'), gameDir, 'utf8');
}
