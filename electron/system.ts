/**
 * Detecção local do hardware e do Windows.
 *
 * Usa um único script PowerShell (CIM + registro) que devolve JSON.
 * A VRAM vem de HardwareInformation.qwMemorySize no registro do driver de vídeo, porque
 * Win32_VideoController.AdapterRAM é um inteiro de 32 bits e trava em 4 GB.
 */
import { execFile } from 'node:child_process';
import os from 'node:os';
import { promisify } from 'node:util';
import type { GpuDetails, SystemInfo } from '../shared/types';
import { log } from './logger';

import { T } from './i18n';
const execFileAsync = promisify(execFile);

const SCRIPT = String.raw`
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$o = Get-CimInstance Win32_OperatingSystem
$r = Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion'
$c = Get-CimInstance Win32_Processor | Select-Object -First 1
$cs = Get-CimInstance Win32_ComputerSystem
$classKey = 'HKLM:\SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}'
$regGpus = @(Get-ChildItem $classKey | Where-Object { $_.PSChildName -match '^\d{4}$' } | ForEach-Object {
  $p = Get-ItemProperty $_.PSPath
  [pscustomobject]@{ Desc = $p.DriverDesc; Mem = $p.'HardwareInformation.qwMemorySize'; Match = $p.MatchingDeviceId }
})
$gpus = @(Get-CimInstance Win32_VideoController | ForEach-Object {
  $name = $_.Name
  $reg = $regGpus | Where-Object { $_.Desc -eq $name -and $_.Mem } | Select-Object -First 1
  [pscustomobject]@{
    Name = $name; AdapterRAM = $_.AdapterRAM; DriverVersion = $_.DriverVersion; PNPDeviceID = $_.PNPDeviceID
    RegMem = if ($reg) { [int64]$reg.Mem } else { $null }
  }
})
[pscustomobject]@{
  Caption = $o.Caption; Version = $o.Version; Arch = $o.OSArchitecture
  DisplayVersion = $r.DisplayVersion; Build = $r.CurrentBuildNumber; Ubr = $r.UBR
  CpuName = $c.Name; Cores = $c.NumberOfCores; Logical = $c.NumberOfLogicalProcessors
  Ram = $cs.TotalPhysicalMemory
  Gpus = $gpus
} | ConvertTo-Json -Compress -Depth 4
`;

function vendorOf(deviceId: string | null, name: string): GpuDetails['vendor'] {
  const id = (deviceId ?? '').toUpperCase();
  if (id.includes('VEN_10DE')) return 'NVIDIA';
  if (id.includes('VEN_1002') || id.includes('VEN_1022')) return 'AMD';
  if (id.includes('VEN_8086')) return 'Intel';
  const n = name.toUpperCase();
  if (/NVIDIA|GEFORCE|RTX|GTX|QUADRO/.test(n)) return 'NVIDIA';
  if (/AMD|RADEON/.test(n)) return 'AMD';
  if (/INTEL/.test(n)) return 'Intel';
  return 'Outro';
}

const GB = 1024 ** 3;

interface RawGpu {
  Name?: string;
  AdapterRAM?: number;
  DriverVersion?: string;
  PNPDeviceID?: string;
  RegMem?: number | null;
}
interface Raw {
  Caption?: string;
  Version?: string;
  Arch?: string;
  DisplayVersion?: string;
  Build?: string;
  Ubr?: number;
  CpuName?: string;
  Cores?: number;
  Logical?: number;
  Ram?: number;
  Gpus?: RawGpu[] | RawGpu;
}

function toGpu(g: RawGpu): GpuDetails {
  const name = (g.Name ?? 'GPU').trim();
  const reg = Number(g.RegMem);
  const wmi = Number(g.AdapterRAM);
  let vramGB: number | null = null;
  let vramSource: GpuDetails['vramSource'] = null;
  if (reg > 0) {
    vramGB = Math.round(reg / GB);
    vramSource = 'registry';
  } else if (wmi > 0) {
    vramGB = Math.round(wmi / GB);
    vramSource = 'wmi';
  }
  return { name, vendor: vendorOf(g.PNPDeviceID ?? null, name), vramGB, vramSource, driver: g.DriverVersion ?? null, deviceId: g.PNPDeviceID ?? null };
}

function fallback(): SystemInfo {
  const cpus = os.cpus();
  const ramGB = Math.round(os.totalmem() / GB);
  return {
    os: `${os.type()} ${os.release()} (${os.arch()})`,
    osName: os.type(),
    osVersion: os.release(),
    osBuild: '',
    arch: os.arch(),
    cpu: T('{v0} · {v1} threads', { v0: cpus[0]?.model ?? T('Não identificado'), v1: cpus.length }),
    cpuName: cpus[0]?.model ?? T('Não identificado'),
    physicalCores: null,
    logicalCores: cpus.length,
    ram: `${ramGB} GB`,
    ramGB,
    gpu: T('Não identificada'),
    gpuDetails: [],
    detectedAt: new Date().toISOString(),
  };
}

export async function detectSystem(): Promise<SystemInfo> {
  if (process.platform !== 'win32') return fallback();
  const started = Date.now();
  const { stdout } = await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', SCRIPT], {
    timeout: 30000,
    windowsHide: true,
    maxBuffer: 4 * 1024 * 1024,
  });
  const raw = JSON.parse(stdout.trim()) as Raw;
  const base = fallback();
  const build = raw.Build ? `${raw.Build}${raw.Ubr ? '.' + raw.Ubr : ''}` : '';
  // A Caption do Windows 11 às vezes ainda diz "Windows 10" no registro; a build (≥ 22000) é a fonte confiável.
  const osName = Number(raw.Build) >= 22000 ? (raw.Caption ?? 'Windows 11').replace('Windows 10', 'Windows 11') : (raw.Caption ?? 'Windows');
  const gpus = (Array.isArray(raw.Gpus) ? raw.Gpus : raw.Gpus ? [raw.Gpus] : []).map(toGpu);
  const ramGB = raw.Ram ? Math.round(Number(raw.Ram) / GB) : base.ramGB;
  const info: SystemInfo = {
    os: `${osName}${raw.DisplayVersion ? ' ' + raw.DisplayVersion : ''} · build ${build || '?'} · ${raw.Arch ?? os.arch()}`,
    osName: osName.replace(/^Microsoft\s+/, ''),
    osVersion: raw.DisplayVersion ?? raw.Version ?? '',
    osBuild: build,
    arch: raw.Arch ?? os.arch(),
    cpuName: raw.CpuName?.trim() || base.cpuName,
    cpu: T('{v0} · {v1} núcleos / {v2} threads', { v0: raw.CpuName?.trim() || base.cpuName, v1: raw.Cores ?? '?', v2: raw.Logical ?? base.logicalCores }),
    physicalCores: Number(raw.Cores) || null,
    logicalCores: Number(raw.Logical) || base.logicalCores,
    ramGB,
    ram: `${ramGB} GB`,
    gpu: gpus.length ? gpus.map(g => g.name).join(' / ') : T('Não identificada'),
    gpuDetails: gpus,
    detectedAt: new Date().toISOString(),
  };
  log('info', `Sistema detectado em ${Date.now() - started} ms:`, { os: info.os, cpu: info.cpu, ram: info.ram, gpus: gpus.map(g => `${g.name} (${g.vendor}, ${g.vramGB ?? '?'} GB ${g.vramSource ?? ''})`) });
  return info;
}
