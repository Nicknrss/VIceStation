/**
 * Fechar e abrir o VIceStation de novo:
 *  - uma janela escondida (o aviso de conquistas) não segura o processo, que travava a próxima abertura;
 *  - com o jogo aberto por ele, fechar a janela não derruba o jogo, e abrir de novo traz a janela de volta.
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { ROOT, cleanup, launch, safeClose, sha256, tempDir } from './_helpers.mjs';

const ELECTRON = createRequire(import.meta.url)('electron');
const OFFLINE = { VICE_STATION_LARP_API: 'http://127.0.0.1:9', VICE_STATION_TEST_GAME_PROCESSES: 'vs-reopen-none.exe', VICE_STATION_TEST_BOGDY_RUNTIMES: 'skip' };

after(cleanup);

function userData(name, extra = {}) {
  const dir = tempDir(name);
  fs.writeFileSync(
    path.join(dir, 'settings.json'),
    JSON.stringify({ schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true, onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '3.5.1' }, ...extra }),
  );
  return dir;
}

const exited = (proc, ms) =>
  proc.exitCode !== null ? Promise.resolve(true) : Promise.race([new Promise(r => proc.once('exit', () => r(true))), new Promise(r => setTimeout(() => r(false), ms))]);

const closeMain = app => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(w => w.isVisible())?.close());

describe('fechar e abrir de novo', { timeout: 180000 }, () => {
  test('uma janela escondida não mantém o processo vivo; a próxima abertura funciona', async () => {
    const dir = userData('reopen');
    const first = await launch(dir, OFFLINE);
    await first.app.evaluate(({ BrowserWindow }) => void new BrowserWindow({ show: false }));
    const proc = first.app.process();
    await closeMain(first.app).catch(() => {});
    assert.ok(await exited(proc, 10000), 'o processo termina com a janela');
    const second = await launch(dir, OFFLINE);
    await second.page.waitForSelector('[data-testid="dashboard"]');
    await safeClose(second.app);
  });

  test('jogo aberto pelo VIceStation: fechar a janela mantém o jogo; abrir de novo traz a janela; no fim, tudo termina', async () => {
    const larpDir = tempDir('reopen-port');
    for (const d of ['D3D12', 'fsr', 'xess', 'scripts']) fs.mkdirSync(path.join(larpDir, d), { recursive: true });
    // O executável do port é uma cópia do node: "victory-amd.exe run ..." roda o arquivo "run" da pasta.
    const exe = path.join(larpDir, 'victory-amd.exe');
    fs.copyFileSync(process.execPath, exe);
    fs.writeFileSync(path.join(larpDir, 'run'), "const fs = require('node:fs');\nconst t = setInterval(() => fs.existsSync('stop') && (clearInterval(t), process.exit(0)), 200);\n");
    fs.writeFileSync(path.join(larpDir, 'build-info.json'), JSON.stringify({ sha256: sha256(fs.readFileSync(exe)) }));
    for (const f of ['SDL3.dll', 'D3D12/D3D12Core.dll', 'fsr/amd_fidelityfx_loader_dx12.dll', 'xess/libxess.dll']) fs.writeFileSync(path.join(larpDir, f), 'x');
    const game = tempDir('reopen-game');
    fs.writeFileSync(path.join(game, 'game_scarlett_master.exe'), Buffer.alloc(4096, 1));
    fs.writeFileSync(path.join(larpDir, 'game-folder.txt'), game);

    const dir = userData('reopen-play', { larpDir, profile: 'series-x', gameExePath: path.join(game, 'game_scarlett_master.exe'), viceMenu: false, autoBackupBeforeLaunch: false, minimizeOnLaunch: false, gameOnAppMonitor: false, preferDedicatedGpu: false });
    const { app, page } = await launch(dir, OFFLINE);
    const proc = app.process();
    try {
      const r = await page.evaluate(() => window.viceStation.launchGame());
      assert.equal(r.ok, true, r.message);
      await closeMain(app).catch(() => {});
      assert.equal(await exited(proc, 3000), false, 'com o jogo aberto, o processo continua');

      const back = app.waitForEvent('window', { timeout: 20000 });
      const again = spawn(ELECTRON, [ROOT], { env: { ...process.env, ...OFFLINE, VICE_STATION_USER_DATA: dir }, stdio: 'ignore' });
      const window = await back;
      await window.waitForSelector('[data-testid="dashboard"]', { timeout: 20000 });
      assert.ok(await exited(again, 10000), 'a segunda abertura passa a vez para a primeira');

      await closeMain(app).catch(() => {});
      fs.writeFileSync(path.join(larpDir, 'stop'), '');
      assert.ok(await exited(proc, 20000), 'o jogo fechou e não há janela: o processo termina');
    } finally {
      fs.writeFileSync(path.join(larpDir, 'stop'), '');
      await safeClose(app);
    }
  });
});
