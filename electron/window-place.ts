/**
 * Abre o jogo no monitor do VIceStation. O LARP não tem opção de monitor: a janela nasce onde o Windows
 * a põe e, em tela cheia sem borda, cobre o monitor em que está. Então, ao jogar, o VIceStation anota o
 * monitor em que está e um script fixo (PowerShell + user32.dll, sem nada baixado nem arbitrário) leva a
 * janela do larp.exe para lá assim que ela aparece:
 *   - cobrindo o monitor dela (tela cheia sem borda) → passa a cobrir o monitor do VIceStation;
 *   - janela comum → mesmo tamanho (até caber), centralizada na área de trabalho do monitor do VIceStation.
 * Se ela já estiver nesse monitor, nada muda. O script vigia por alguns segundos depois disso (para o caso de
 * o LARP reposicionar a janela ao aplicar a tela cheia) e termina; não fica rodando durante o jogo.
 * Não toca em arquivos do jogo nem do LARP.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { log } from './logger';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const WINDOW_PLACE_SCRIPT = String.raw`
param(
  [int]$X, [int]$Y, [int]$W, [int]$H,
  [int]$WorkX, [int]$WorkY, [int]$WorkW, [int]$WorkH,
  [string]$Names = 'larp',
  [int]$TargetPid = 0,
  [int]$TimeoutSec = 180,
  [int]$SettleSec = 20
)
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public static class VsWindowPlace {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] public struct MONITORINFO { public int cbSize; public RECT rcMonitor; public RECT rcWork; public int dwFlags; }
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr h, uint cmd);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern IntPtr MonitorFromWindow(IntPtr h, uint flags);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern bool GetMonitorInfoW(IntPtr m, ref MONITORINFO info);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int hh, uint flags);
  [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr value);
  public static List<IntPtr> TopWindows(HashSet<uint> pids) {
    var list = new List<IntPtr>();
    EnumWindows((h, l) => {
      uint pid;
      GetWindowThreadProcessId(h, out pid);
      if (pids.Contains(pid) && IsWindowVisible(h) && !IsIconic(h) && GetWindow(h, 4) == IntPtr.Zero) list.Add(h);
      return true;
    }, IntPtr.Zero);
    return list;
  }
  public static RECT MonitorOf(IntPtr h) {
    var info = new MONITORINFO();
    info.cbSize = Marshal.SizeOf(typeof(MONITORINFO));
    GetMonitorInfoW(MonitorFromWindow(h, 2), ref info);
    return info.rcMonitor;
  }
}
'@
# Coordenadas reais de pixels em todos os monitores (Per Monitor v2), as mesmas que o VIceStation mandou.
[VsWindowPlace]::SetProcessDpiAwarenessContext([IntPtr](-4)) | Out-Null

$deadline = (Get-Date).AddSeconds($TimeoutSec)
$settled = $null
$seen = $false
$moves = @{}
# Atenção: o PowerShell não diferencia maiúsculas; nada de $h, $w, $x, $y aqui (são os parâmetros).
while ((Get-Date) -lt $deadline) {
  if ($TargetPid -gt 0) { $ids = @(Get-Process -Id $TargetPid -ErrorAction SilentlyContinue | ForEach-Object { $_.Id }) }
  else { $ids = @(Get-Process -Name ($Names -split ',') -ErrorAction SilentlyContinue | ForEach-Object { $_.Id }) }
  if ($ids.Count -eq 0) { if ($seen) { 'game-closed'; break } }
  else {
    $seen = $true
    $set = New-Object 'System.Collections.Generic.HashSet[uint32]'
    foreach ($procId in $ids) { [void]$set.Add([uint32]$procId) }
    foreach ($hwnd in [VsWindowPlace]::TopWindows($set)) {
      $rc = New-Object VsWindowPlace+RECT
      [void][VsWindowPlace]::GetWindowRect($hwnd, [ref]$rc)
      $winW = $rc.R - $rc.L; $winH = $rc.B - $rc.T
      if ($winW -lt 200 -or $winH -lt 150) { continue }
      # No monitor certo quando o centro da janela está nele (tolerante a arredondamentos de DPI).
      $cx = $rc.L + [int]($winW / 2); $cy = $rc.T + [int]($winH / 2)
      if ($cx -ge $X -and $cx -lt ($X + $W) -and $cy -ge $Y -and $cy -lt ($Y + $H)) {
        if (-not $settled) { $settled = Get-Date; "in-place $($rc.L),$($rc.T) $($winW)x$($winH)" }
        continue
      }
      $key = [string]$hwnd
      if (-not $moves.ContainsKey($key)) { $moves[$key] = 0 }
      if ($moves[$key] -ge 3) { continue }
      $moves[$key]++
      $mon = [VsWindowPlace]::MonitorOf($hwnd)
      $covers = $rc.L -le $mon.L -and $rc.T -le $mon.T -and $rc.R -ge $mon.R -and $rc.B -ge $mon.B
      if ($covers) { $nx = $X; $ny = $Y; $nw = $W; $nh = $H }
      else {
        $nw = [Math]::Min($winW, $WorkW); $nh = [Math]::Min($winH, $WorkH)
        $nx = $WorkX + [Math]::Floor(($WorkW - $nw) / 2); $ny = $WorkY + [Math]::Floor(($WorkH - $nh) / 2)
      }
      # SWP_NOZORDER | SWP_NOACTIVATE
      [void][VsWindowPlace]::SetWindowPos($hwnd, [IntPtr]::Zero, [int]$nx, [int]$ny, [int]$nw, [int]$nh, 0x14)
      $settled = Get-Date
      "moved $($rc.L),$($rc.T) $($winW)x$($winH) -> $nx,$ny $($nw)x$($nh)$(if ($covers) { ' (borderless)' })"
    }
  }
  if ($settled -and ((Get-Date) - $settled).TotalSeconds -ge $SettleSec) { 'done'; break }
  Start-Sleep -Milliseconds 400
}
`;

let current: ChildProcess | null = null;

/** Grava o script fixo na pasta de dados do app (sempre o desta versão) e devolve o caminho. */
export function writePlaceScript(dir: string): string {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'window-place.ps1');
  // UTF-8 com BOM: o PowerShell 5.1 lê assim sem estragar nada.
  fs.writeFileSync(file, '﻿' + WINDOW_PLACE_SCRIPT.trimStart(), 'utf8');
  return file;
}

export function placeArgs(monitor: Rect, work: Rect, opts: { names?: string[]; pid?: number; timeoutSec?: number; settleSec?: number } = {}): string[] {
  const n = (v: number) => String(Math.round(v));
  const args = [
    '-X', n(monitor.x), '-Y', n(monitor.y), '-W', n(monitor.width), '-H', n(monitor.height),
    '-WorkX', n(work.x), '-WorkY', n(work.y), '-WorkW', n(work.width), '-WorkH', n(work.height),
  ];
  if (opts.names?.length) args.push('-Names', opts.names.map(s => s.replace(/\.exe$/i, '')).join(','));
  if (opts.pid) args.push('-TargetPid', String(opts.pid));
  if (opts.timeoutSec) args.push('-TimeoutSec', String(opts.timeoutSec));
  if (opts.settleSec !== undefined) args.push('-SettleSec', String(opts.settleSec));
  return args;
}

/** Começa a vigiar a janela do jogo e levá-la ao monitor dado (em pixels reais). Para a vigia anterior. */
export function startWindowPlacement(scriptDir: string, monitor: Rect, work: Rect, opts: Parameters<typeof placeArgs>[2] = {}): ChildProcess | null {
  stopWindowPlacement();
  try {
    const script = writePlaceScript(scriptDir);
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, ...placeArgs(monitor, work, opts)], {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    current = child;
    child.stdout?.on('data', (b: Buffer) => {
      for (const line of b.toString('utf8').split(/\r?\n/).filter(Boolean)) log('info', `[monitor do jogo] ${line}`);
    });
    child.stderr?.on('data', (b: Buffer) => log('warn', `[monitor do jogo] ${b.toString('utf8').trim().slice(0, 400)}`));
    child.on('exit', () => {
      if (current === child) current = null;
    });
    log('info', `Monitor do jogo: ${monitor.width}x${monitor.height} em ${monitor.x},${monitor.y}`);
    return child;
  } catch (error) {
    log('warn', 'Não foi possível acompanhar a janela do jogo:', error);
    return null;
  }
}

export function stopWindowPlacement(): void {
  if (current && current.exitCode === null) current.kill();
  current = null;
}
