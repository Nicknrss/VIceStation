/**
 * Os motores que criam um programa do Windows na pasta native\ do port (Suspect Nativo, Tequila Nativo e Darner).
 *
 * O programa aberto pelo VIceStation termina uns segundos depois e o jogo segue em native\<programa>. Depois do jogo, um
 * ajudante com o mesmo nome pode continuar preparando os gráficos em segundo plano (linha de comando "native-later" ou
 * "native-prepare"). Ele não é o jogo: não conta como jogo aberto e só para com o pedido que o próprio motor entende, o
 * arquivo native\preparing.stop.
 */
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { DARNER_EXE, SUSPECT_NATIVE_EXE, TEQUILA_EXE } from './larp';
import { log } from './logger';

const execFileAsync = promisify(execFile);
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

/** Nomes que tanto o jogo quanto o ajudante usam. */
export const SHARED_NAMES = [SUSPECT_NATIVE_EXE, TEQUILA_EXE, DARNER_EXE];
const HELPER = /\snative-(later|prepare)\b/i;

export interface ProcessRow {
  pid: number;
  parent: number;
  path: string;
  command: string;
}

/** Os ajudantes: os da linha de comando e tudo o que eles abriram. */
export function helperPids(rows: ProcessRow[]): Set<number> {
  const out = new Set(rows.filter(r => HELPER.test(r.command)).map(r => r.pid));
  for (let grew = true; grew; ) {
    grew = false;
    for (const r of rows) {
      if (out.has(r.pid) || !out.has(r.parent)) continue;
      out.add(r.pid);
      grew = true;
    }
  }
  return out;
}

async function rowsOf(names: string[]): Promise<ProcessRow[]> {
  const filter = names.map(n => `Name='${n.replace(/'/g, "''")}'`).join(' OR ');
  const script = `[Console]::OutputEncoding=[Text.Encoding]::UTF8; @(Get-CimInstance Win32_Process -Filter "${filter}" | Select-Object ProcessId,ParentProcessId,ExecutablePath,CommandLine) | ConvertTo-Json -Compress`;
  const { stdout } = await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true, timeout: 15000, maxBuffer: 4 * 1024 * 1024 });
  if (!stdout.trim()) return [];
  const parsed = JSON.parse(stdout) as unknown;
  return (Array.isArray(parsed) ? parsed : [parsed]).map(v => {
    const r = v as { ProcessId: number; ParentProcessId: number; ExecutablePath: string | null; CommandLine: string | null };
    return { pid: r.ProcessId, parent: r.ParentProcessId, path: r.ExecutablePath ?? '', command: r.CommandLine ?? '' };
  });
}

/** O que cada processo aberto é (true = ajudante): a linha de comando só é lida de novo quando aparece um processo novo. */
let known = new Map<number, boolean>();

/** Tira os ajudantes da lista de processos com nome compartilhado. Sem conseguir ler, vale a lista como veio. */
export async function withoutHelpers(pids: number[]): Promise<number[]> {
  try {
    if (pids.some(p => !known.has(p))) {
      const helpers = helperPids(await rowsOf([...SHARED_NAMES, 'tequila-native.exe']));
      known = new Map(pids.map(p => [p, helpers.has(p)]));
    } else known = new Map(pids.map(p => [p, known.get(p)!]));
    return pids.filter(p => !known.get(p));
  } catch (error) {
    log('warn', 'Não foi possível ler a linha de comando dos processos do jogo:', error);
    return pids;
  }
}

/** Espera o jogo de `exe` (caminho completo) fechar, contando as reaberturas pelo menu dele. Devolve o código de saída. */
export function waitNativeGame(exe: string): Promise<number> {
  const script = [
    '$exe = $env:VICESTATION_NATIVE_EXE',
    '$name = [IO.Path]::GetFileName($exe)',
    'function Find-Game {',
    "  $all = @(Get-CimInstance Win32_Process -Filter (\"Name='\" + $name + \"'\"))",
    "  $help = @($all | Where-Object { $_.CommandLine -match '\\snative-(later|prepare)\\b' } | ForEach-Object { $_.ProcessId })",
    '  @($all | Where-Object { $_.ExecutablePath -eq $exe -and $help -notcontains $_.ProcessId -and $help -notcontains $_.ParentProcessId } | ForEach-Object { Get-Process -Id $_.ProcessId -ErrorAction SilentlyContinue })',
    '}',
    '$code = 0',
    'while ($code -eq 0) {',
    '  $games = Find-Game',
    '  if (-not $games) { Start-Sleep -Seconds 4; $games = Find-Game; if (-not $games) { break } }',
    '  foreach ($g in $games) { [void]$g.Handle; $g.WaitForExit(); if ($null -ne $g.ExitCode -and $g.ExitCode -ne 0) { $code = $g.ExitCode } }',
    '}',
    'exit $code',
  ].join('\n');
  return new Promise(resolve => {
    const wait = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')], {
      windowsHide: true,
      stdio: 'ignore',
      env: { ...process.env, VICESTATION_NATIVE_EXE: exe },
    });
    wait.on('error', error => {
      log('warn', 'Não foi possível acompanhar o jogo nativo:', error);
      resolve(0);
    });
    wait.on('exit', code => resolve(code ?? 0));
  });
}

/** Pede ao ajudante desta pasta que pare e espera. Antes de trocar, mover ou restaurar os arquivos do port. */
export async function stopPreparing(dir: string, timeoutMs = 30000): Promise<void> {
  const native = path.join(dir, 'native');
  if (!fs.existsSync(native)) return;
  const root = `${path.resolve(dir).toLowerCase()}\\`;
  const running = async () => {
    const rows = await rowsOf([...SHARED_NAMES, 'tequila-native.exe']);
    const helpers = helperPids(rows);
    return rows.some(r => helpers.has(r.pid) && r.path.toLowerCase().startsWith(root));
  };
  const stop = path.join(native, 'preparing.stop');
  try {
    if (!(await running())) return;
    log('info', `Pedindo ao preparo em segundo plano que pare: ${stop}`);
    fs.writeFileSync(stop, '');
    for (const end = Date.now() + timeoutMs; Date.now() < end && (await running()); ) await sleep(1000);
  } catch (error) {
    log('warn', 'Preparo em segundo plano do motor nativo:', error);
  } finally {
    fs.rmSync(stop, { force: true });
  }
}

/** O log mais novo que casa com `pattern`, escrito depois de `since`. */
export function newestLog(folder: string, pattern: RegExp, since: number): string | null {
  let best: { file: string; at: number } | null = null;
  try {
    for (const name of fs.readdirSync(folder)) {
      if (!pattern.test(name)) continue;
      const file = path.join(folder, name);
      const at = fs.statSync(file).mtimeMs;
      if (at >= since && (!best || at > best.at)) best = { file, at };
    }
  } catch {
    /* sem a pasta de logs */
  }
  return best?.file ?? null;
}
