// Jogo no monitor do VIceStation: o script fixo (PowerShell + user32) leva a janela do jogo para o monitor dado.
// Uma janela de teste (WinForms) faz o papel do larp.exe; o "monitor" de destino é um retângulo escolhido aqui,
// então o teste funciona também num PC de um monitor só.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { after, describe, test } from 'node:test';
import { ROOT, cleanup, tempDir } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const { writePlaceScript, placeArgs } = require(path.join(ROOT, 'build/electron/window-place.js'));
after(cleanup);

const FAKE_GAME = String.raw`
param([switch]$Borderless)
Add-Type -AssemblyName System.Windows.Forms
Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public static class Dpi { [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr v); }'
[Dpi]::SetProcessDpiAwarenessContext([IntPtr](-4)) | Out-Null
$s = [Windows.Forms.Screen]::PrimaryScreen.Bounds
[Console]::Out.WriteLine("screen $($s.X),$($s.Y),$($s.Width),$($s.Height)")
$o = [Windows.Forms.Screen]::AllScreens | Where-Object { -not $_.Primary } | Select-Object -First 1
if ($o) { [Console]::Out.WriteLine("other $($o.Bounds.X),$($o.Bounds.Y),$($o.Bounds.Width),$($o.Bounds.Height)"); [Console]::Out.WriteLine("otherwork $($o.WorkingArea.X),$($o.WorkingArea.Y),$($o.WorkingArea.Width),$($o.WorkingArea.Height)") }
$f = New-Object Windows.Forms.Form
$f.Text = 'VIceStation teste de monitor'
$f.StartPosition = 'Manual'
if ($Borderless) { $f.FormBorderStyle = 'None'; $f.Bounds = $s } else { $f.Bounds = New-Object Drawing.Rectangle(($s.X + 40), ($s.Y + 40), 420, 320) }
$t = New-Object Windows.Forms.Timer
$t.Interval = 250
$t.Add_Tick({ [Console]::Out.WriteLine("at $($f.Left),$($f.Top),$($f.Width),$($f.Height)"); [Console]::Out.Flush() })
$t.Start()
[Windows.Forms.Application]::Run($f)
`;

async function fakeGame(borderless) {
  const dir = tempDir('monitor');
  const file = path.join(dir, 'fake-game.ps1');
  fs.writeFileSync(file, FAKE_GAME, 'utf8');
  const child = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', file, ...(borderless ? ['-Borderless'] : [])], { stdio: ['ignore', 'pipe', 'pipe'] });
  const state = { screen: null, at: null, other: null, otherwork: null, child };
  child.stdout.on('data', b => {
    for (const line of b.toString().split(/\r?\n/)) {
      const m = /^(screen|at|other|otherwork) (-?\d+),(-?\d+),(\d+),(\d+)/.exec(line);
      if (m) state[m[1]] = { x: +m[2], y: +m[3], width: +m[4], height: +m[5] };
    }
  });
  const end = Date.now() + 30000;
  while (!state.at && Date.now() < end) await new Promise(r => setTimeout(r, 200));
  assert.ok(state.at, 'a janela de teste abriu');
  return state;
}

function place(pid, monitor, work = monitor) {
  const script = writePlaceScript(tempDir('scripts'));
  return new Promise((resolve, reject) => {
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, ...placeArgs(monitor, work, { pid, timeoutSec: 40, settleSec: 1 })], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    child.stdout.on('data', b => (out += b));
    child.stderr.on('data', b => (err += b));
    child.on('exit', code => (code === 0 ? resolve(out) : reject(new Error(`código ${code}: ${err}`))));
  });
}

async function settledAt(state, want) {
  const end = Date.now() + 8000;
  while (Date.now() < end) {
    if (JSON.stringify(state.at) === JSON.stringify(want)) return;
    await new Promise(r => setTimeout(r, 200));
  }
  assert.deepEqual(state.at, want);
}

describe('jogo no monitor do VIceStation', { skip: process.platform !== 'win32' }, () => {
  test('janela comum: mesmo tamanho, centralizada na área de trabalho do outro monitor', { timeout: 90000 }, async () => {
    const g = await fakeGame(false);
    try {
      // Fora do centro da janela de teste (40,40 420x320) em qualquer tamanho de tela.
      const target = { x: g.screen.x + 300, y: g.screen.y + 200, width: 900, height: 700 };
      const out = await place(g.child.pid, target);
      assert.match(out, /moved /);
      const { width, height } = g.at;
      await settledAt(g, { x: target.x + Math.floor((900 - width) / 2), y: target.y + Math.floor((700 - height) / 2), width, height });
    } finally {
      g.child.kill();
    }
  });

  test('tela cheia sem borda: passa a cobrir o outro monitor inteiro', { timeout: 90000 }, async () => {
    const g = await fakeGame(true);
    try {
      assert.deepEqual(g.at, g.screen, 'a janela cobre o monitor');
      // O destino não pode conter o centro da janela (senão ela já conta como "no lugar"): no CI a tela é 1024x768.
      const target = { x: g.screen.x + 20, y: g.screen.y + 20, width: Math.floor(g.screen.width / 3), height: Math.floor(g.screen.height / 3) };
      const out = await place(g.child.pid, target);
      assert.match(out, /\(borderless\)/);
      await settledAt(g, target);
    } finally {
      g.child.kill();
    }
  });

  test('já no monitor certo: não mexe', { timeout: 90000 }, async () => {
    const g = await fakeGame(false);
    try {
      const before = { ...g.at };
      const out = await place(g.child.pid, g.screen);
      assert.match(out, /in-place/);
      assert.doesNotMatch(out, /moved/);
      await new Promise(r => setTimeout(r, 700));
      assert.deepEqual(g.at, before);
    } finally {
      g.child.kill();
    }
  });

  test('monitor real: tela cheia sem borda vai para o segundo monitor deste PC', { timeout: 90000 }, async t => {
    const g = await fakeGame(true);
    try {
      if (!g.other) return t.skip('este PC tem um monitor só');
      const out = await place(g.child.pid, g.other, g.otherwork);
      assert.match(out, /\(borderless\)/);
      await settledAt(g, g.other);
    } finally {
      g.child.kill();
    }
  });
});
