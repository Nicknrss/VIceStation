/**
 * O que no Windows e no PC tira desempenho do jogo: plano de energia, frequência do monitor, HD, Modo de Jogo, bateria e
 * memória. Só lê; cada correção é um botão no Diagnóstico.
 */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { TroubleshootCheck } from '../shared/types';
import { T } from './i18n';
import { log } from './logger';

const execFileAsync = promisify(execFile);
const SAVER = 'a1841308-3541-4fab-bc81-f71556f20b4a';
const BALANCED = '381b4222-f694-41f0-9685-ff5bb260df2e';

export interface PcFacts {
  /** A linha do "powercfg /getactivescheme": GUID e nome entre parênteses. */
  power?: string | null;
  /** AutoGameModeEnabled; ausente = ligado, o padrão do Windows. */
  gameMode?: number | null;
  hz?: number | null;
  maxHz?: number | null;
  /** Letra da unidade → SSD, HDD ou Unspecified. */
  disks?: Record<string, string> | null;
  /** Um item por pente: velocidade do pente, a que está em uso e o tipo (26 = DDR4, 34 = DDR5). */
  ram?: { speed: number; now: number; type: number }[] | null;
  onBattery?: boolean;
}

const script = (letters: string[]) => `
[Console]::OutputEncoding=[Text.Encoding]::UTF8
$ErrorActionPreference='Stop'; $o=@{}
try { $o.power=((powercfg /getactivescheme) -join ' ') } catch {}
try { $o.gameMode=(Get-ItemProperty 'HKCU:\\Software\\Microsoft\\GameBar').AutoGameModeEnabled } catch {}
try { $o.ram=@(Get-CimInstance Win32_PhysicalMemory | ForEach-Object { @{speed=[int]$_.Speed; now=[int]$_.ConfiguredClockSpeed; type=[int]$_.SMBIOSMemoryType} }) } catch {}
$o.disks=@{}
foreach ($l in @(${letters.map(l => `'${l}'`).join(',')})) { try { $n=(Get-Partition -DriveLetter $l).DiskNumber; $o.disks[$l]=[string](Get-PhysicalDisk | Where-Object DeviceId -eq $n).MediaType } catch {} }
try {
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices;
public static class VsModes {
  [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)] public struct M {
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst=32)] public string name; public short a,b,size,extra; public int fields,x,y,o,f; public short c,d,e,g,h;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst=32)] public string form; public short log; public int bits,w,ht,flags,hz,i1,i2,i3,i4,i5,i6,i7,i8; }
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern bool EnumDisplaySettingsW(string d, int n, ref M m);
  public static int[] Read() { var m=new M(); m.size=(short)Marshal.SizeOf(typeof(M)); if(!EnumDisplaySettingsW(null,-1,ref m)) return null;
    int w=m.w,h=m.ht,now=m.hz,max=m.hz; for(int i=0;EnumDisplaySettingsW(null,i,ref m);i++) if(m.w==w&&m.ht==h&&m.hz>max) max=m.hz; return new[]{now,max}; } }
'@
$r=[VsModes]::Read(); $o.hz=$r[0]; $o.maxHz=$r[1]
} catch {}
$o | ConvertTo-Json -Depth 4 -Compress`;

/** VICE_STATION_TEST_PC_FACTS (só nos testes): os dados prontos, sem olhar o PC. */
export async function readPcFacts(drives: string[], onBattery: boolean): Promise<PcFacts> {
  if (process.env.VICE_STATION_TEST_PC_FACTS) return JSON.parse(process.env.VICE_STATION_TEST_PC_FACTS) as PcFacts;
  const letters = [...new Set(drives.map(d => /^([a-z]):/i.exec(d)?.[1]?.toUpperCase()).filter((l): l is string => !!l))];
  try {
    const encoded = Buffer.from(script(letters), 'utf16le').toString('base64');
    const { stdout } = await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded], { windowsHide: true, timeout: 20000 });
    return { ...(JSON.parse(stdout.trim()) as PcFacts), onBattery };
  } catch (error) {
    log('warn', 'Não foi possível ler os dados de desempenho do PC:', error);
    return { onBattery };
  }
}

export function pcChecks(f: PcFacts): TroubleshootCheck[] {
  const out: TroubleshootCheck[] = [];
  const add = (id: TroubleshootCheck['id'], status: TroubleshootCheck['status'], title: string, detail: string, actions: TroubleshootCheck['actions'] = []) => out.push({ id, status, title, detail, actions });

  const guid = /[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/i.exec(f.power ?? '')?.[0].toLowerCase();
  if (guid === SAVER) {
    add('power-plan', 'warn', T('Plano de energia'), T('Economia de energia ligada: o processador e a placa rodam mais devagar.'), [
      { id: 'power-balanced', label: T('Usar o plano Equilibrado'), description: T('Troca o plano de energia do Windows. Dá para voltar nas configurações de energia.') },
    ]);
  } else if (guid) add('power-plan', 'ok', T('Plano de energia'), T('Plano {v0}, sem economia de energia.', { v0: /\(([^)]+)\)\s*\*?\s*$/.exec(f.power ?? '')?.[1] ?? '?' }));

  if (f.onBattery) add('battery', 'warn', T('Notebook na bateria'), T('Na bateria, a placa e o processador perdem desempenho. Ligue na tomada para jogar.'));

  if (f.hz && f.maxHz && f.hz > 1) {
    // 59 e 60, 143 e 144: o mesmo modo, arredondado.
    if (f.maxHz - f.hz > 5) {
      add('refresh-rate', 'warn', T('Frequência do monitor'), T('Em {v0} Hz, e o monitor aceita {v1} Hz nesta resolução.', { v0: f.hz, v1: f.maxHz }), [
        { id: 'open-display-settings', label: T('Abrir as configurações de tela'), description: T('Abre as Configurações do Windows, em Tela avançada.') },
      ]);
    } else add('refresh-rate', 'ok', T('Frequência do monitor'), T('Em {v0} Hz, o máximo do monitor nesta resolução.', { v0: f.hz }));
  }

  const disks = Object.entries(f.disks ?? {});
  const slow = disks.filter(([, kind]) => kind === 'HDD').map(([l]) => `${l}:`);
  if (slow.length) add('game-disk', 'warn', T('Disco do jogo'), T('Num HD ({v0}): o mundo do jogo carrega devagar e engasga. Passe para um SSD.', { v0: slow.join(', ') }));
  else if (disks.length && disks.every(([, kind]) => kind === 'SSD')) add('game-disk', 'ok', T('Disco do jogo'), T('Num SSD.'));

  if (f.gameMode === 0) {
    add('game-mode', 'warn', T('Modo de Jogo do Windows'), T('Desligado. Ligado, o Windows dá prioridade ao jogo e adia atualizações.'), [
      { id: 'game-mode-on', label: T('Ligar o Modo de Jogo'), description: T('Muda só essa opção do Windows, sem reiniciar.') },
    ]);
  } else if (f.gameMode !== undefined) add('game-mode', 'ok', T('Modo de Jogo do Windows'), T('Ligado.'));

  const ram = (f.ram ?? []).filter(r => r.now > 0);
  if (ram.length) {
    const now = Math.min(...ram.map(r => r.now));
    const rated = Math.min(...ram.map(r => r.speed));
    const basic = ram[0].type === 26 ? 2666 : ram[0].type === 34 ? 4800 : 0;
    const single = ram.length === 1 ? ` ${T('Só um pente de memória: dois pentes iguais dão mais FPS.')}` : '';
    if (rated > now * 1.05) add('ram-speed', 'warn', T('Velocidade da memória'), T('Rodando a {v0} MT/s, e os pentes são de {v1} MT/s. Ligue o XMP ou o EXPO na BIOS.', { v0: now, v1: rated }) + single);
    else if (now <= basic) add('ram-speed', 'info', T('Velocidade da memória'), T('A {v0} MT/s, a velocidade básica. Se os pentes forem mais rápidos, ligue o XMP ou o EXPO na BIOS.', { v0: now }) + single);
    else add('ram-speed', single ? 'info' : 'ok', T('Velocidade da memória'), T('A {v0} MT/s.', { v0: now }) + single);
  }
  return out;
}

export async function setBalancedPower(): Promise<void> {
  await execFileAsync('powercfg.exe', ['/setactive', BALANCED], { windowsHide: true, timeout: 10000 });
}
export async function setGameModeOn(): Promise<void> {
  await execFileAsync('reg.exe', ['add', 'HKCU\\Software\\Microsoft\\GameBar', '/v', 'AutoGameModeEnabled', '/t', 'REG_DWORD', '/d', '1', '/f'], { windowsHide: true, timeout: 10000 });
}
