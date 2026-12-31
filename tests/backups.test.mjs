/**
 * Saves e backups de ponta a ponta: leitura dos saves no formato real do LARP (XGameSave), backup manual,
 * restauração com backup de segurança, backup corrompido recusado, bloqueio com o jogo aberto,
 * backup automático antes de jogar (sem repetir quando nada mudou) e apagar backup.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { cleanup, launch, makeFakeLarp, makeFakeVodka, navigate, safeClose, tempDir, autoConfirm, confirmMessages, ROOT } from './_helpers.mjs';
import { createRequire } from 'node:module';

const bk = createRequire(import.meta.url)(path.join(ROOT, 'build/electron/backups.js'));

after(cleanup);

/** manifest do LARP: strings com prefixo de tamanho u32 LE (nome, exibição, blobs). */
function manifest(...parts) {
  return Buffer.concat(
    parts.flatMap(p => {
      const b = Buffer.from(p, 'utf8');
      const len = Buffer.alloc(4);
      len.writeUInt32LE(b.length);
      return [len, b];
    }),
  );
}

function makeSave(title, folder, name, display, version, blobs) {
  const dir = path.join(title, 'saves', '0009000000000001', 'default', folder, `v${version}`);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'manifest'), manifest(name, display, ...blobs.map((_, i) => `blob${i}`)));
  blobs.forEach((content, i) => fs.writeFileSync(path.join(dir, String(i)), content));
  return dir;
}

function setup() {
  const userData = tempDir('backups');
  const game = tempDir('game');
  fs.writeFileSync(path.join(game, 'Game_Scarlett_Master.exe'), Buffer.alloc(4096, 1));
  const larp = makeFakeLarp(tempDir('larp-saves'));
  const title = path.join(larp, 'data', '7952987A');
  const slot1 = makeSave(title, 'slot1~0123456789abcdef', 'slot1', 'Vice City · 42%', 3, ['progresso original', 'x'.repeat(5000)]);
  makeSave(title, 'profile~fedcba9876543210', 'profile', '', 1, ['perfil']);
  fs.mkdirSync(path.join(title, 'storage'), { recursive: true });
  fs.writeFileSync(path.join(title, 'storage', 'persistent.bin'), Buffer.alloc(2048, 7));
  fs.writeFileSync(path.join(title, 'settings.ini'), 'lang=pt\n');
  fs.writeFileSync(
    path.join(userData, 'settings.json'),
    JSON.stringify({
      schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true,
      gameExePath: path.join(game, 'Game_Scarlett_Master.exe'), larpDir: larp, profile: 'series-x',
      onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '0.5.0' },
      systemInfo: null,
    }),
  );
  return { userData, larp, title, slot1, backups: path.join(userData, 'backups') };
}

// Só o jogo desta suíte: outra, rodando ao mesmo tempo, abre processos de mentira com os nomes de verdade.
const env = { VICE_STATION_LARP_API: 'http://127.0.0.1:9', VICE_STATION_TEST_GAME_PROCESSES: 'vs-backups-teste.exe' };

/** Espera o fim da sessão do launch.ps1 falso (consulta o status de verdade, a cada 500 ms). */
async function waitGameClosed(page, timeout = 30000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (!(await page.evaluate(() => window.viceStation.getGameStatus())).running) return;
    await new Promise(r => setTimeout(r, 500));
  }
  throw new Error('O jogo falso não terminou a tempo.');
}


describe('Saves e backups', { timeout: 240000 }, () => {
  const ctx = setup();
  /** Backups do LARP City falso: desde a 3.1.0 ficam na subpasta do port ("LARP City"). */
  const larpBackupsDir = () => path.join(ctx.backups, 'LARP City');

  test('Saves: lista os saves reais com nome de exibição e storage', { timeout: 60000 }, async () => {
    const { app, page, errors } = await launch(ctx.userData, env);
    try {
      assert.equal(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getTitle()), 'VIceStation');
      await navigate(page, 'saves', 'Saves');
      await page.waitForSelector('[data-testid="saves-count"]:has-text("2")');
      const list = await page.locator('[data-testid="saves-list"]').innerText();
      assert.match(list, /Vice City · 42%/);
      assert.match(list, /gravação 3/);
      assert.match(list, /profile/);
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });

  test('Backup manual → alterar save → restaurar com backup de segurança', { timeout: 90000 }, async () => {
    const { app, page } = await launch(ctx.userData, env);
    await autoConfirm(page);
    try {
      await navigate(page, 'backups', 'Backups');
      await page.fill('[data-testid="backup-note"]', 'antes da missão');
      await page.click('[data-testid="backup-create"]');
      await page.waitForSelector('[data-testid="backup-result"]:has-text("Backup criado")');
      await page.waitForSelector('[data-testid="backup-item"][data-reason="manual"]');
      assert.match(await page.locator('[data-testid="backup-item"]').first().innerText(), /antes da missão/);
      const zips = fs.readdirSync(larpBackupsDir()).filter(f => f.endsWith('.zip'));
      assert.equal(zips.length, 1);

      // O jogo "salva" progresso novo e cria outro save.
      fs.writeFileSync(path.join(ctx.slot1, '0'), 'progresso NOVO');
      makeSave(ctx.title, 'slot2~1111111111111111', 'slot2', 'Novo jogo', 1, ['novo']);

      await page.click('[data-testid="backup-item"][data-reason="manual"] [data-testid="backup-restore"]');
      await page.waitForSelector('[data-testid="backup-result"]:has-text("Backup restaurado")', { timeout: 60000 });
      assert.match(await page.locator('[data-testid="backup-result"]').innerText(), /backup de segurança/);

      assert.equal(fs.readFileSync(path.join(ctx.slot1, '0'), 'utf8'), 'progresso original', 'save restaurado');
      assert.ok(!fs.existsSync(path.join(ctx.title, 'saves', '0009000000000001', 'default', 'slot2~1111111111111111')), 'estado exatamente igual ao do backup');
      assert.ok(fs.existsSync(path.join(ctx.title, 'storage', 'persistent.bin')), 'storage restaurado junto');
      await page.waitForSelector('[data-testid="backup-item"][data-reason="before-restore"]');
      const leftovers = fs.readdirSync(path.join(ctx.larp, 'data')).filter(f => f.startsWith('.vicestation'));
      assert.deepEqual(leftovers, [], 'sem pastas temporárias');
    } finally {
      await safeClose(app);
    }
  });

  test('Backup corrompido: restauração recusada e saves intactos', { timeout: 60000 }, async () => {
    const safety = fs.readdirSync(larpBackupsDir()).find(f => f.endsWith('-before-restore.zip'));
    const file = path.join(larpBackupsDir(), safety);
    const buf = fs.readFileSync(file);
    buf[buf.length - 30] ^= 0xff;
    fs.writeFileSync(file, buf);
    const { app, page } = await launch(ctx.userData, env);
    await autoConfirm(page);
    try {
      await navigate(page, 'backups', 'Backups');
      await page.click('[data-testid="backup-item"][data-reason="before-restore"] [data-testid="backup-restore"]');
      await page.waitForSelector('[data-testid="backup-result"]:has-text("SHA-256 não confere")');
      assert.equal(fs.readFileSync(path.join(ctx.slot1, '0'), 'utf8'), 'progresso original');
    } finally {
      await safeClose(app);
    }
  });

  test('Antes de jogar: backup automático só quando os saves mudaram; bloqueado com o jogo aberto', { timeout: 90000 }, async () => {
    const { app, page } = await launch(ctx.userData, env);
    try {
      const before = fs.readdirSync(larpBackupsDir()).filter(f => f.endsWith('-before-launch.zip')).length;
      fs.writeFileSync(path.join(ctx.slot1, '1'), 'mudou');
      const r1 = await page.evaluate(() => window.viceStation.launchGame({ ignoreVendorMismatch: true }));
      assert.equal(r1.ok, true, r1.message);
      assert.equal(fs.readdirSync(larpBackupsDir()).filter(f => f.endsWith('-before-launch.zip')).length, before + 1, 'backup automático criado');

      // Com o jogo "aberto", backup manual é recusado.
      const blocked = await page.evaluate(() => window.viceStation.createBackup(''));
      assert.equal(blocked.ok, false);
      assert.match(blocked.error, /Feche o jogo/);

      // Fim da sessão (launch.ps1 falso dura 8 s); nova partida sem mudanças não gera outro backup.
      await waitGameClosed(page);
      const r2 = await page.evaluate(() => window.viceStation.launchGame({ ignoreVendorMismatch: true }));
      assert.equal(r2.ok, true, r2.message);
      assert.equal(fs.readdirSync(larpBackupsDir()).filter(f => f.endsWith('-before-launch.zip')).length, before + 1, 'sem backup repetido');
      await waitGameClosed(page);
    } finally {
      await safeClose(app);
    }
  });

  test('Apagar backup pede confirmação e não toca nos saves', { timeout: 60000 }, async () => {
    const { app, page } = await launch(ctx.userData, env);
    await autoConfirm(page);
    try {
      await navigate(page, 'backups', 'Backups');
      const count = await page.locator('[data-testid="backup-item"]').count();
      await page.click('[data-testid="backup-item"][data-reason="manual"] [data-testid="backup-delete"]');
      await page.waitForSelector('[data-testid="backup-result"]:has-text("Backup apagado")');
      assert.equal(await page.locator('[data-testid="backup-item"]').count(), count - 1);
      assert.match((await confirmMessages(page))[0], /Apagar o backup/);
      assert.ok(fs.existsSync(path.join(ctx.slot1, '0')), 'saves intactos');
    } finally {
      await safeClose(app);
    }
  });
});

describe('backups separados por port', () => {
  function savesAt(dir) {
    const title = path.join(dir, 'data', '7952987A');
    makeSave(title, 'slot1~0123456789abcdef', 'slot1', 'Vice City · 42%', 3, ['progresso']);
    fs.mkdirSync(path.join(title, 'storage'), { recursive: true });
    fs.writeFileSync(path.join(title, 'storage', 'persistent.bin'), Buffer.alloc(128, 7));
    return title;
  }

  test('lista filtra pelo port atual, legado sem port aparece, restaurar de outro port é recusado', async () => {
    const larp = makeFakeLarp(tempDir('larp-port'));
    savesAt(larp);
    const vodka = makeFakeVodka(tempDir('vodka-port'));
    savesAt(vodka);
    const dir = tempDir('backups-port');
    const a = await bk.createBackup({ dir, larpDir: larp, larpVersion: '1.3.0', reason: 'manual', containers: 1 });
    const b = await bk.createBackup({ dir, larpDir: vodka, larpVersion: '0.5.5', reason: 'manual', containers: 1 });
    assert.equal(a.port, 'larpcity');
    assert.equal(b.port, 'vodka');

    // Legado: sidecar sem o campo port continua aparecendo nos dois ports.
    const legacyId = 'VIceStation-saves-20260101-000000-manual';
    // Desde a 3.1.0 cada port tem a sua subpasta; o legado fica na raiz.
    const sidecar = JSON.parse(fs.readFileSync(path.join(path.dirname(a.file), `${a.id}.json`), 'utf8'));
    delete sidecar.port;
    sidecar.id = legacyId;
    fs.writeFileSync(path.join(dir, `${legacyId}.zip`), Buffer.alloc(0));
    fs.writeFileSync(path.join(dir, `${legacyId}.json`), JSON.stringify(sidecar), 'utf8');

    const larpList = await bk.listBackups(dir, false, 'larpcity');
    assert.deepEqual(larpList.backups.map(x => x.port ?? 'legado').sort(), ['larpcity', 'legado']);
    const vodkaList = await bk.listBackups(dir, false, 'vodka');
    assert.deepEqual(vodkaList.backups.map(x => x.port ?? 'legado').sort(), ['legado', 'vodka']);
    assert.equal((await bk.listBackups(dir, false)).backups.length, 3);

    await assert.rejects(
      () => bk.restoreBackup({ dir, id: b.id, larpDir: larp, larpVersion: '1.3.0', containers: 1 }),
      /outro port/,
    );
  });
});
