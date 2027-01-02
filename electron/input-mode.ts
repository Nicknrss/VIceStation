/**
 * Controle ou mouse, para todos os ports (4.1.1). A escolha é do VIceStation (settings.inputMode) e é gravada no port antes de
 * cada abertura, com o controle ligado:
 *   auto  some o ponteiro do mouse nos menus e no mapa; o teclado continua valendo
 *   pad   só o controle: teclado e mouse desligados
 *   port  não mexe em nada
 * Sem controle ligado, ou ao mudar a escolha, volta o que o jogador tinha: ninguém fica sem como jogar.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { InputMode } from '../shared/types';
import { bindingsOf, menuFile, readMenu, writeControls } from './controls';
import { larpPaths } from './larp';
import { log } from './logger';
import { readVodkaBindings, usesBindingsIni, writeVodkaBindings } from './vodka-bindings';

/** XInput, ou um controle da Sony ou da Nintendo. Volantes e manches não contam. */
const PROBE = `
Add-Type -TypeDefinition @'
using System.Runtime.InteropServices;
public static class P {
  [DllImport("xinput1_4.dll")] static extern int XInputGetState(int i, byte[] s);
  [StructLayout(LayoutKind.Sequential)] struct J { public int size, flags, x, y, z, r, u, v, buttons, number, pov, a, b; }
  [DllImport("winmm.dll")] static extern int joyGetPosEx(int i, ref J j);
  [DllImport("winmm.dll", CharSet=CharSet.Unicode)] static extern int joyGetDevCapsW(System.IntPtr i, byte[] c, int n);
  public static bool Any() {
    for (int i = 0; i < 4; i++) if (XInputGetState(i, new byte[16]) == 0) return true;
    for (int i = 0; i < 16; i++) {
      var j = new J(); j.size = Marshal.SizeOf(typeof(J)); j.flags = 255;
      if (joyGetPosEx(i, ref j) != 0) continue;
      var c = new byte[728];
      if (joyGetDevCapsW((System.IntPtr)i, c, c.Length) != 0) continue;
      int maker = c[0] | c[1] << 8;
      if (maker == 0x054C || maker == 0x057E) return true;
    }
    return false;
  }
}
'@
[P]::Any()`;

export function padConnected(): Promise<boolean> {
  const test = process.env.VICE_STATION_TEST_PAD;
  if (test) return Promise.resolve(test === '1');
  return new Promise(resolve => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', PROBE], { windowsHide: true, timeout: 8000 }, (error, out) => resolve(!error && /True/.test(out)));
  });
}

/** O que o jogador tinha antes de o VIceStation mudar, por arquivo. */
type Kept = Record<string, { had: string; wrote: string }>;
const keptFile = (userData: string) => path.join(userData, 'input-mode.json');
function readKept(userData: string): Kept {
  try {
    return JSON.parse(fs.readFileSync(keptFile(userData), 'utf8')) as Kept;
  } catch {
    return {};
  }
}

/** Há algo que o VIceStation mudou e ainda não devolveu? */
export const inputModeKept = (userData: string): boolean => Object.keys(readKept(userData)).length > 0;

/** Uma escolha guardada num arquivo do port: o valor de agora, e o que ela deve ser com `over`. */
async function override(kept: Kept, file: string, now: string, over: (had: string) => string, write: (value: string) => Promise<void>): Promise<void> {
  const key = file.toLowerCase();
  const before = kept[key];
  // Mudou depois de o VIceStation gravar: foi o jogador, e vale o que ele pôs.
  const had = before && before.wrote === now ? before.had : now;
  const want = over(had);
  if (want !== now) await write(want);
  if (want === had) delete kept[key];
  else kept[key] = { had, wrote: want };
}

export async function applyInputMode(larpDir: string, mode: InputMode, pad: boolean, userData: string): Promise<void> {
  const { port } = larpPaths(larpDir);
  if (port === 'cnf') return;
  const kept = readKept(userData);
  const start = JSON.stringify(kept);
  const only = mode === 'pad' && pad;
  const noPointer = only || (mode === 'auto' && pad);
  if (usesBindingsIni(port)) {
    const file = bindingsOf(larpDir);
    const { state } = readVodkaBindings(file, false);
    const bits = (on: boolean, pointer: boolean) => `${on ? 1 : 0}${pointer ? 1 : 0}`;
    await override(kept, file, bits(state.enabled, state.menuMouse), had => `${only ? '0' : had[0]}${noPointer ? '0' : had[1]}`, async value => {
      const full = larpPaths(larpDir);
      const extended = (port === 'vodka' || port === 'vodka-rdna') && full.continued;
      const next = readVodkaBindings(file, extended).state;
      await writeVodkaBindings(file, { ...next, enabled: value[0] === '1', menuMouse: value[1] === '1' });
    });
  }
  // Os que guardam o modo no menu_style.ini: LARP City, Vodka Continued, Clancy e Suspect.
  if (port === 'larpcity' || port === 'vodka' || port === 'vodka-rdna' || port === 'clancy' || port === 'suspect') {
    await override(kept, menuFile(larpDir), readMenu(larpDir).get('controls') ?? 'auto', had => (only ? 'pad' : had), value => writeControls(larpDir, { menu: { controls: value } }));
  }
  if (JSON.stringify(kept) === start) return;
  fs.writeFileSync(keptFile(userData), JSON.stringify(kept, null, 2), 'utf8');
  log('info', `Controle ou mouse (${mode}, controle ${pad ? 'ligado' : 'ausente'}): gravado em ${larpDir}.`);
}
