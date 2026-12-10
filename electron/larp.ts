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
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type { LarpBuild, LarpInfo, LarpOptionKey } from '../shared/types';

import { T } from './i18n';
export const OPTION_RULES: Record<LarpOptionKey, { test: RegExp; hint: string }> = {
  frame_rate: { test: /^(30|40|60)$/, hint: '30, 40 ou 60' },
  stream_budget: { test: /^(default|[1-9][0-9]{0,6})$/, hint: 'default ou um número de MB (ex.: 2000)' },
  fsr_fg_version: { test: /^(default|[0-9]+(\.[0-9]+){0,2})$/, hint: 'default ou uma versão (ex.: 3.1)' },
};

export const larpPaths = (dir: string) => ({
  build: path.join(dir, 'BUILD.txt'),
  options: path.join(dir, 'options.ini'),
  gameDirTxt: path.join(dir, 'game-dir.txt'),
  seriesX: path.join(dir, 'series-x.cmd'),
  seriesS: path.join(dir, 'series-s.cmd'),
  bin: path.join(dir, 'bin'),
  larpExe: path.join(dir, 'bin', 'larp.exe'),
  launchPs1: path.join(dir, 'bin', 'launch.ps1'),
  configurePs1: path.join(dir, 'bin', 'configure.ps1'),
  playLog: path.join(dir, 'logs', 'play.log'),
  logsDir: path.join(dir, 'logs'),
});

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
  const sha = field('larp.exe SHA-256');
  return {
    title,
    version: /\bv(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)/.exec(title)?.[1] ?? null,
    vendor: vendor ?? null,
    kind: kind ?? null,
    branch: field('Branch'),
    commit: field('Commit'),
    larpExeSha256: sha && /^[0-9a-f]{64}$/i.test(sha) ? sha.toUpperCase() : null,
  };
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
  if (!exists(larpPaths(dir).build) && exists(dir)) {
    try {
      const children = (await fsp.readdir(dir, { withFileTypes: true })).filter(d => d.isDirectory() && exists(path.join(dir, d.name, 'BUILD.txt')));
      if (children.length === 1) dir = path.join(dir, children[0].name);
    } catch {
      /* sem permissão para listar: segue com a pasta original e o erro aparece abaixo */
    }
  }
  const p = larpPaths(dir);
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
  if (!files.optionsIni) warnings.push(T('options.ini não encontrado; o LARP usará os valores padrão.'));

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

export async function writeOptions(dir: string, patch: Partial<Record<LarpOptionKey, string>>): Promise<void> {
  for (const [key, value] of Object.entries(patch)) {
    const rule = OPTION_RULES[key as LarpOptionKey];
    if (!rule) throw new Error(T('Opção desconhecida: {v0}', { v0: key }));
    if (typeof value !== 'string' || !rule.test.test(value)) throw new Error(T('Valor inválido para {v0}: use {v1}.', { v0: key, v1: T(rule.hint) }));
  }
  const file = larpPaths(dir).options;
  const text = await readText(file);
  if (text === null) throw new Error(T('options.ini não encontrado na pasta do LARP.'));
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
