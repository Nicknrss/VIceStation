/**
 * Download e instalação de uma build FULL do LARP City.
 *
 * Etapas (nenhuma instalação existente é tocada antes da validação):
 *   1. preparing   — confere a pasta de destino e o espaço livre
 *   2. downloading — baixa o .zip para uma pasta temporária DENTRO da pasta escolhida (mesmo disco)
 *                    (pacote em partes .zip.001, .002…: baixadas em ordem, direto no mesmo .zip)
 *   3. verifying   — SHA-256 do arquivo = digest publicado pelo GitHub
 *   4. extracting  — tar.exe do Windows (bsdtar; recusa caminhos absolutos e "..")
 *   5. validating  — BUILD.txt: FULL, fabricante esperado, SHA-256 do larp.exe, arquivos obrigatórios
 *   6. migrating   — opcional: copia saves (data\), controls.ini, game-dir.txt e opções da instalação anterior
 *   7. finishing   — move para "<pasta>\LarpCity <versão> <fabricante>" e remove os temporários
 * Em qualquer falha ou cancelamento, os temporários são apagados e as configurações não mudam.
 *
 * Vodka Continued (vodka-continued-win64.zip): sem BUILD.txt no pacote. A validação confere vodka-continued.exe, shader-replace\
 * e scripts\get-runtimes.ps1, e o VIceStation grava um BUILD.txt com a versão e o SHA-256 do executável.
 * Depois da migração vem a etapa "runtimes" (vodka.ts), e numa atualização o cache de shaders da versão
 * anterior passa para a nova (o VODKA reaproveita a maior parte dele; o LARP City refaz o seu).
 *
 * Clancy (Clancy-<versão>.zip, um pacote para qualquer placa): também sem BUILD.txt. A validação confere
 * bin\clancy.exe e bin\shader-replace\, o VIceStation grava o BUILD.txt (versão do arquivo VERSION) e a etapa
 * "runtimes" baixa Direct3D 12, FSR e (com NVIDIA) DLSS das fontes oficiais, como o Clancy Launcher faz.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import type { RenderMode } from '../shared/render-mode';
import { isUniversalPort, PORT_NAMES, portBuildName, type InstallProgress, type InstallResult, type LarpPort, type LarpReleaseAsset, type LarpVariant } from '../shared/types';
import { applyOptions, clancyVersionOf, BOGDY_EXE, BOGDY_NVIDIA_EXE, folderMode, hasPortExe, inspectLarp, larpPaths, portOf, LMB_LAUNCHER, writeLmbBuild, SUSPECT_CLASSIC_EXES, SUSPECT_NATIVE_EXE, TEQUILA_EXE, MANDY_EXE, DARNER_EXE, writeSuspectBuild, writeTequilaBuild, writeMandyBuild, writeDarnerBuild, parseOptions, VODKA_EXE, VODKA_OPTIONS_INI, writeBogdyBuild, writeClancyBuild, writePortBuild, writeVodkaBuild } from './larp';
import { unpackSource, type BuildSource, type FoundBuild } from './import-build';
import { treeStats } from './saves';
import { installRuntimes, syncLauncherConfig, VODKA_KEEP } from './vodka';
import { carryViceMenu } from './vicemenu';
import { carryMods } from './mods';
import { carryVise } from './vise';
import { installBogdyRuntimes } from './bogdy';
import { installClancyRuntimes, sha256Of } from './clancy';
import { installSuspectParts } from './suspect';
import { installTequilaRuntimes, TEQUILA_KEEP } from './tequila';
import { installMandyRuntimes, MANDY_KEEP, settleMandyNative } from './mandy';
import { DARNER_KEEP, installDarnerParts } from './darner';
import { stopPreparing } from './native-game';
import { moveConverted, pruneBackups, slimPrevious } from './larp-backups';
import { coreVersion } from './larp-releases';
import { log } from './logger';
import { fetchToFile } from './net-download';

import { T } from './i18n';
import { renameLarpDir } from './larp-locks';
const execFileAsync = promisify(execFile);
const MB = 1024 * 1024;
/** Margem além do tamanho extraído (logs, primeira execução). O cache de shaders cresce depois e é avisado na interface. */
const SAFETY_BYTES = 512 * MB;

let current: AbortController | null = null;

export function isInstalling(): boolean {
  return current !== null;
}

export function cancelInstall(): void {
  current?.abort();
}

export async function freeBytes(dir: string): Promise<number | null> {
  try {
    const s = await fsp.statfs(dir);
    return Number(s.bavail) * Number(s.bsize);
  } catch {
    return null;
  }
}

function tarExe(): string {
  return path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe');
}

/** Soma o tamanho descompactado listando o zip (tar -tvf). */
async function uncompressedSize(zip: string): Promise<number | null> {
  try {
    const { stdout } = await execFileAsync(tarExe(), ['-tvf', zip], { windowsHide: true, maxBuffer: 32 * MB, timeout: 120000 });
    let total = 0;
    for (const line of stdout.split(/\r?\n/)) {
      const cols = line.trim().split(/\s+/);
      const size = Number(cols[4]);
      if (Number.isFinite(size)) total += size;
    }
    return total || null;
  } catch {
    return null;
  }
}

async function findBuildDir(root: string, depth = 3, marker = 'BUILD.txt'): Promise<string | null> {
  if (fs.existsSync(path.join(root, marker))) return root;
  if (depth === 0) return null;
  for (const entry of await fsp.readdir(root, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const found = await findBuildDir(path.join(root, entry.name), depth - 1, marker);
    if (found) return found;
  }
  return null;
}

/** Só os saves: data\7952987A\saves e storage (o LARP só reconhece o perfil com os dois). */
async function migrateSavesOnly(from: string, to: string): Promise<string[]> {
  const copied: string[] = [];
  for (const part of ['saves', 'storage']) {
    const src = path.join(from, 'data', '7952987A', part);
    if (!fs.existsSync(src)) continue;
    await fsp.cp(src, path.join(to, 'data', '7952987A', part), { recursive: true, errorOnExist: false, force: true });
    copied.push(`data\\7952987A\\${part}`);
  }
  return copied;
}

/**
 * Antivírus (o Windows Defender costuma marcar o larp.exe) apagou ou bloqueou arquivos do pacote.
 * O tar.exe repassa o erro do Windows "contains a virus or potentially unwanted software" (ERROR_VIRUS_INFECTED).
 */
const AV_TEXT = /virus|potentially unwanted|unwanted software|0x800700E1/i;
function antivirusMessage(detail: string): string {
  return T('O Windows Defender (ou outro antivírus) bloqueou ou apagou arquivos do LARP City durante a instalação ({v0}). Nada foi instalado. Veja em Segurança do Windows → Proteção contra vírus e ameaças → Histórico de proteção; se o arquivo for do pacote oficial do LARP, permita-o e tente de novo.', { v0: detail });
}

/** Copia da instalação anterior o que é do usuário. A instalação anterior não é alterada. */
async function migrate(from: string, to: string): Promise<string[]> {
  const copied: string[] = [];
  // VODKA → VODKA (e RDNA → RDNA, Clancy → Clancy): os componentes já baixados (DLSS, shaders...), mods e as
  // configs do launcher.
  const fromPort = larpPaths(from).port;
  if (fromPort !== 'larpcity' && fromPort === larpPaths(to).port) {
    // Fora do VODKA: entra na pasta que o pacote novo já traz, sem sobrescrever o que é dele.
    const keep: Partial<Record<LarpPort, string[]>> = { clancy: CLANCY_KEEP, bogdy: BOGDY_KEEP, lmb: LMB_KEEP, suspect: SUSPECT_KEEP, tequila: TEQUILA_KEEP, mandy: MANDY_KEEP, darner: DARNER_KEEP, cnf: [] };
    const merge = fromPort in keep;
    for (const name of keep[fromPort] ?? VODKA_KEEP) {
      const src = path.join(from, name);
      // Clancy: as pastas bin\D3D12, bin\fsr... já vêm no pacote (só com o WHAT-GOES-HERE.txt); o que já foi
      // baixado entra nelas sem sobrescrever nada. No VODKA, o que o pacote novo já traz fica como veio.
      if (!fs.existsSync(src) || (!merge && fs.existsSync(path.join(to, name)))) continue;
      await fsp.cp(src, path.join(to, name), { recursive: true, errorOnExist: false, force: false });
      copied.push(name);
    }
  }
  if (fromPort === larpPaths(to).port) {
    try {
      if (await carryVise(from, to)) copied.push('VISE');
      await carryMods(from, to);
    } catch (error) {
      log('warn', 'Mods não copiados para a instalação nova:', error);
    }
  }
  // No LARP City e no Clancy a pasta de mods fica em bin\\, fora do que é copiado acima.
  try {
    if (carryViceMenu(from, to)) copied.push('VIceMenu');
  } catch (error) {
    log('warn', 'Dados do VIceMenu não copiados para a instalação nova:', error);
  }
  const src = larpPaths(from);
  const dst = larpPaths(to);
  const data = path.join(from, 'data');
  if (fs.existsSync(data)) {
    await fsp.cp(data, path.join(to, 'data'), { recursive: true, errorOnExist: false, force: false });
    copied.push(T('data\\ (saves e configurações do jogo)'));
  }
  for (const name of ['controls.ini', 'game-dir.txt']) {
    const f = path.join(from, name);
    if (fs.existsSync(f) && !fs.existsSync(path.join(to, name))) {
      await fsp.copyFile(f, path.join(to, name));
      copied.push(name);
    }
  }
  // options.ini: mantém o arquivo novo (pode ter chaves novas) e aplica só os valores antigos de chaves que ele já tem.
  if (fs.existsSync(src.options) && fs.existsSync(dst.options)) {
    const oldValues = parseOptions(await fsp.readFile(src.options, 'utf8'));
    const newText = await fsp.readFile(dst.options, 'utf8');
    const known = parseOptions(newText);
    const patch = Object.fromEntries(Object.entries(oldValues).filter(([k]) => k in known));
    if (Object.keys(patch).length) {
      await fsp.writeFile(dst.options, applyOptions(newText, patch), 'utf8');
      copied.push('options.ini (valores)');
    }
  }
  return copied;
}

/**
 * O que passa de uma versão do Clancy para a seguinte (além de data\, controls.ini e game-dir.txt): os componentes
 * já baixados e conferidos (bin\D3D12, bin\fsr, bin\dlss...), mods e as escolhas do launcher.ini. Os arquivos que
 * o pacote novo já traz (os WHAT-GOES-HERE.txt das pastas) não são sobrescritos: cp sem force.
 */
export const CLANCY_KEEP = ['bin\\D3D12', 'bin\\fsr', 'bin\\dlss', 'bin\\xess', 'bin\\sdl', 'bin\\streamline', 'mods', 'launcher.ini'];

/** O que passa de uma versão do VIctory Bogdy para a seguinte, além de data\\ e game-dir.txt. */
export const BOGDY_KEEP = ['dlss', 'streamline', 'mods', 'bindings.ini', 'game-folder.txt', 'vicestation-bogdy.json'];

/** O que passa de uma versão do LARP More Better para a seguinte, além de data\\, controls.ini e game-dir.txt. */
export const LMB_KEEP = ['lmb.toml', 'vicestation-lmb-toasts-off.txt', 'mods', 'bin\\mods', 'presets'];

/**
 * O que passa de uma versão do Suspect para a seguinte, além de data\\, controls.ini e game-dir.txt: o suspect.toml do
 * Classic, os componentes que o Native já baixou e os mods. A pasta native\\ não: o motor a refaz a cada versão.
 */
export const SUSPECT_KEEP = ['suspect.toml', 'vicestation-suspect.json', 'vicestation-lmb-toasts-off.txt', 'profiles', 'presets', 'mods', 'nvidia-sdk', 'amd-fidelityfx', 'intel-xess', 'screenshots'];

/** `mode`: nos ports com uma pasta por motor, cada um tem a sua. */
export function larpFolderName(variant: LarpVariant, port: LarpPort = 'larpcity', mode?: RenderMode): string {
  if (port === 'suspect') return mode === 'native' ? 'Suspect Native' : 'Suspect Classic';
  if (port === 'tequila' || port === 'mandy' || port === 'darner' || port === 'cnf') return PORT_NAMES[port];
  if (port === 'clancy') return 'Clancy';
  if (port === 'bogdy') return mode === 'native' ? 'VIctory Bogdy Native' : 'VIctory Bogdy';
  if (port === 'lmb') return mode === 'native' ? 'LARP More Better Native' : 'LARP More Better';
  if (port === 'vodka') return 'Vodka Continued';
  if (port === 'vodka-rdna') return 'Vodka Continued AMD';
  return `Larp ${variant === 'Intel' ? 'Intel Arc' : variant}`;
}

/**
 * A pasta de um motor dentro de `parentDir`: a que já tem esse motor ou, para uma instalação nova, a do nome dele. No VIctory
 * Bogdy, "VIctory Bogdy" pode ter qualquer um dos dois (a V3.2 DELUXE era instalada nela); o outro fica ao lado, com nome próprio.
 */
export function modeFolder(parentDir: string, variant: LarpVariant, port: LarpPort, mode?: RenderMode): string {
  const names = port === 'bogdy' && mode ? (mode === 'native' ? ['VIctory Bogdy Native', 'VIctory Bogdy'] : ['VIctory Bogdy', 'VIctory Bogdy Legacy']) : [larpFolderName(variant, port, mode)];
  const dirs = names.map(n => path.join(parentDir, n));
  return dirs.find(d => portOf(d) === port && folderMode(d) === mode) ?? dirs.find(d => !hasPortExe(d)) ?? dirs[dirs.length - 1];
}

/** Validação de um vodka-continued-win64.zip extraído; grava o BUILD.txt e o options.ini do VIceStation. */
async function prepareVodka(root: string, version: string, port: 'vodka' | 'vodka-rdna'): Promise<{ dir: string } | { problem: string }> {
  const dir = await findBuildDir(root, 3, VODKA_EXE);
  if (!dir) return { problem: T('O pacote do Vodka Continued não contém o vodka-continued.exe. O mais provável é que o antivírus o tenha removido. Nada foi instalado.') };
  const p = larpPaths(dir);
  if (!fs.existsSync(p.shaderReplace)) return { problem: T('O pacote do Vodka Continued não tem a pasta shader-replace. Nada foi instalado.') };
  if (!fs.existsSync(p.runtimesScript)) return { problem: T('O scripts\\get-runtimes.ps1 do Vodka Continued não está na pasta. Reinstale o Vodka Continued pela página Atualizações.') };
  await writeVodkaBuild(dir, version.replace(/^v/i, ''), port);
  if (!fs.existsSync(p.options)) await fsp.writeFile(p.options, VODKA_OPTIONS_INI, 'utf8');
  return { dir };
}

/** Validação de um Clancy-<versão>.zip extraído; grava o BUILD.txt do VIceStation (versão do arquivo VERSION). */
async function prepareClancy(root: string, version: string): Promise<{ dir: string } | { problem: string }> {
  const exeDir = await findBuildDir(root, 4, 'clancy.exe');
  const dir = exeDir && path.basename(exeDir).toLowerCase() === 'bin' ? path.dirname(exeDir) : null;
  if (!dir) return { problem: T('O pacote do Clancy não contém o bin\\clancy.exe. O mais provável é que o antivírus o tenha removido. Nada foi instalado.') };
  if (!fs.existsSync(larpPaths(dir).shaderReplace)) return { problem: T('A pasta bin\\shader-replace\\ do Clancy não está na pasta: extraia o pacote inteiro ou reinstale o Clancy pela página Atualizações.') };
  let fromFile: string | null = null;
  try {
    fromFile = clancyVersionOf(await fsp.readFile(larpPaths(dir).versionFile, 'utf8'));
  } catch {
    /* sem VERSION: vale a tag */
  }
  await writeClancyBuild(dir, fromFile ?? version.replace(/^v/i, ''), version);
  return { dir };
}

/** Validação de um victory-bogdy-<versão>-windows-x64….zip extraído; grava o BUILD.txt do VIceStation (versão da tag). */
async function prepareBogdy(root: string, version: string): Promise<{ dir: string } | { problem: string }> {
  const dir = (await findBuildDir(root, 3, BOGDY_EXE)) ?? (await findBuildDir(root, 3, BOGDY_NVIDIA_EXE));
  if (!dir) return { problem: missingExe('VIctory Bogdy', version.includes('nvidia') ? BOGDY_NVIDIA_EXE : BOGDY_EXE) };
  await writeBogdyBuild(dir, version, version);
  return { dir };
}

/** Validação de um LarpMoreBetter-<versão>.zip extraído; grava o BUILD.txt do VIceStation na raiz. */
async function prepareLmb(root: string, version: string): Promise<{ dir: string } | { problem: string }> {
  const dir = await findBuildDir(root, 3, LMB_LAUNCHER);
  // Até a 0.8, o motor vem em bin\\; da 0.9 em diante, o pacote traz só o launcher, que prepara o motor nativo.
  if (!dir || (folderMode(dir) !== 'native' && (!fs.existsSync(path.join(dir, 'bin', 'larp.exe')) || !fs.existsSync(path.join(dir, 'bin', 'version.json')))))
    return { problem: T('O pacote do {port} está incompleto (larp-launcher.exe ou bin\\larp.exe). O mais provável é que o antivírus tenha removido um arquivo. Nada foi instalado.', { port: 'LARP More Better' }) };
  await writeLmbBuild(dir, version, version);
  return { dir };
}

/** O Suspect: o Suspect-Classic-<versão>.zip, ou o Suspect-Native-<versão>.exe já copiado com o nome que o motor espera. */
async function prepareSuspect(root: string, version: string, mode: RenderMode | undefined): Promise<{ dir: string } | { problem: string }> {
  for (const exe of mode === 'native' ? [SUSPECT_NATIVE_EXE] : SUSPECT_CLASSIC_EXES) {
    const dir = await findBuildDir(root, 3, exe);
    if (!dir) continue;
    await writeSuspectBuild(dir, version);
    return { dir };
  }
  return { problem: missingExe('Suspect', mode === 'native' ? SUSPECT_NATIVE_EXE : SUSPECT_CLASSIC_EXES[0]) };
}

/** Validação do tequila-win64.zip extraído; grava o BUILD.txt do VIceStation. */
async function prepareTequila(root: string, version: string): Promise<{ dir: string } | { problem: string }> {
  const dir = await findBuildDir(root, 3, TEQUILA_EXE);
  if (!dir) return { problem: missingExe('Tequila', TEQUILA_EXE) };
  await writeTequilaBuild(dir, version);
  return { dir };
}

/** O mandy-win64.zip extraído: o motor nativo vai de scripts\\native\\ para native\\, e o BUILD.txt é gravado. */
async function prepareMandy(root: string, version: string): Promise<{ dir: string } | { problem: string }> {
  const dir = await findBuildDir(root, 3, MANDY_EXE);
  if (!dir) return { problem: missingExe('Mandy', MANDY_EXE) };
  await settleMandyNative(dir);
  await writeMandyBuild(dir, version);
  return { dir };
}

/** O darner.exe, já copiado. */
async function prepareDarner(root: string, version: string): Promise<{ dir: string } | { problem: string }> {
  if (!fs.existsSync(path.join(root, DARNER_EXE))) return { problem: missingExe('Darner', DARNER_EXE) };
  await writeDarnerBuild(root, version);
  return { dir: root };
}

const missingExe = (port: string, exe: string) => T('O pacote do {port} não contém o {v0}. O mais provável é que o antivírus o tenha removido. Nada foi instalado.', { port, v0: exe });

/** "Larp AMD (v1.3.0 anterior)", com sufixo numérico se já existir. */
async function previousName(parentDir: string, dir: string, folderName: string): Promise<string> {
  let version = '';
  try {
    const first = (await fsp.readFile(path.join(dir, 'BUILD.txt'), 'utf8')).replace(/^\uFEFF/, '').split(/\r?\n/)[0];
    const raw = /\bv(\d+\.\d+\.\d+[^\s]*)/.exec(first)?.[1];
    version = raw ? coreVersion(raw) : '';
  } catch {
    /* sem versão legível */
  }
  const base = `${folderName} (${version ? `v${version} ` : ''}anterior)`;
  let candidate = path.join(parentDir, base);
  for (let i = 2; fs.existsSync(candidate); i++) candidate = path.join(parentDir, `${base} ${i}`);
  return candidate;
}

export interface InstallJob {
  asset: LarpReleaseAsset;
  version: string;
  parentDir: string;
  migrateFrom: string | null;
  /** Instalar exatamente nesta pasta (a instalação atual, numa atualização), mantendo o nome dela. */
  targetDir?: string | null;
  /** 'saves-only': reinstalação limpa; da instalação anterior vêm só os saves (sem opções, controles e ajustes). */
  migrateMode?: 'full' | 'saves-only';
  detectedVendor: LarpVariant | null;
  /** O motor do pacote, nos ports com uma pasta por motor. */
  mode?: RenderMode;
  /** Há placa NVIDIA (o DLSS do Clancy só é baixado nela). Sem o dado, vale o fabricante detectado. */
  nvidia?: boolean;
  /** Marca da placa principal (os componentes do Suspect Nativo). Sem o dado, vale o fabricante detectado. */
  cardVendor?: string | null;
  onProgress(p: InstallProgress): void;
}

/** Uma instalação por vez, e o cancelamento vale para ela inteira. */
async function alone(work: (controller: AbortController) => Promise<InstallResult>): Promise<InstallResult> {
  if (current) return { ok: false, message: T('Já existe uma instalação em andamento.') };
  const controller = new AbortController();
  current = controller;
  try {
    return await work(controller);
  } finally {
    current = null;
  }
}

export const installLarp = (job: InstallJob): Promise<InstallResult> => alone(controller => install(job, controller));

/** Uma build do usuário, já extraída ou copiada para `dir`, dentro de `staging`. */
interface LocalBuild {
  staging: string;
  dir: string;
}

/**
 * Importa a build que o usuário escolheu (import-build.ts). `plan` diz para onde ela vai: só com os arquivos em mãos se sabe
 * ao certo que port é. O pacote não tem hash publicado para conferir; vale o que a validação de cada port confere.
 */
export function importBuild(src: BuildSource, o: { parentDir: string; card: LarpVariant | null; onProgress(p: InstallProgress): void; plan(found: FoundBuild): Promise<Omit<InstallJob, 'asset' | 'version' | 'onProgress'>> }): Promise<InstallResult> {
  return alone(async controller => {
    const staging = path.join(o.parentDir, `.vice-station-download-${Date.now()}`);
    const fail = (message: string): InstallResult => {
      log('warn', `Importação de ${path.basename(src.path)} não concluída: ${message}`);
      o.onProgress({ phase: 'error', message });
      return { ok: false, message };
    };
    try {
      o.onProgress({ phase: 'preparing' });
      const need = (src.bytes ?? (await fsp.stat(src.path)).size * 4) + SAFETY_BYTES;
      const free = await freeBytes(o.parentDir);
      if (free !== null && free < need) return fail(T('Espaço insuficiente em {v0}: livres {v1} GB, necessários cerca de {v2} GB.', { v0: o.parentDir, v1: (free / 1024 ** 3).toFixed(1), v2: (need / 1024 ** 3).toFixed(1) }));
      const extractDir = path.join(staging, 'extract');
      await fsp.mkdir(extractDir, { recursive: true });
      log('info', `Importando ${src.path} (${src.name} ${src.version ?? '?'}) para ${staging}`);
      o.onProgress(src.kind === 'folder' ? { phase: 'copying', received: 0, total: src.bytes ?? undefined } : { phase: 'extracting' });
      const { dir, found } = await unpackSource(src, extractDir, o.card, controller.signal, (received, total) => o.onProgress({ phase: 'copying', received, total }));
      const asset: LarpReleaseAsset = { name: path.basename(src.path), size: src.bytes ?? 0, url: '', sha256: null, variant: found.vendor, kind: 'FULL', port: found.port, universal: isUniversalPort(found.port) };
      return await install({ ...(await o.plan(found)), asset, version: found.version ?? '', onProgress: o.onProgress }, controller, { staging, dir });
    } catch (error) {
      if (controller.signal.aborted) {
        o.onProgress({ phase: 'cancelled' });
        return { ok: false, message: T('Instalação cancelada. Nenhum arquivo foi mantido.') };
      }
      const e = error as { stderr?: string; message?: string };
      const text = (e.stderr || e.message || String(error)).trim();
      const av = text.split(/\r?\n/).find(l => AV_TEXT.test(l));
      return fail(av ? antivirusMessage(av.trim()) : /ENOSPC/.test(text) ? T('Espaço em disco esgotado durante a instalação. Nada foi instalado.') : T('Falha na instalação: {v0}', { v0: text.split(/\r?\n/)[0] }));
    } finally {
      await fsp.rm(staging, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(error => log('warn', `Pasta temporária da importação não apagada (${staging}):`, error));
    }
  });
}

/** O BUILD.txt de uma build importada diz que ela veio do usuário, e não da página do port. */
async function adoptLocal(dir: string, port: LarpPort, version: string): Promise<void> {
  if (port === 'larpcity') return;
  if (port === 'mandy') await settleMandyNative(dir);
  await writePortBuild(dir, port, version);
  const p = larpPaths(dir);
  await fsp.writeFile(p.build, (await fsp.readFile(p.build, 'utf8')).replace(/^Source: .*$/m, 'Source: imported by the user'), 'utf8');
  if ((port === 'vodka' || port === 'vodka-rdna') && !fs.existsSync(p.options)) await fsp.writeFile(p.options, VODKA_OPTIONS_INI, 'utf8');
}

/** Os saves que a pasta importada já traz contra os da instalação de agora: ficam os mais novos, sem misturar os dois. */
async function keepNewestSaves(dir: string, from: string): Promise<string | null> {
  const mine = treeStats(path.join(dir, 'data', '7952987A', 'saves')).newest;
  if (!mine) return from;
  if (mine >= treeStats(path.join(from, 'data', '7952987A', 'saves')).newest) return null;
  await fsp.rm(path.join(dir, 'data'), { recursive: true, force: true });
  return from;
}

async function install(job: InstallJob, controller: AbortController, local?: LocalBuild): Promise<InstallResult> {
  const { asset, onProgress } = job;
  const parentDir = job.targetDir ? path.dirname(job.targetDir) : job.parentDir;
  const stamp = Date.now();
  const staging = local?.staging ?? path.join(parentDir, `.vice-station-download-${stamp}`);
  // Nome fixo por fabricante ("Larp AMD", "Larp NVIDIA", "Larp Intel Arc"): fácil de achar e o mesmo a cada versão.
  // Numa atualização, a versão nova entra na própria pasta da instalação atual, com o mesmo nome.
  const port: LarpPort = asset.port ?? 'larpcity';
  // Nome da build exata para o log ("LARP City AMD", "Vodka AMD", "VIctory Bogdy"...).
  const buildName = portBuildName(port, asset.variant);
  const finalDir = job.targetDir ?? modeFolder(parentDir, asset.variant, port, job.mode);
  let previousDir: string | null = null;
  const zipFile = path.join(staging, asset.name);
  const extractDir = path.join(staging, 'extract');
  const fail = (message: string): InstallResult => {
    // Toda falha vai para o log: sem isso, uma instalação que não termina não deixa pista.
    log('warn', `Instalação do ${buildName} (${asset.name}) não concluída: ${message}`);
    onProgress({ phase: 'error', message });
    return { ok: false, message };
  };

  try {
    // 1. Pasta e espaço
    onProgress({ phase: 'preparing' });
    if (asset.kind !== 'FULL') return fail('Somente builds FULL podem ser instaladas.');
    if (!path.isAbsolute(parentDir) || !fs.existsSync(parentDir)) return fail(T('A pasta de instalação não existe.'));
    if (fs.existsSync(finalDir) && (await fsp.readdir(finalDir)).length > 0) {
      // Uma instalação anterior do LARP é guardada com a versão no nome; qualquer outra pasta não é tocada.
      if (!fs.existsSync(path.join(finalDir, 'BUILD.txt')) && !fs.existsSync(path.join(finalDir, LMB_LAUNCHER)) && !hasPortExe(finalDir)) {
        return fail(T('Já existe uma pasta "{v0}" em {v1} que não é uma instalação do LARP City. Escolha outra pasta ou renomeie essa.', { v0: path.basename(finalDir), v1: parentDir }));
      }
      previousDir = finalDir;
    }
    // O Suspect Nativo e o Darner são um programa só, sem pacote para extrair.
    const bare = /\.exe$/i.test(asset.name);
    if (!local) {
      const free = await freeBytes(parentDir);
      const estimate = asset.size * 4 + SAFETY_BYTES;
      if (free !== null && free < estimate) {
        return fail(T('Espaço insuficiente em {v0}: livres {v1} GB, necessários cerca de {v2} GB.', { v0: parentDir, v1: (free / 1024 ** 3).toFixed(1), v2: (estimate / 1024 ** 3).toFixed(1) }));
      }
      await fsp.mkdir(extractDir, { recursive: true });

      // 2. Download (retoma depois de uma queda; o SHA-256 é calculado no arquivo pronto)
      log('info', `Baixando ${asset.name} (${(asset.size / MB).toFixed(0)} MB) para ${staging}`);
      const sources = asset.parts ?? [{ url: asset.url, size: asset.size }];
      let total = asset.size;
      let received = 0;
      let lastEmit = 0;
      for (const [i, source] of sources.entries()) {
        const before = received;
        const got = await fetchToFile(source.url, zipFile, {
          signal: controller.signal,
          append: i > 0,
          onProgress(bytes, size) {
            received = before + bytes;
            if (!asset.parts) total = size ?? asset.size;
            const now = Date.now();
            if (now - lastEmit > 200) {
              lastEmit = now;
              onProgress({ phase: 'downloading', received, total });
            }
          },
        });
        received = before + got;
        if (asset.parts && got !== source.size) return fail(T('O arquivo baixado está corrompido: o SHA-256 não confere com o publicado. Nada foi instalado.'));
      }
      onProgress({ phase: 'downloading', received, total });

      // 3. Verificação
      onProgress({ phase: 'verifying' });
      const actual = (await sha256Of(zipFile)).toLowerCase();
      if (asset.sha256) {
        if (actual !== asset.sha256)
          return fail(port === 'bogdy' || port === 'darner' ? T('O arquivo baixado está corrompido: o SHA-256 não confere com o publicado. Nada foi instalado.') : T('O arquivo baixado está corrompido: o SHA-256 não confere com o publicado no GitHub. Nada foi instalado.'));
      } else {
        log('warn', `Release sem digest SHA-256 para ${asset.name}; a integridade será verificada pelo BUILD.txt.`);
      }

      const needed = bare ? asset.size : await uncompressedSize(zipFile);
      const freeNow = await freeBytes(parentDir);
      if (needed && freeNow !== null && freeNow < needed + SAFETY_BYTES) {
        return fail(T('Espaço insuficiente para extrair: são necessários {v0} GB livres.', { v0: ((needed + SAFETY_BYTES) / 1024 ** 3).toFixed(1) }));
      }

      // 4. Extração
      onProgress({ phase: 'extracting', total: needed ?? undefined });
      try {
        if (bare) await fsp.copyFile(zipFile, path.join(extractDir, port === 'darner' ? DARNER_EXE : SUSPECT_NATIVE_EXE));
        else await execFileAsync(tarExe(), ['-xf', zipFile, '-C', extractDir], { windowsHide: true, timeout: 15 * 60000, maxBuffer: 16 * MB, signal: controller.signal });
      } catch (error) {
        if (controller.signal.aborted) throw error;
        const e = error as { stderr?: string; message?: string };
        const text = (e.stderr || e.message || '').trim();
        const av = text.split(/\r?\n/).find(l => AV_TEXT.test(l));
        if (av) return fail(antivirusMessage(av.trim()));
        return fail(T('Falha ao extrair o pacote: {v0}', { v0: text.split(/\r?\n/)[0] }));
      }

    }

    // 5. Validação pelo BUILD.txt (no VODKA, pelos arquivos do pacote; o BUILD.txt é gravado aqui)
    onProgress({ phase: 'validating' });
    if (local) await adoptLocal(local.dir, port, job.version);
    else if (port === 'clancy') {
      const prepared = await prepareClancy(extractDir, job.version);
      if ('problem' in prepared) return fail(prepared.problem);
    } else if (port === 'bogdy') {
      const prepared = await prepareBogdy(extractDir, job.version);
      if ('problem' in prepared) return fail(prepared.problem);
    } else if (port === 'lmb') {
      const prepared = await prepareLmb(extractDir, job.version);
      if ('problem' in prepared) return fail(prepared.problem);
    } else if (port === 'suspect') {
      const prepared = await prepareSuspect(extractDir, job.version, job.mode ?? (bare ? 'native' : 'legacy'));
      if ('problem' in prepared) return fail(prepared.problem);
    } else if (port === 'tequila') {
      const prepared = await prepareTequila(extractDir, job.version);
      if ('problem' in prepared) return fail(prepared.problem);
    } else if (port === 'mandy' || port === 'darner') {
      const prepared = await (port === 'mandy' ? prepareMandy : prepareDarner)(extractDir, job.version);
      if ('problem' in prepared) return fail(prepared.problem);
    } else if (port === 'vodka' || port === 'vodka-rdna') {
      const prepared = await prepareVodka(extractDir, job.version, port);
      if ('problem' in prepared) return fail(prepared.problem);
    }
    const buildDir = local ? local.dir : await findBuildDir(extractDir);
    if (local && !fs.existsSync(path.join(local.dir, 'BUILD.txt'))) return fail(T('O pacote não contém BUILD.txt. Nada foi instalado.'));
    if (!buildDir) return fail(T('O pacote não contém BUILD.txt. Nada foi instalado.'));
    const info = await inspectLarp(buildDir, job.detectedVendor);
    if (info.build?.kind !== 'FULL') return fail(T('O BUILD.txt indica um pacote {v0}, não FULL. Nada foi instalado.', { v0: info.build?.kind ?? 'desconhecido' }));
    // Pacote universal (Clancy): não há fabricante a conferir.
    if (!asset.universal && info.build.vendor !== asset.variant) return fail(T('O BUILD.txt indica uma build {v0}, mas era esperada {v1}. Nada foi instalado.', { v0: info.build.vendor ?? '?', v1: asset.variant }));
    if ((info.build.port ?? 'larpcity') !== port) return fail(T('O pacote baixado não é do port esperado. Nada foi instalado.'));
    // O motor nativo do LARP More Better só ganha o larp.exe no preparo do launcher dele.
    const mainExe = port === 'lmb' && folderMode(buildDir) === 'native' ? path.join(buildDir, LMB_LAUNCHER) : larpPaths(buildDir).larpExe;
    if (!fs.existsSync(mainExe)) {
      if (port === 'suspect' || port === 'tequila' || port === 'mandy' || port === 'darner' || port === 'cnf') return fail(missingExe(PORT_NAMES[port], path.basename(mainExe)));
      if (port === 'clancy') return fail(T('O pacote do Clancy não contém o bin\\clancy.exe. O mais provável é que o antivírus o tenha removido. Nada foi instalado.'));
      return fail(T('O bin\\larp.exe não estava na pasta logo depois da extração. O mais provável é que o Windows Defender (ou outro antivírus) o tenha colocado em quarentena. Nada foi instalado. Veja em Segurança do Windows → Proteção contra vírus e ameaças → Histórico de proteção; se o arquivo for do pacote oficial do LARP, permita-o e tente de novo.'));
    }
    if (!info.ok) return fail(T('Validação falhou: {v0}', { v0: info.problems.join(' ') }));
    if (info.integrity !== 'ok') log('warn', 'Integridade do larp.exe não verificável pelo BUILD.txt:', info.integrity);

    // 6. Migração opcional
    let migrated: string[] = [];
    // Os saves do CNF ficam fora da pasta dele e noutro formato: não há o que trazer de outro port.
    const from = job.migrateFrom && fs.existsSync(job.migrateFrom) && !(port === 'cnf' && job.migrateMode === 'saves-only') ? (local ? await keepNewestSaves(buildDir, job.migrateFrom) : job.migrateFrom) : null;
    if (from) {
      onProgress({ phase: 'migrating' });
      migrated = job.migrateMode === 'saves-only' ? await migrateSavesOnly(from, buildDir) : await migrate(from, buildDir);
    }

    // 6b. VODKA: componentes de terceiros, pelo get-runtimes.ps1 do pacote (confere hash e assinatura).
    // Uma falha aqui não desfaz a instalação: o VIceStation tenta de novo antes de abrir o jogo.
    let runtimesNote = '';
    if (port === 'clancy' || port === 'bogdy' || port === 'suspect' || port === 'tequila' || port === 'mandy' || port === 'darner') {
      onProgress({ phase: 'runtimes' });
      try {
        const nvidia = job.nvidia ?? job.detectedVendor === 'NVIDIA';
        const notes =
          port === 'suspect' || port === 'darner'
            ? await (port === 'darner' ? installDarnerParts : installSuspectParts)(buildDir, job.cardVendor ?? job.detectedVendor, controller.signal)
            : await { bogdy: installBogdyRuntimes, clancy: installClancyRuntimes, tequila: installTequilaRuntimes, mandy: installMandyRuntimes }[port](buildDir, nvidia, controller.signal);
        if (notes.length) runtimesNote = ' ' + notes.join(' ');
      } catch (error) {
        if (controller.signal.aborted) throw error;
        runtimesNote = ' ' + (error instanceof Error ? error.message : String(error)) + ' ' + T('O VIceStation tenta de novo ao abrir o jogo.');
      }
    } else if (port === 'vodka' || port === 'vodka-rdna') {
      onProgress({ phase: 'runtimes' });
      try {
        await installRuntimes(buildDir, controller.signal);
      } catch (error) {
        if (controller.signal.aborted) throw error;
        runtimesNote = ' ' + (error instanceof Error ? error.message : String(error)) + ' ' + T('O VIceStation tenta de novo ao abrir o jogo.');
      }
    }

    // 7. Mover para o destino final e limpar
    onProgress({ phase: 'finishing' });
    let keptAs: string | null = null;
    if (previousDir) {
      await stopPreparing(previousDir); // o motor nativo pode estar preparando arquivos em segundo plano
      keptAs = await previousName(parentDir, previousDir, path.basename(finalDir));
      await renameLarpDir(previousDir, keptAs); // solta as vigias do VIceStation e tenta de novo se estiver ocupada
    } else if (fs.existsSync(finalDir)) {
      await fsp.rmdir(finalDir); // pasta vazia
    }
    try {
      await fsp.rename(buildDir, finalDir);
    } catch (error) {
      if (keptAs) await renameLarpDir(keptAs, finalDir).catch(() => {}); // devolve a instalação anterior ao lugar
      throw error;
    }
    await fsp.rm(staging, { recursive: true, force: true });

    if (port === 'lmb' && keptAs) await moveConverted(keptAs, finalDir).catch(error => log('warn', 'O motor nativo já preparado não foi levado para a versão nova:', error));

    // VODKA/RDNA: o cache de shaders da versão anterior segue para a nova (mesmo disco: só muda de pasta).
    // A DELUXE do VIctory Bogdy usa um cache próprio (cache-deluxe); os dois seguem, para a volta não preparar tudo de novo.
    for (const name of port !== 'larpcity' && keptAs ? ['cache', 'cache-deluxe'] : []) {
      if (!fs.existsSync(path.join(keptAs!, name)) || fs.existsSync(path.join(finalDir, name))) continue;
      await fsp.rename(path.join(keptAs!, name), path.join(finalDir, name)).catch(error => log('warn', `Cache de shaders (${name}) não foi reaproveitado:`, error));
    }
    if (port === 'vodka' || port === 'vodka-rdna' || port === 'tequila') {
      const gameDir = fs.existsSync(larpPaths(finalDir).gameDirTxt) ? fs.readFileSync(larpPaths(finalDir).gameDirTxt, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)[0].trim() || null : null;
      await syncLauncherConfig(finalDir, gameDir);
    }

    // A versão anterior vira uma cópia leve (bin\ e arquivos; sem shaders, saves e logs) na pasta de cópias do port dela.
    let backupNote = '';
    if (keptAs) {
      try {
        const slim = await slimPrevious(keptAs, finalDir, path.basename(finalDir));
        backupNote =
          (slim.backup ? T(' A versão anterior foi guardada em "{v0}" (só bin e arquivos).', { v0: `${path.basename(path.dirname(slim.backup))}\\${path.basename(slim.backup)}` }) : '') +
          (slim.keptData ? T(' Saves da versão anterior que não estavam na nova ficaram em "{v0}".', { v0: path.basename(slim.keptData) }) : '');
        await pruneBackups(finalDir);
      } catch (error) {
        log('warn', 'Não foi possível criar a cópia leve da versão anterior; ela ficou inteira:', error);
        backupNote = T(' A versão anterior foi mantida em "{v0}".', { v0: path.basename(keptAs) });
      }
    }
    const extra = (migrated.length ? T(' Copiado da instalação anterior: {v0}.', { v0: migrated.join(', ') }) : '') + backupNote + runtimesNote;
    log('info', `${buildName} instalado em ${finalDir}.${extra}`);
    onProgress({ phase: 'done', message: finalDir });
    return { ok: true, larpDir: finalDir, message: T('{v0} instalado em {v1}.{v2}', { v0: info.build.title, v1: finalDir, v2: extra }) };
  } catch (error) {
    if (controller.signal.aborted) {
      onProgress({ phase: 'cancelled' });
      log('info', `Instalação do ${buildName} cancelada pelo usuário.`);
      return { ok: false, message: T('Instalação cancelada. Nenhum arquivo foi mantido.') };
    }
    log('error', `Instalação do ${buildName} falhou:`, error);
    const msg = error instanceof Error ? error.message : String(error);
    return fail(/ENOSPC/.test(msg) ? T('Espaço em disco esgotado durante a instalação. Nada foi instalado.') : T('Falha na instalação: {v0}', { v0: msg }));
  } finally {
    // Cancelado, um programa do pacote ainda pode segurar um arquivo por instantes. O que restar sai na próxima limpeza (leftovers.ts).
    await fsp.rm(staging, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(error => log('warn', `Pasta temporária da instalação não apagada (${staging}):`, error));
  }
}
