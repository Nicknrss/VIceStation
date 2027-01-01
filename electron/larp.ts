/**
 * Integração com uma pasta do LARP City (camada de compatibilidade de github.com/larpcity/larp).
 *
 * Estrutura esperada de uma build (ex.: "Larp AMD 1.3.0"):
 *   BUILD.txt            versão, fabricante, FULL/UPDATE, commit e SHA-256 do larp.exe
 *   options.ini          frame_rate, stream_budget (+ fsr_fg_version nas builds AMD)
 *   game-dir.txt         pasta do jogo (escrito por configure.cmd / bin\configure.ps1)
 *   series-x.cmd / series-s.cmd → bin\launch.ps1 [-SeriesS]
 *   bin\larp.exe, bin\launch.ps1, bin\configure.ps1
 *   data\ (saves), cache\ (shaders), logs\play.log
 *
 * Os scripts executados são apenas bin\configure.ps1 e bin\launch.ps1 da pasta escolhida pelo usuário,
 * e só depois de o SHA-256 do larp.exe conferir com o BUILD.txt. Nenhum comando vem de fora.
 *
 * Pasta do Vodka Continued, como sai do vodka-continued-win64.zip:
 *   vodka-continued.exe, vodka-continued-launcher.exe, native\, shader-replace\, scripts\get-runtimes.ps1, CHANGELOG.md
 *   + o que o get-runtimes.ps1 baixa: D3D12\, dlss\, streamline\, mfg\, fsr\, SDL3.dll
 * Ele não traz BUILD.txt nem launch.ps1: o VIceStation grava um BUILD.txt próprio (versão e SHA-256 do
 * executável), escreve o game-dir.txt e abre o executável direto (vodka.ts), com saves em data\. As pastas do VODKA
 * antigo (vodka.exe) continuam reconhecidas e jogáveis até a atualização para o Vodka Continued.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type { RenderMode } from '../shared/render-mode';
import { versionLabel } from '../shared/versions';
import { DARNER_FORGE, DARNER_REPO, MANDY_REPO, portBuildName, PORT_NAMES, SUSPECT_REPO, TEQUILA_REPO, VODKA_FORGE, VODKA_REPO, type LarpBuild, type LarpInfo, type LarpOptionKey, type LarpPort } from '../shared/types';

import { T } from './i18n';
export const OPTION_RULES: Record<LarpOptionKey, { test: RegExp; hint: string }> = {
  frame_rate: { test: /^(30|40|60)$/, hint: '30, 40 ou 60' },
  stream_budget: { test: /^(default|[1-9][0-9]{0,6})$/, hint: 'default ou um número de MB (ex.: 2000)' },
  fsr_fg_version: { test: /^(default|[0-9]+(\.[0-9]+){0,2})$/, hint: 'default ou uma versão (ex.: 3.1)' },
};

/** O executável do VIctory Bogdy, na raiz do pacote (um só para qualquer placa, apesar do nome). */
export const BOGDY_EXE = 'victory-amd.exe';

/** O executável do Vodka Continued e o do VODKA antigo (instalações ainda não atualizadas), na raiz do pacote. */
export const VODKA_EXE = 'vodka-continued.exe';
export const OLD_VODKA_EXE = 'vodka.exe';
export const hasVodkaExe = (dir: string) => fs.existsSync(path.join(dir, VODKA_EXE)) || fs.existsSync(path.join(dir, OLD_VODKA_EXE));
/** O executável do VODKA desta pasta; numa pasta sem nenhum, o nome atual. */
const vodkaExeOf = (dir: string) => path.join(dir, !fs.existsSync(path.join(dir, VODKA_EXE)) && fs.existsSync(path.join(dir, OLD_VODKA_EXE)) ? OLD_VODKA_EXE : VODKA_EXE);

/** Programa da DELUXE do VIctory Bogdy em native\\. O jogo em si roda num victory-amd.exe gerado ali (visto na RX 9070 XT). */
export const DELUXE_EXE = 'bogdy-native.exe';
/** O programa da edição NVIDIA do motor nativo do VIctory Bogdy (V1.1 em diante). */
export const BOGDY_NVIDIA_EXE = 'victory-nvidia.exe';
/**
 * A edição do motor nativo do VIctory Bogdy na pasta, ou null (motor de sempre ou outro port). A marca vem na raiz do pacote: o
 * deluxe.json na edição AMD (V3.2 DELUXE e V3.3 em diante), o nativa.json na NVIDIA.
 */
export function bogdyNative(dir: string): 'AMD' | 'NVIDIA' | null {
  const has = (f: string) => fs.existsSync(path.join(dir, f));
  if (has('deluxe.json') && has(BOGDY_EXE)) return 'AMD';
  return has('nativa.json') && has(BOGDY_NVIDIA_EXE) ? 'NVIDIA' : null;
}
export const isDeluxeDir = (dir: string): boolean => bogdyNative(dir) !== null;
const hasBogdyExe = (dir: string) => fs.existsSync(path.join(dir, BOGDY_EXE)) || fs.existsSync(path.join(dir, BOGDY_NVIDIA_EXE));
/** O programa do VIctory Bogdy desta pasta. */
const bogdyExeOf = (dir: string) => path.join(dir, fs.existsSync(path.join(dir, BOGDY_NVIDIA_EXE)) && !fs.existsSync(path.join(dir, BOGDY_EXE)) ? BOGDY_NVIDIA_EXE : BOGDY_EXE);
/** O launcher do LARP More Better, na raiz do pacote. */
export const LMB_LAUNCHER = 'larp-launcher.exe';
/**
 * O bin\version.json só existe no LARP More Better (o LARP City não o tem). Da 0.9 em diante (motor nativo) ele sumiu: a
 * versão está no release-manifest.json da raiz, e o larp.exe só aparece, na raiz, depois do preparo ("Native Setup").
 */
const isLmbNative = (dir: string) => fs.existsSync(path.join(dir, LMB_LAUNCHER)) && fs.existsSync(path.join(dir, 'release-manifest.json')) && !fs.existsSync(path.join(dir, 'bin', 'larp.exe'));
const isLmb = (dir: string) => fs.existsSync(path.join(dir, LMB_LAUNCHER)) && (fs.existsSync(path.join(dir, 'bin', 'version.json')) || isLmbNative(dir));

/** O Suspect: um motor por pasta. O Classic tinha outro nome até a 2.x; o Native é um .exe só, com este nome aqui. */
export const SUSPECT_CLASSIC_EXES = ['suspect-classic.exe', 'victory-suspect.exe'];
export const SUSPECT_NATIVE_EXE = 'suspect-native.exe';
/** Sem os dois: null. A native\\ gerada pelo motor também tem um suspect-native.exe, mas não é a pasta do port. */
const suspectExe = (dir: string): string | null =>
  path.basename(dir).toLowerCase() === 'native' ? null : ([...SUSPECT_CLASSIC_EXES, SUSPECT_NATIVE_EXE].find(n => fs.existsSync(path.join(dir, n))) ?? null);

/** O Tequila: os dois motores pelo mesmo tequila.exe. */
export const TEQUILA_EXE = 'tequila.exe';
const isTequila = (dir: string) => fs.existsSync(path.join(dir, TEQUILA_EXE)) && (fs.existsSync(path.join(dir, 'shader-replace')) || fs.existsSync(path.join(dir, 'tequila-launcher.exe')));

/** O Mandy: os dois motores pelo mesmo leonida.exe, e o nativo inteiro (ou nenhum arquivo dele) em native\\. */
export const MANDY_EXE = 'leonida.exe';
/** O jogo que o motor nativo do Mandy cria no cache e abre, com o leonida.exe à espera. */
export const MANDY_GAME_EXE = 'leonida-native-game.exe';
export const MANDY_NATIVE_FILES = ['native/leonida-native.exe', 'native/leonida_native.dll', 'native/make-pack.exe', 'native/D3D12/D3D12Core.dll'];
const isMandy = (dir: string) => fs.existsSync(path.join(dir, MANDY_EXE));
/** O Darner: um .exe só. A native\\ que ele cria também tem um darner.exe, mas não é a pasta do port. */
export const DARNER_EXE = 'darner.exe';
/** O CNF: bin\\cnf.exe, e a versão é o commit ("cnf-ee424ca0e9"). */
export const CNF_EXE = 'cnf.exe';
const isCnf = (dir: string) => fs.existsSync(path.join(dir, 'bin', CNF_EXE));
const isDarner = (dir: string) => path.basename(dir).toLowerCase() !== 'native' && fs.existsSync(path.join(dir, DARNER_EXE));

/** O motor da pasta, nos ports com uma pasta por motor (Suspect, LARP More Better e VIctory Bogdy) e nos que só têm o nativo (Darner e CNF). */
export function folderMode(dir: string): RenderMode | undefined {
  if (portOf(dir) === 'bogdy') return isDeluxeDir(dir) ? 'native' : 'legacy';
  if (isLmb(dir)) return isLmbNative(dir) ? 'native' : 'legacy';
  if (['darner', 'cnf'].includes(portOf(dir))) return 'native';
  const exe = suspectExe(dir);
  return exe ? (exe === SUSPECT_NATIVE_EXE ? 'native' : 'legacy') : undefined;
}

/** A pasta tem o programa de algum port, mesmo sem BUILD.txt? */
export const hasPortExe = (dir: string): boolean =>
  hasVodkaExe(dir) || fs.existsSync(path.join(dir, 'bin', 'clancy.exe')) || hasBogdyExe(dir) || isLmb(dir) || !!suspectExe(dir) || isTequila(dir) || isMandy(dir) || isDarner(dir) || isCnf(dir);

/**
 * De qual port é a pasta. VIctory Bogdy: victory-amd.exe na raiz. Clancy: bin\clancy.exe (o pacote traz também Clancy Launcher.exe e VERSION).
 * Vodka Continued (NVIDIA ou AMD): vodka-continued.exe, ou o vodka.exe de antes, sem o bin\larp.exe do LARP City.
 */
export function portOf(dir: string): LarpPort {
  if (fs.existsSync(path.join(dir, 'bin', 'clancy.exe'))) return 'clancy';
  if (hasBogdyExe(dir)) return 'bogdy';
  // Antes do LARP City: o LARP More Better também tem bin\larp.exe.
  if (isLmb(dir)) return 'lmb';
  if (suspectExe(dir)) return 'suspect';
  if (isTequila(dir)) return 'tequila';
  if (isMandy(dir)) return 'mandy';
  if (isDarner(dir)) return 'darner';
  if (isCnf(dir)) return 'cnf';
  if (fs.existsSync(path.join(dir, 'bin', 'larp.exe')) || !hasVodkaExe(dir)) return 'larpcity';
  // AMD: o "Port: vodka-rdna" do BUILD.txt, o scripts\shader-pack.sha256 que só ele traz, ou o nome da pasta.
  try {
    const text = fs.readFileSync(path.join(dir, 'BUILD.txt'), 'utf8').replace(/^﻿/, '');
    // Com o BUILD.txt do VIceStation, a linha Port decide sozinha.
    if (/^Port:\s*vodka\s*$/im.test(text)) return 'vodka';
    if (/^VODKA[\s-]+RDNA\b/i.test(text.split(/\r?\n/)[0] ?? '') || /^Vodka\s+(?:Continued\s+)?AMD\b/i.test(text.split(/\r?\n/)[0] ?? '') || /^Port:\s*vodka-rdna\s*$/im.test(text)) return 'vodka-rdna';
  } catch {
    /* sem BUILD.txt legível: valem os marcadores abaixo */
  }
  if (fs.existsSync(path.join(dir, 'scripts', 'shader-pack.sha256')) || /rdna|vodka[\s-]*(?:continued[\s-]*)?amd/i.test(path.basename(dir))) return 'vodka-rdna';
  return 'vodka';
}

export const larpPaths = (dir: string) => {
  const port = portOf(dir);
  const clancy = port === 'clancy';
  const lmb = port === 'lmb';
  const lmbNative = lmb && isLmbNative(dir);
  const inBin = clancy || port === 'cnf' || (lmb && !lmbNative);
  const mode = folderMode(dir);
  return {
  port,
  /** Só nos ports com uma pasta por motor. */
  mode,
  /** O executável do port: bin\larp.exe (LARP City), vodka-continued.exe (Vodka Continued) ou bin\clancy.exe (Clancy). */
  larpExe: port === 'suspect' ? path.join(dir, suspectExe(dir) ?? SUSPECT_NATIVE_EXE) : port === 'tequila' ? path.join(dir, TEQUILA_EXE) : port === 'mandy' ? path.join(dir, MANDY_EXE) : port === 'darner' ? path.join(dir, DARNER_EXE) : port === 'cnf' ? path.join(dir, 'bin', CNF_EXE) : lmbNative ? path.join(dir, 'larp.exe') : port === 'bogdy' ? bogdyExeOf(dir) : clancy ? path.join(dir, 'bin', 'clancy.exe') : port !== 'larpcity' && !lmb ? vodkaExeOf(dir) : path.join(dir, 'bin', 'larp.exe'),
  vodkaExe: vodkaExeOf(dir),
  /** Vodka Continued (true) ou uma instalação do VODKA antigo (false). */
  continued: fs.existsSync(path.join(dir, VODKA_EXE)),
  /** O renderer nativo experimental do Vodka Continued. */
  nativeExe: path.join(dir, 'native', 'vodka-native.exe'),
  clancyExe: path.join(dir, 'bin', 'clancy.exe'),
  bogdyExe: bogdyExeOf(dir),
  /** build-info.json do VIctory Bogdy (SHA-256 do executável publicado). */
  buildInfo: path.join(dir, 'build-info.json'),
  /** launcher.ini do Clancy Launcher (as escolhas dele, que o VIceStation também usa). */
  clancyIni: path.join(dir, 'launcher.ini'),
  /** VERSION do pacote do Clancy (uma linha, ex.: 1.9.0). */
  versionFile: path.join(dir, 'VERSION'),
  shaderReplace: inBin ? path.join(dir, 'bin', 'shader-replace') : path.join(dir, 'shader-replace'),
  runtimesScript: path.join(dir, 'scripts', 'get-runtimes.ps1'),
  d3d12Core: inBin ? path.join(dir, 'bin', 'D3D12', 'D3D12Core.dll') : path.join(dir, 'D3D12', 'D3D12Core.dll'),
  launcherConfig: path.join(dir, 'launcher-config.json'),
  changelog: path.join(dir, 'CHANGELOG.md'),
  build: path.join(dir, 'BUILD.txt'),
  options: path.join(dir, 'options.ini'),
  gameDirTxt: path.join(dir, 'game-dir.txt'),
  seriesX: path.join(dir, 'series-x.cmd'),
  seriesS: path.join(dir, 'series-s.cmd'),
  bin: path.join(dir, 'bin'),
  launchPs1: path.join(dir, 'bin', 'launch.ps1'),
  configurePs1: path.join(dir, 'bin', 'configure.ps1'),
  /** O log do motor. No LARP More Better, o launcher dele o grava em play.log.err. */
  playLog: path.join(dir, 'logs', lmb ? 'play.log.err' : 'play.log'),
  logsDir: path.join(dir, 'logs'),
  };
};

/** Os executáveis que podem ser o jogo aberto: o LARP More Better tem um só para os Ryzen Zen 5. */
export const larpExes = (dir: string): string[] => {
  const p = larpPaths(dir);
  if (p.port === 'suspect' && p.mode === 'native') return [path.join(dir, 'native', SUSPECT_NATIVE_EXE), p.larpExe];
  if (p.port === 'suspect') return [p.larpExe, path.join(dir, 'suspect-classic-znver5.exe')].filter((f, i) => !i || fs.existsSync(f));
  if (p.port === 'tequila') return [p.larpExe, path.join(dir, 'native', TEQUILA_EXE)];
  if (p.port === 'darner') return [path.join(dir, 'native', DARNER_EXE), p.larpExe];
  if (p.port === 'mandy') return [p.larpExe, path.join(dir, 'cache', 'native', 'program', MANDY_GAME_EXE)];
  const clancyGame = path.join(p.bin, 'native', 'clancy-game.exe');
  if (p.port === 'clancy' && fs.existsSync(clancyGame)) return [p.larpExe, clancyGame];
  const zen5 = path.join(p.bin, 'larp-znver5.exe');
  if (p.port === 'lmb' && fs.existsSync(zen5)) return [p.larpExe, zen5];
  if (isDeluxeDir(dir)) return [p.larpExe, path.join(dir, 'native', path.basename(p.larpExe)), path.join(dir, 'native', DELUXE_EXE)];
  // O renderer nativo do Vodka Continued desenha num processo próprio.
  if ((p.port === 'vodka' || p.port === 'vodka-rdna') && fs.existsSync(p.nativeExe)) return [p.larpExe, p.nativeExe, path.join(path.dirname(p.nativeExe), 'hustler.exe')];
  return [p.larpExe];
};

/** Lê um arquivo de texto removendo o BOM que o PowerShell 5.1 grava com -Encoding utf8. */
async function readText(file: string): Promise<string | null> {
  try {
    return (await fsp.readFile(file, 'utf8')).replace(/^\uFEFF/, '');
  } catch {
    return null;
  }
}

export function parseBuildTxt(text: string): LarpBuild {
  const lines = text.split(/\r?\n/);
  const title = (lines[0] ?? '').trim();
  const field = (name: string) => {
    const line = lines.find(l => l.toLowerCase().startsWith(name.toLowerCase() + ':'));
    return line ? line.slice(line.indexOf(':') + 1).trim() : null;
  };
  const vendorText = /\bWindows\s+(AMD|NVIDIA|Intel(?:\s+Arc)?)\b/i.exec(title)?.[1]?.toUpperCase();
  const vendor: LarpBuild['vendor'] | undefined = vendorText?.startsWith('INTEL') ? 'Intel' : (vendorText as LarpBuild['vendor'] | undefined);
  const kind = /\((FULL|UPDATE)\)/i.exec(title)?.[1]?.toUpperCase() as LarpBuild['kind'] | undefined;
  const sha = field('larp.exe SHA-256') ?? field(`${VODKA_EXE} SHA-256`) ?? field(`${OLD_VODKA_EXE} SHA-256`) ?? field('clancy.exe SHA-256') ?? field(`${BOGDY_EXE} SHA-256`) ?? field(`${BOGDY_NVIDIA_EXE} SHA-256`) ?? [...SUSPECT_CLASSIC_EXES, SUSPECT_NATIVE_EXE, TEQUILA_EXE, MANDY_EXE, DARNER_EXE, CNF_EXE].map(n => field(`${n} SHA-256`)).find(Boolean) ?? null;
  const portField = field('Port')?.toLowerCase();
  const port: LarpPort =
    portField === 'lmb' || portField === 'suspect' || portField === 'tequila' || portField === 'mandy' || portField === 'darner' || portField === 'cnf'
      ? portField
      : portField === 'bogdy' || /^VIctory Bogdy\b/i.test(title)
      ? 'bogdy'
      : portField === 'clancy' || /^Clancy\b/i.test(title)
      ? 'clancy'
      : portField === 'vodka-rdna' || /^VODKA[\s-]+RDNA\b/i.test(title) || /^Vodka\s+(?:Continued\s+)?AMD\b/i.test(title)
        ? 'vodka-rdna'
        : /^VODKA\b/i.test(title) || portField === 'vodka'
          ? 'vodka'
          : 'larpcity';
  return {
    title,
    version: /\bv(\d+\.\d+\.\d+(?:\.\d+)?(?:-[0-9A-Za-z.-]+)?)/.exec(title)?.[1] ?? (port === 'cnf' ? field('Commit') : null),
    vendor: vendor ?? null,
    kind: kind ?? null,
    branch: field('Branch'),
    commit: field('Commit'),
    larpExeSha256: sha && /^[0-9a-f]{64}$/i.test(sha) ? sha.toUpperCase() : null,
    port,
  };
}

/**
 * Nome da build instalada na pasta ("LARP City AMD", "Vodka AMD", "Clancy"...), para os textos e o log.
 * Guardado por pasta e data do BUILD.txt: as mensagens chamam isto muitas vezes.
 */
const buildNameCache = new Map<string, { mtime: number; name: string; port: LarpPort }>();
export function installedBuild(dir: string | null | undefined): { port: LarpPort; name: string } {
  if (!dir) return { port: 'larpcity', name: portBuildName('larpcity') };
  const file = path.join(dir, 'BUILD.txt');
  let mtime = -1;
  try {
    mtime = fs.statSync(file).mtimeMs;
  } catch {
    /* sem BUILD.txt: vale só o port da pasta */
  }
  const hit = buildNameCache.get(dir);
  if (hit && hit.mtime === mtime) return hit;
  let port = portOf(dir);
  let vendor: string | null = null;
  if (mtime >= 0) {
    try {
      const b = parseBuildTxt(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
      vendor = b.vendor;
      if (port === 'larpcity') port = b.port;
    } catch {
      /* ilegível: sem fabricante */
    }
  }
  const entry = { mtime, port, name: portBuildName(port, vendor) };
  buildNameCache.set(dir, entry);
  return entry;
}

/** Versão do VODKA pelo CHANGELOG.md do pacote (primeiro "## 0.5.5 — ..."). */
export function vodkaChangelogVersion(text: string): string | null {
  return /^##\s+v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\b/m.exec(text)?.[1] ?? null;
}

/** Primeira linha do BUILD.txt: "Vodka Continued AMD v1.1.2 - Windows AMD (FULL)". No VODKA antigo, sem o "Continued". */
function vodkaTitle(port: 'vodka' | 'vodka-rdna', version: string | null, continued: boolean): string {
  const v = version ? ` v${version}` : '';
  const rdna = port === 'vodka-rdna';
  return `${continued ? PORT_NAMES[port] : rdna ? 'Vodka AMD' : 'VODKA'}${v} - Windows ${rdna ? 'AMD' : 'NVIDIA'} (FULL)`;
}

/** O BUILD.txt que o VIceStation grava numa pasta do Vodka Continued (o pacote oficial não tem). */
export function vodkaBuildTxt(version: string, vodkaExeSha256: string, port: 'vodka' | 'vodka-rdna' = 'vodka', exe: string = VODKA_EXE): string {
  const v = version.replace(/^v/i, '');
  const continued = exe !== OLD_VODKA_EXE;
  return [
    vodkaTitle(port, v, continued),
    `Port: ${port}`,
    `Source: ${continued ? `${VODKA_FORGE}/${VODKA_REPO.owner}/${VODKA_REPO.repo}/releases/tag/vodka-continued-${v}` : `https://git.vodka.build/skuza/vodka/releases/tag/v${v}`}`,
    `${exe} SHA-256: ${vodkaExeSha256.toUpperCase()}`,
    'Written by VIceStation: the package has no BUILD.txt of its own.',
    '',
  ].join('\r\n');
}

/** Grava (ou refaz) o BUILD.txt de uma pasta do Vodka Continued com a versão e o SHA-256 atuais do executável. */
export async function writeVodkaBuild(dir: string, version: string, port: 'vodka' | 'vodka-rdna' = 'vodka'): Promise<void> {
  const exe = vodkaExeOf(dir);
  const sha = await sha256File(exe);
  await fsp.writeFile(path.join(dir, 'BUILD.txt'), vodkaBuildTxt(version, sha, port, path.basename(exe)), 'utf8');
}

/**
 * Pasta extraída à mão numa placa AMD: o inspectLarp a reconhece como a variante AMD pela placa, mas o portOf (só a
 * pasta) diria NVIDIA. O BUILD.txt gravado aqui faz a abertura, os componentes e os ajustes concordarem com a tela.
 */
export async function adoptVodkaBuild(info: LarpInfo): Promise<void> {
  if (!info.ok || info.build?.port !== 'vodka-rdna' || portOf(info.dir) !== 'vodka') return;
  await writeVodkaBuild(info.dir, info.build.version ?? '', 'vodka-rdna').catch(() => {}); // pasta só de leitura: segue como antes
}

/** O BUILD.txt que o VIceStation grava numa pasta do Clancy (o pacote só traz o VERSION). */
export function clancyBuildTxt(version: string, clancyExeSha256: string, tag?: string): string {
  const v = version.replace(/^v/i, '');
  return [
    `Clancy${v && ` v${v}`} - Windows (FULL)`,
    'Port: clancy',
    `Source: https://github.com/ka1qux/clancy-larp/releases/tag/${tag ?? `v${v}`}`,
    `clancy.exe SHA-256: ${clancyExeSha256.toUpperCase()}`,
    'Written by VIceStation: the Clancy package has no BUILD.txt of its own (one package for AMD, NVIDIA and Intel Arc).',
    '',
  ].join('\r\n');
}

export async function writeClancyBuild(dir: string, version: string, tag?: string): Promise<void> {
  const sha = await sha256File(path.join(dir, 'bin', 'clancy.exe'));
  await fsp.writeFile(path.join(dir, 'BUILD.txt'), clancyBuildTxt(version, sha, tag), 'utf8');
}

/** O BUILD.txt que o VIceStation grava numa pasta do VIctory Bogdy (o build-info.json do pacote não diz a versão). */
export function bogdyBuildTxt(version: string, exeSha256: string, tag?: string): string {
  const v = version.replace(/^v/i, '');
  return [
    `VIctory Bogdy${v && ` v${v}`} - Windows (FULL)`,
    'Port: bogdy',
    `Source: https://victorybogdy.xyz/git/victory-bogdy/victory-bogdy/releases/tag/${tag ?? `v${v}`}`,
    `${BOGDY_EXE} SHA-256: ${exeSha256.toUpperCase()}`,
    'Written by VIceStation: the VIctory Bogdy package has no BUILD.txt of its own (one package for every card).',
    '',
  ].join('\r\n');
}

export async function writeBogdyBuild(dir: string, version: string, tag?: string): Promise<void> {
  const sha = await sha256File(bogdyExeOf(dir));
  await fsp.writeFile(path.join(dir, 'BUILD.txt'), bogdyBuildTxt(version, sha, tag), 'utf8');
}

/** O BUILD.txt que o VIceStation grava na raiz do LARP More Better (o dele fica em bin\, em outro formato). */
export function lmbBuildTxt(version: string, exeSha256: string, tag?: string): string {
  const v = version.replace(/^v/i, '');
  return [
    `LARP More Better${v && ` v${v}`} - Windows (FULL)`,
    'Port: lmb',
    `Source: https://github.com/larp-more-better/larp-more-better/releases/tag/${tag ?? `v${v}`}`,
    `larp.exe SHA-256: ${exeSha256.toUpperCase()}`,
    'Written by VIceStation (one package for AMD, NVIDIA and Intel Arc).',
    '',
  ].join('\r\n');
}

/** BUILD.txt do Suspect, do Tequila, do Mandy e do Darner, no mesmo formato dos outros. */
function ownBuildTxt(o: { name: string; port: LarpPort; version: string; exe: string; sha: string; source: string }): string {
  return [
    `${o.name}${o.version ? ` ${versionLabel(o.version)}` : ''} - Windows (FULL)`,
    `Port: ${o.port}`,
    ...(o.port === 'cnf' && o.version ? [`Commit: ${o.version}`] : []),
    `Source: ${o.source}`,
    `${o.exe} SHA-256: ${o.sha.toUpperCase()}`,
    'Written by VIceStation: the package has no BUILD.txt of its own.',
    '',
  ].join('\r\n');
}

export async function writeSuspectBuild(dir: string, version: string): Promise<void> {
  const exe = larpPaths(dir).larpExe;
  const native = folderMode(dir) === 'native';
  const source = `https://github.com/${SUSPECT_REPO.owner}/${SUSPECT_REPO.repo}/releases`;
  await fsp.writeFile(path.join(dir, 'BUILD.txt'), ownBuildTxt({ name: `Suspect ${native ? 'Native' : 'Classic'}`, port: 'suspect', version, exe: path.basename(exe), sha: await sha256File(exe), source }), 'utf8');
}

export async function writeMandyBuild(dir: string, version: string): Promise<void> {
  const source = `https://github.com/${MANDY_REPO.owner}/${MANDY_REPO.repo}/releases/tag/v${version.replace(/^v/i, '')}`;
  await fsp.writeFile(path.join(dir, 'BUILD.txt'), ownBuildTxt({ name: 'Mandy', port: 'mandy', version, exe: MANDY_EXE, sha: await sha256File(path.join(dir, MANDY_EXE)), source }), 'utf8');
}

export async function writeDarnerBuild(dir: string, version: string): Promise<void> {
  const source = `${DARNER_FORGE}/${DARNER_REPO.owner}/${DARNER_REPO.repo}/releases`;
  await fsp.writeFile(path.join(dir, 'BUILD.txt'), ownBuildTxt({ name: 'Darner', port: 'darner', version, exe: DARNER_EXE, sha: await sha256File(path.join(dir, DARNER_EXE)), source }), 'utf8');
}

/** O commit do CNF: no nome do arquivo ou da pasta ("cnf-ee424ca0e9") ou, com a pasta renomeada, dentro do próprio cnf.exe. */
export const cnfCommitIn = (name: string): string | null => /\bcnf-([0-9a-f]{7,40})(?![0-9a-z])/i.exec(name)?.[1].toLowerCase() ?? null;
export async function cnfCommit(dir: string): Promise<string | null> {
  return cnfCommitIn(path.basename(dir)) ?? cnfCommitIn(await fsp.readFile(path.join(dir, 'bin', CNF_EXE), 'latin1').catch(() => ''));
}

export async function writeCnfBuild(dir: string, commit: string): Promise<void> {
  await fsp.writeFile(path.join(dir, 'BUILD.txt'), ownBuildTxt({ name: 'CNF', port: 'cnf', version: commit, exe: CNF_EXE, sha: await sha256File(path.join(dir, 'bin', CNF_EXE)), source: 'imported by the user' }), 'utf8');
}

/** O BUILD.txt do VIceStation na pasta de um port que não traz o seu (todos, menos o LARP City). `version` vazio: desconhecida. */
export async function writePortBuild(dir: string, port: Exclude<LarpPort, 'larpcity'>, version: string): Promise<void> {
  const write = { clancy: writeClancyBuild, bogdy: writeBogdyBuild, lmb: writeLmbBuild, suspect: writeSuspectBuild, tequila: writeTequilaBuild, mandy: writeMandyBuild, darner: writeDarnerBuild, cnf: writeCnfBuild };
  if (port === 'vodka' || port === 'vodka-rdna') await writeVodkaBuild(dir, version, port);
  else await write[port](dir, version);
}

export async function writeTequilaBuild(dir: string, version: string): Promise<void> {
  const source = `https://github.com/${TEQUILA_REPO.owner}/${TEQUILA_REPO.repo}/releases/tag/v${version.replace(/^v/i, '')}`;
  await fsp.writeFile(path.join(dir, 'BUILD.txt'), ownBuildTxt({ name: 'Tequila', port: 'tequila', version, exe: TEQUILA_EXE, sha: await sha256File(path.join(dir, TEQUILA_EXE)), source }), 'utf8');
}

export async function writeLmbBuild(dir: string, version: string, tag?: string): Promise<void> {
  // No motor nativo o larp.exe ainda não existe: vale o launcher, que é quem abre o jogo.
  if (isLmbNative(dir)) {
    const text = lmbBuildTxt(version, await sha256File(path.join(dir, LMB_LAUNCHER)), tag).replace(/^larp\.exe SHA-256/m, `${LMB_LAUNCHER} SHA-256`);
    return fsp.writeFile(path.join(dir, 'BUILD.txt'), text, 'utf8');
  }
  const sha = await sha256File(path.join(dir, 'bin', 'larp.exe'));
  await fsp.writeFile(path.join(dir, 'BUILD.txt'), lmbBuildTxt(version, sha, tag), 'utf8');
}

/** Versão do Clancy pelo VERSION do pacote ("1.9.0"). */
export function clancyVersionOf(text: string | null): string | null {
  return /^\s*v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\s*$/m.exec(text ?? '')?.[1] ?? null;
}

/** Lê os pares `chave = valor` do options.ini (comentários com ; ou #), como o launch.ps1 faz. */
export function parseOptions(text: string): Partial<Record<LarpOptionKey, string>> {
  const out: Partial<Record<LarpOptionKey, string>> = {};
  for (const line of text.split(/\r?\n/)) {
    const t = line.replace(/[;#].*$/, '').trim();
    const eq = t.indexOf('=');
    if (eq < 0) continue;
    const key = t.slice(0, eq).trim().toLowerCase();
    if (key in OPTION_RULES) out[key as LarpOptionKey] = t.slice(eq + 1).trim().toLowerCase();
  }
  return out;
}

/**
 * Atualiza valores no options.ini preservando comentários, ordem e chaves desconhecidas.
 * Só chaves já presentes no arquivo são alteradas (cada build define as suas).
 */
export function applyOptions(text: string, patch: Partial<Record<LarpOptionKey, string>>): string {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  return text
    .split(/\r?\n/)
    .map(line => {
      const m = /^(\s*)([A-Za-z_]+)(\s*=\s*)([^;#]*?)(\s*([;#].*)?)$/.exec(line);
      if (!m) return line;
      const key = m[2].toLowerCase() as LarpOptionKey;
      const value = patch[key];
      return value === undefined ? line : `${m[1]}${m[2]}${m[3]}${value}${m[5] ?? ''}`;
    })
    .join(eol);
}

export async function sha256File(file: string): Promise<string> {
  const hash = createHash('sha256');
  await new Promise<void>((resolve, reject) => {
    fs.createReadStream(file)
      .on('data', chunk => hash.update(chunk))
      .on('end', () => resolve())
      .on('error', reject);
  });
  return hash.digest('hex').toUpperCase();
}

const exists = (p: string) => fs.existsSync(p);

/**
 * Inspeciona a pasta do LARP. Aceita também a pasta-mãe quando ela contém exatamente uma build
 * (ex.: o usuário escolheu "D:\Games" em vez de "D:\Games\Larp").
 */
export async function inspectLarp(input: string, detectedVendor: string | null): Promise<LarpInfo> {
  let dir = path.resolve(input);
  const isPort = (d: string) => exists(path.join(d, 'BUILD.txt')) || hasPortExe(d);
  if (!isPort(dir) && exists(dir)) {
    try {
      const children = (await fsp.readdir(dir, { withFileTypes: true })).filter(d => d.isDirectory() && isPort(path.join(dir, d.name)));
      if (children.length === 1) dir = path.join(dir, children[0].name);
    } catch {
      /* sem permissão para listar: segue com a pasta original e o erro aparece abaixo */
    }
  }
  const p = larpPaths(dir);
  if (p.port === 'clancy') return inspectClancy(dir);
  if (p.port === 'bogdy') return inspectBogdy(dir);
  if (p.port === 'lmb') return inspectLmb(dir);
  if (p.port === 'suspect') return inspectSuspect(dir, detectedVendor);
  if (p.port === 'tequila') return inspectTequila(dir);
  if (p.port === 'mandy') return inspectMandy(dir);
  if (p.port === 'darner') return inspectDarner(dir);
  if (p.port === 'cnf') return inspectCnf(dir);
  if (p.port !== 'larpcity') return inspectVodka(dir, detectedVendor);
  const problems: string[] = [];
  const warnings: string[] = [];
  const files = {
    larpExe: exists(p.larpExe),
    launchPs1: exists(p.launchPs1),
    configurePs1: exists(p.configurePs1),
    optionsIni: exists(p.options),
    seriesX: exists(p.seriesX),
    seriesS: exists(p.seriesS),
  };

  const buildText = await readText(p.build);
  const build = buildText ? parseBuildTxt(buildText) : null;
  if (!build) problems.push(T('BUILD.txt não encontrado: esta não parece ser uma pasta do LARP City.'));
  else {
    if (!build.vendor) problems.push(T('O BUILD.txt não informa o fabricante da build (AMD, NVIDIA ou Intel Arc).'));
    if (!build.version) warnings.push(T('Não foi possível ler a versão no BUILD.txt.'));
    if (build.kind === 'UPDATE') warnings.push(T('Esta pasta veio de um pacote UPDATE. Para instalações limpas use sempre a build FULL.'));
  }
  if (!files.larpExe) problems.push(T('bin\\larp.exe não encontrado.'));
  if (!files.launchPs1) problems.push(T('bin\\launch.ps1 não encontrado.'));
  if (!files.configurePs1) problems.push(T('bin\\configure.ps1 não encontrado.'));
  if (!files.optionsIni) warnings.push(T('options.ini não encontrado; o {port} usará os valores padrão.'));

  let integrity: LarpInfo['integrity'] = 'unknown';
  let actualSha256: string | null = null;
  if (files.larpExe) {
    try {
      actualSha256 = await sha256File(p.larpExe);
      if (build?.larpExeSha256) {
        integrity = actualSha256 === build.larpExeSha256 ? 'ok' : 'mismatch';
        if (integrity === 'mismatch') problems.push(T('O SHA-256 do bin\\larp.exe não confere com o BUILD.txt. O arquivo foi alterado ou está corrompido; baixe a build FULL novamente.'));
      } else warnings.push(T('O BUILD.txt não traz o SHA-256 do larp.exe; a integridade não pôde ser verificada.'));
    } catch {
      problems.push(T('Não foi possível ler bin\\larp.exe.'));
    }
  }

  if (build?.vendor && (detectedVendor === 'AMD' || detectedVendor === 'NVIDIA' || detectedVendor === 'Intel') && build.vendor !== detectedVendor) {
    warnings.push(T('Esta é uma build {v0}, mas a placa de vídeo detectada é {v1}. Use a build FULL {v2}.', { v0: build.vendor, v1: detectedVendor, v2: detectedVendor }));
  }

  const gameDirText = await readText(p.gameDirTxt);
  const gameDir = gameDirText?.split(/\r?\n/)[0]?.trim() || null;
  const optionsText = await readText(p.options);

  return {
    dir,
    ok: problems.length === 0,
    build,
    integrity,
    actualSha256,
    files,
    gameDir,
    options: optionsText ? parseOptions(optionsText) : {},
    problems,
    warnings,
    playLog: exists(p.playLog) ? p.playLog : null,
  };
}

/**
 * Pasta do VODKA. Obrigatórios: vodka.exe e shader-replace\ (o vodka.exe recusa abrir sem ela).
 * Os componentes (D3D12, DLSS, Streamline...) o VIceStation baixa antes de jogar, se faltarem.
 * O SHA-256 do vodka.exe é conferido com o BUILD.txt que o VIceStation gravou; se não bater, o mais
 * provável é que o launcher do próprio VODKA o tenha atualizado: vale a versão do CHANGELOG.md.
 */
async function inspectVodka(dir: string, detectedVendor: string | null): Promise<LarpInfo> {
  const p = larpPaths(dir);
  const problems: string[] = [];
  const warnings: string[] = [];
  const buildText = await readText(p.build);
  // Extraído à mão, sem BUILD.txt: o pacote é um só, então quem diz se é a variante NVIDIA ou AMD é a placa.
  const port = p.port === 'vodka' && p.continued && !buildText && detectedVendor === 'AMD' ? 'vodka-rdna' : (p.port as 'vodka' | 'vodka-rdna');
  const rdna = port === 'vodka-rdna';
  const written = buildText ? parseBuildTxt(buildText) : null;
  const changelogVersion = vodkaChangelogVersion((await readText(p.changelog)) ?? '');
  let integrity: LarpInfo['integrity'] = 'unknown';
  let actualSha256: string | null = null;
  try {
    actualSha256 = await sha256File(p.vodkaExe);
    if (written && written.port !== 'larpcity' && written.larpExeSha256) integrity = actualSha256 === written.larpExeSha256 ? 'ok' : 'mismatch';
  } catch {
    problems.push(T('Não foi possível ler o vodka-continued.exe.'));
  }
  // Com o vodka.exe trocado por fora (o launcher do VODKA se atualiza sozinho), a versão gravada ficou velha.
  const version = integrity === 'ok' ? (written?.version ?? changelogVersion) : (changelogVersion ?? written?.version ?? null);
  if (integrity === 'mismatch') warnings.push(T('O vodka-continued.exe mudou desde que o VIceStation o instalou (o launcher do Vodka Continued pode tê-lo atualizado). A versão mostrada vem do CHANGELOG.md.'));
  const build: LarpBuild = {
    title: vodkaTitle(port, version, p.continued),
    version,
    vendor: rdna ? 'AMD' : 'NVIDIA',
    kind: 'FULL',
    branch: null,
    commit: null,
    larpExeSha256: written?.larpExeSha256 ?? null,
    port,
  };
  if (!exists(p.shaderReplace)) {
    // No fork RDNA antigo os shaders não vêm no zip: o get-runtimes baixa na instalação (sem eles ele nem valida como instalação completa).
    const msg = T('A pasta shader-replace\\ não está ao lado do vodka-continued.exe: extraia o vodka-continued-win64.zip inteiro, ou reinstale o Vodka Continued pela página Atualizações.');
    if (rdna && !p.continued) warnings.push(msg);
    else problems.push(msg);
  }
  if (!exists(p.d3d12Core)) warnings.push(T('Faltam os componentes do Vodka Continued (Direct3D 12, DLSS, Streamline). O VIceStation baixa e confere cada um antes de jogar.'));
  if (rdna) {
    if (detectedVendor === 'NVIDIA' || detectedVendor === 'Intel') warnings.push(T('O Vodka Continued AMD só funciona em placas AMD Radeon. Com {v0}, use o LARP City.', { v0: detectedVendor }));
  } else if (detectedVendor === 'AMD' || detectedVendor === 'Intel') warnings.push(T('O Vodka Continued Nvidia só funciona em placas NVIDIA RTX. Com {v0}, use o LARP City.', { v0: detectedVendor }));
  const gameDirText = await readText(p.gameDirTxt);
  const optionsText = await readText(p.options);
  return {
    dir,
    ok: problems.length === 0,
    build,
    integrity,
    actualSha256,
    files: { larpExe: exists(p.vodkaExe), launchPs1: false, configurePs1: false, optionsIni: !!optionsText, seriesX: false, seriesS: false },
    gameDir: gameDirText?.split(/\r?\n/)[0]?.trim() || null,
    options: optionsText ? parseOptions(optionsText) : {},
    problems,
    warnings,
    playLog: exists(p.playLog) ? p.playLog : null,
  };
}

/**
 * Pasta do Clancy. Obrigatório: bin\clancy.exe. A versão vem do VERSION do pacote; o SHA-256 do clancy.exe é
 * conferido com o BUILD.txt que o VIceStation gravou ao instalar (o Clancy Launcher, aberto à parte, pode ter
 * se atualizado sozinho: aí vale o VERSION). Um pacote só para qualquer placa: sem fabricante no BUILD.
 * Os componentes (Direct3D 12 obrigatório; FSR e DLSS opcionais) o VIceStation baixa antes de jogar.
 */
async function inspectClancy(dir: string): Promise<LarpInfo> {
  const p = larpPaths(dir);
  const problems: string[] = [];
  const warnings: string[] = [];
  const buildText = await readText(p.build);
  const written = buildText ? parseBuildTxt(buildText) : null;
  const packageVersion = clancyVersionOf(await readText(p.versionFile));
  let integrity: LarpInfo['integrity'] = 'unknown';
  let actualSha256: string | null = null;
  try {
    actualSha256 = await sha256File(p.clancyExe);
    if (written?.port === 'clancy' && written.larpExeSha256) integrity = actualSha256 === written.larpExeSha256 ? 'ok' : 'mismatch';
  } catch {
    problems.push(T('Não foi possível ler o bin\\clancy.exe.'));
  }
  const version = packageVersion ?? written?.version ?? null;
  if (integrity === 'mismatch') warnings.push(T('O clancy.exe mudou desde que o VIceStation o instalou (o Clancy Launcher pode tê-lo atualizado). A versão mostrada vem do arquivo VERSION.'));
  if (!exists(p.shaderReplace)) warnings.push(T('A pasta bin\\shader-replace\\ do Clancy não está na pasta: extraia o pacote inteiro ou reinstale o Clancy pela página Atualizações.'));
  if (!exists(p.d3d12Core)) warnings.push(T('Faltam componentes do Clancy (Direct3D 12 e FSR). O VIceStation baixa e confere cada um antes de jogar.'));
  const gameDirText = await readText(p.gameDirTxt);
  return {
    dir,
    ok: problems.length === 0,
    build: {
      title: `Clancy${version ? ` v${version}` : ''} - Windows (FULL)`,
      version,
      vendor: null,
      kind: 'FULL',
      branch: null,
      commit: null,
      larpExeSha256: written?.larpExeSha256 ?? null,
      port: 'clancy',
    },
    integrity,
    actualSha256,
    files: { larpExe: exists(p.clancyExe), launchPs1: false, configurePs1: false, optionsIni: false, seriesX: false, seriesS: false },
    gameDir: gameDirText?.split(/\r?\n/)[0]?.trim() || null,
    options: {},
    problems,
    warnings,
    playLog: exists(p.playLog) ? p.playLog : null,
  };
}

/**
 * Pasta do VIctory Bogdy. Obrigatórios: victory-amd.exe e D3D12\\ (tudo vem no pacote). O SHA-256 do executável é
 * conferido com o BUILD.txt que o VIceStation gravou ou, numa pasta extraída à mão, com o build-info.json do pacote.
 * A versão só existe no BUILD.txt: se o executável foi trocado por fora, ela fica desconhecida.
 */
async function inspectBogdy(dir: string): Promise<LarpInfo> {
  const p = larpPaths(dir);
  const problems: string[] = [];
  const warnings: string[] = [];
  const buildText = await readText(p.build);
  const written = buildText ? parseBuildTxt(buildText) : null;
  let published: string | null = null;
  try {
    const sha = (JSON.parse((await readText(p.buildInfo)) ?? '{}') as { sha256?: unknown }).sha256;
    if (typeof sha === 'string' && /^[0-9a-f]{64}$/i.test(sha)) published = sha.toUpperCase();
  } catch {
    /* build-info.json ilegível: vale o BUILD.txt */
  }
  const own = written?.port === 'bogdy' ? written : null;
  let integrity: LarpInfo['integrity'] = 'unknown';
  let actualSha256: string | null = null;
  try {
    actualSha256 = await sha256File(p.bogdyExe);
    const expected = own?.larpExeSha256 ?? published;
    if (expected) integrity = actualSha256 === expected || actualSha256 === published ? 'ok' : 'mismatch';
  } catch {
    problems.push(T('Não foi possível ler {v0}.', { v0: path.basename(p.bogdyExe) }));
  }
  const replaced = !!own?.larpExeSha256 && !!actualSha256 && actualSha256 !== own.larpExeSha256;
  const version = replaced ? null : (own?.version ?? null);
  if (replaced) warnings.push(T('O {v0} foi trocado fora do VIceStation, e a versão dele é desconhecida. Reinstale pela página Atualizações.', { v0: path.basename(p.bogdyExe) }));
  if (!exists(p.d3d12Core)) problems.push(T('A pasta D3D12\\ do VIctory Bogdy não está na pasta: extraia o pacote inteiro ou reinstale o VIctory Bogdy pela página Atualizações.'));
  if (!isDeluxeDir(dir) && !exists(p.shaderReplace)) warnings.push(T('A pasta shader-replace\\ do VIctory Bogdy não está na pasta: extraia o pacote inteiro ou reinstale o VIctory Bogdy pela página Atualizações.'));
  const gameDirText = await readText(p.gameDirTxt);
  return {
    dir,
    ok: problems.length === 0,
    build: {
      title: `VIctory Bogdy${version ? ` v${version}` : ''} - Windows (FULL)`,
      version,
      // O pacote do motor de sempre serve a qualquer placa; o nativo tem uma edição por fabricante.
      vendor: bogdyNative(dir),
      kind: 'FULL',
      branch: null,
      commit: null,
      larpExeSha256: own?.larpExeSha256 ?? published,
      port: 'bogdy',
      mode: folderMode(dir),
    },
    integrity,
    actualSha256,
    files: { larpExe: exists(p.bogdyExe), launchPs1: false, configurePs1: false, optionsIni: false, seriesX: false, seriesS: false },
    gameDir: gameDirText?.split(/\r?\n/)[0]?.trim() || null,
    options: {},
    problems,
    warnings,
    playLog: exists(p.playLog) ? p.playLog : null,
  };
}

/**
 * Pasta do LARP More Better. Obrigatórios: larp-launcher.exe (abre o jogo) e bin\larp.exe. A versão vem do
 * bin\version.json e o SHA-256 do bin\larp.exe é conferido com o bin\BUILD.txt, os dois do próprio pacote.
 */
async function inspectLmb(dir: string): Promise<LarpInfo> {
  const p = larpPaths(dir);
  if (p.mode === 'native') return inspectLmbNative(dir);
  const problems: string[] = [];
  const warnings: string[] = [];
  let version: string | null = null;
  try {
    const v = (JSON.parse((await readText(path.join(p.bin, 'version.json'))) ?? '{}') as { version?: unknown }).version;
    if (typeof v === 'string') version = /^v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/.exec(v.trim())?.[1] ?? null;
  } catch {
    /* version.json ilegível: versão desconhecida */
  }
  const published = /^bin\/larp\.exe\.sha256=([0-9a-f]{64})\s*$/im.exec((await readText(path.join(p.bin, 'BUILD.txt'))) ?? '')?.[1]?.toUpperCase() ?? null;
  let integrity: LarpInfo['integrity'] = 'unknown';
  let actualSha256: string | null = null;
  try {
    actualSha256 = await sha256File(p.larpExe);
    if (published) integrity = actualSha256 === published ? 'ok' : 'mismatch';
  } catch {
    problems.push(T('Não foi possível ler bin\\larp.exe.'));
  }
  if (integrity === 'mismatch') problems.push(T('O SHA-256 do bin\\larp.exe não confere com o BUILD.txt. O arquivo foi alterado ou está corrompido; baixe a build FULL novamente.'));
  if (!exists(p.d3d12Core)) problems.push(T('A pasta do {port} está incompleta: extraia o pacote inteiro ou reinstale pela página Atualizações.'));
  const gameDirText = await readText(p.gameDirTxt);
  return {
    dir,
    ok: problems.length === 0,
    build: {
      title: `LARP More Better${version ? ` v${version}` : ''} - Windows (FULL)`,
      version,
      vendor: null,
      kind: 'FULL',
      branch: null,
      commit: null,
      larpExeSha256: published,
      port: 'lmb',
    },
    integrity,
    actualSha256,
    files: { larpExe: exists(p.larpExe), launchPs1: false, configurePs1: false, optionsIni: false, seriesX: false, seriesS: false },
    gameDir: gameDirText?.split(/\r?\n/)[0]?.trim() || null,
    options: {},
    problems,
    warnings,
    playLog: exists(p.playLog) ? p.playLog : null,
  };
}

/** O que a inspeção dos ports sem script tem em comum: a pasta do jogo, os arquivos e o log. */
async function simpleInfo(dir: string, name: string, version: string | null, rest: Pick<LarpInfo, 'integrity' | 'actualSha256' | 'problems' | 'warnings'> & { sha: string | null; exe: string }): Promise<LarpInfo> {
  const p = larpPaths(dir);
  const { sha, exe, ...found } = rest;
  return {
    dir,
    ok: found.problems.length === 0,
    build: { title: `${name}${version ? ` ${versionLabel(version)}` : ''} - Windows (FULL)`, version, vendor: null, kind: 'FULL', branch: null, commit: null, larpExeSha256: sha, port: p.port, ...(p.mode ? { mode: p.mode } : {}) },
    files: { larpExe: exists(exe), launchPs1: false, configurePs1: false, optionsIni: false, seriesX: false, seriesS: false },
    gameDir: (await readText(p.gameDirTxt))?.split(/\r?\n/)[0]?.trim() || null,
    options: {},
    playLog: exists(p.playLog) ? p.playLog : null,
    ...found,
  };
}

const VERSION_RE = /^v?(\d+\.\d+\.\d+(?:\.\d+)?(?:-[0-9A-Za-z.-]+)?)$/;
async function jsonFields(file: string): Promise<Record<string, unknown>> {
  try {
    const v = JSON.parse((await readText(file)) ?? '{}') as unknown;
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
const versionIn = (v: unknown): string | null => (typeof v === 'string' ? (VERSION_RE.exec(v.trim())?.[1] ?? null) : null);

/** LARP More Better 0.9 ou mais novo. O preparo do motor nativo é feito pelo launcher dele; ver lmbNativeReady. */
async function inspectLmbNative(dir: string): Promise<LarpInfo> {
  const p = larpPaths(dir);
  const problems: string[] = [];
  const warnings: string[] = [];
  const version = versionIn((await jsonFields(path.join(dir, 'release-manifest.json'))).version);
  if (!exists(p.d3d12Core)) problems.push(T('A pasta do {port} está incompleta: extraia o pacote inteiro ou reinstale pela página Atualizações.'));
  if (!lmbNativeReady(dir)) warnings.push(T('O motor nativo do LARP More Better ainda não foi preparado. Ao clicar em Jogar, o launcher dele abre: faça o "Native Setup" (uns 65 GB livres, num disco NTFS). Depois disso o jogo abre direto pelo VIceStation.'));
  return simpleInfo(dir, 'LARP More Better', version, { integrity: 'unknown', actualSha256: null, problems, warnings, sha: null, exe: path.join(dir, LMB_LAUNCHER) });
}

/** O "Native Setup" do launcher do LARP More Better já terminou nesta pasta? */
export const lmbNativeReady = (dir: string): boolean => exists(path.join(dir, 'larp.exe')) && exists(path.join(dir, 'larp-manifest.json'));

/** Confere o executável com o BUILD.txt que o VIceStation gravou (ou o SHA-256 que o próprio pacote publica). */
async function ownIntegrity(exe: string, expected: Array<string | null | undefined>): Promise<{ integrity: LarpInfo['integrity']; actualSha256: string | null; problems: string[] }> {
  try {
    const actualSha256 = await sha256File(exe);
    const known = expected.filter((s): s is string => !!s);
    return { actualSha256, integrity: !known.length ? 'unknown' : known.includes(actualSha256) ? 'ok' : 'mismatch', problems: [] };
  } catch {
    return { actualSha256: null, integrity: 'unknown', problems: [T('Não foi possível ler {v0}.', { v0: path.basename(exe) })] };
  }
}

/**
 * Pasta do Suspect. Classic: o pacote inteiro, com a versão e o SHA-256 no build-info.json. Native: só o
 * suspect-native.exe, que cria o resto; a versão vem do BUILD.txt gravado ao instalar.
 */
async function inspectSuspect(dir: string, detectedVendor: string | null): Promise<LarpInfo> {
  const p = larpPaths(dir);
  const native = p.mode === 'native';
  const buildText = await readText(p.build);
  const written = buildText ? parseBuildTxt(buildText) : null;
  const info = native ? {} : await jsonFields(p.buildInfo);
  const published = typeof info.sha256 === 'string' && /^[0-9a-f]{64}$/i.test(info.sha256) ? info.sha256.toUpperCase() : null;
  const { problems, ...sha } = await ownIntegrity(p.larpExe, [written?.larpExeSha256, published]);
  const warnings: string[] = [];
  const replaced = sha.integrity === 'mismatch';
  if (replaced) warnings.push(T('O {v0} foi trocado fora do VIceStation, e a versão dele é desconhecida. Reinstale pela página Atualizações.', { v0: path.basename(p.larpExe) }));
  if (!native) {
    if (!exists(p.d3d12Core)) problems.push(T('A pasta do {port} está incompleta: extraia o pacote inteiro ou reinstale pela página Atualizações.'));
    if (detectedVendor === 'AMD' || detectedVendor === 'Intel') warnings.push(T('O Suspect Legacy (Classic) só funciona em placas NVIDIA. Com {v0}, use o Suspect Nativo.', { v0: detectedVendor }));
  }
  return simpleInfo(dir, `Suspect ${native ? 'Native' : 'Classic'}`, versionIn(info.version) ?? (replaced ? null : (written?.version ?? null)), { ...sha, problems, warnings, sha: written?.larpExeSha256 ?? published, exe: p.larpExe });
}

/** Pasta do Tequila. A versão de uma pasta extraída à mão, ou atualizada pelo launcher dele, vem do CHANGELOG.md. */
async function inspectTequila(dir: string): Promise<LarpInfo> {
  const p = larpPaths(dir);
  const buildText = await readText(p.build);
  const written = buildText ? parseBuildTxt(buildText) : null;
  const changelog = vodkaChangelogVersion((await readText(p.changelog)) ?? '');
  const { problems, ...sha } = await ownIntegrity(p.larpExe, [written?.larpExeSha256]);
  const warnings: string[] = [];
  if (sha.integrity === 'mismatch') warnings.push(T('O {v0} mudou desde que o VIceStation o instalou (o launcher do {port} pode tê-lo atualizado). A versão mostrada vem do CHANGELOG.md.', { v0: TEQUILA_EXE }));
  if (!exists(p.shaderReplace)) problems.push(T('A pasta do {port} está incompleta: extraia o pacote inteiro ou reinstale pela página Atualizações.'));
  if (!exists(p.d3d12Core)) warnings.push(T('Faltam componentes do {port} (Direct3D 12, FSR e outros). O VIceStation baixa e confere cada um antes de jogar.'));
  const version = sha.integrity === 'ok' ? (written?.version ?? changelog) : (changelog ?? written?.version ?? null);
  return simpleInfo(dir, 'Tequila', version, { ...sha, problems, warnings, sha: written?.larpExeSha256 ?? null, exe: p.larpExe });
}

/** options.ini que o VIceStation cria para o VODKA: as mesmas chaves do LARP City, lidas ao abrir o jogo. */
export const VODKA_OPTIONS_INI = [
  '; VIceStation: options for Vodka Continued, read each time the game is started from VIceStation.',
  '; frame_rate: 30, 40 or 60 (LARP_FRAME_RATE). stream_budget: default or MB (--stream-budget).',
  'frame_rate = default',
  'stream_budget = default',
  '',
].join('\r\n');

export async function writeOptions(dir: string, patch: Partial<Record<LarpOptionKey, string>>): Promise<void> {
  for (const [key, value] of Object.entries(patch)) {
    const rule = OPTION_RULES[key as LarpOptionKey];
    if (!rule) throw new Error(T('Opção desconhecida: {v0}', { v0: key }));
    if (typeof value !== 'string' || !rule.test.test(value)) throw new Error(T('Valor inválido para {v0}: use {v1}.', { v0: key, v1: T(rule.hint) }));
  }
  const file = larpPaths(dir).options;
  const text = await readText(file);
  if (text === null) throw new Error(T('options.ini não encontrado na pasta do {port}.'));
  const next = applyOptions(text, patch);
  // Cópia de segurança antes de alterar, e escrita atômica.
  await fsp.copyFile(file, `${file}.bak`);
  await fsp.writeFile(`${file}.tmp`, next, 'utf8');
  await fsp.rename(`${file}.tmp`, file);
}

export async function readPlayLog(dir: string, lines: number): Promise<string> {
  const text = await readText(larpPaths(dir).playLog);
  if (!text) return '';
  return text.split(/\r?\n/).filter(Boolean).slice(-Math.max(1, Math.min(lines, 1000))).join('\n');
}

const replacedText = (exe: string) => T('O {v0} foi trocado fora do VIceStation, e a versão dele é desconhecida. Reinstale pela página Atualizações.', { v0: exe });

/** Pasta do Mandy. O pacote não diz a versão: ela vem do BUILD.txt gravado ao instalar. */
async function inspectMandy(dir: string): Promise<LarpInfo> {
  const p = larpPaths(dir);
  const buildText = await readText(p.build);
  const written = buildText ? parseBuildTxt(buildText) : null;
  const { problems, ...sha } = await ownIntegrity(p.larpExe, [written?.larpExeSha256]);
  const replaced = sha.integrity === 'mismatch';
  const warnings = replaced ? [replacedText(MANDY_EXE)] : [];
  if (!exists(p.shaderReplace)) problems.push(T('A pasta do {port} está incompleta: extraia o pacote inteiro ou reinstale pela página Atualizações.'));
  if (!exists(p.d3d12Core)) warnings.push(T('Faltam componentes do {port} (Direct3D 12, FSR e outros). O VIceStation baixa e confere cada um antes de jogar.'));
  return simpleInfo(dir, 'Mandy', replaced ? null : (written?.version ?? null), { ...sha, problems, warnings, sha: written?.larpExeSha256 ?? null, exe: p.larpExe });
}

/** Pasta do Darner: só o darner.exe, que cria o resto. A versão vem do BUILD.txt gravado ao instalar. */
async function inspectDarner(dir: string): Promise<LarpInfo> {
  const p = larpPaths(dir);
  const buildText = await readText(p.build);
  const written = buildText ? parseBuildTxt(buildText) : null;
  const { problems, ...sha } = await ownIntegrity(p.larpExe, [written?.larpExeSha256]);
  const replaced = sha.integrity === 'mismatch';
  return simpleInfo(dir, 'Darner', replaced ? null : (written?.version ?? null), { ...sha, problems, warnings: replaced ? [replacedText(DARNER_EXE)] : [], sha: written?.larpExeSha256 ?? null, exe: p.larpExe });
}

/** Pasta do CNF. O pacote vem completo; a versão é o commit, do BUILD.txt gravado ao importar ou do nome da pasta. */
async function inspectCnf(dir: string): Promise<LarpInfo> {
  const p = larpPaths(dir);
  const buildText = await readText(p.build);
  const written = buildText ? parseBuildTxt(buildText) : null;
  const { problems, ...sha } = await ownIntegrity(p.larpExe, [written?.larpExeSha256]);
  const replaced = sha.integrity === 'mismatch';
  if (!exists(p.d3d12Core) || !exists(path.join(p.bin, 'shaders.bin'))) problems.push(T('A pasta do {port} está incompleta: importe o pacote inteiro de novo.', { port: 'CNF' }));
  const warnings = replaced ? [T('O {v0} foi trocado fora do VIceStation, e a versão dele é desconhecida. Importe a build de novo.', { v0: CNF_EXE })] : [];
  return simpleInfo(dir, 'CNF', replaced ? null : (written?.version ?? cnfCommitIn(path.basename(dir))), { ...sha, problems, warnings, sha: written?.larpExeSha256 ?? null, exe: p.larpExe });
}
