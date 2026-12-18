// Conquistas locais: base de dados, armazenamento (achievements.json) e a página com a notificação.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { cleanup, launch, makeFakeLarp, navigate, safeClose, tempDir, autoConfirm } from './_helpers.mjs';
import { ROOT } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const store = require(path.join(ROOT, 'build/electron/achievements.js'));
const watch = require(path.join(ROOT, 'build/electron/achievement-watch.js'));
const awards = require(path.join(ROOT, 'build/electron/save-awards.js'));
const ids = require(path.join(ROOT, 'build/shared/achievement-ids.js'));
const { ACHIEVEMENTS } = await import('../shared/achievements.ts');
const { ACHIEVEMENT_NAMES, ACHIEVEMENT_DESCRIPTIONS } = await import('../shared/achievement-texts.ts');

after(cleanup);

const MYTHIC = ACHIEVEMENTS.find(a => a.mythic);
const others = ACHIEVEMENTS.filter(a => !a.mythic);

describe('base de conquistas', () => {
  test('55 conquistas, 1.000 G, 28 secretas, ids únicos, uma Mítica', () => {
    assert.equal(ACHIEVEMENTS.length, 55);
    assert.equal(ACHIEVEMENTS.reduce((s, a) => s + a.gamerscore, 0), 1000);
    assert.equal(ACHIEVEMENTS.filter(a => a.hidden).length, 28);
    assert.equal(new Set(ACHIEVEMENTS.map(a => a.id)).size, 55);
    assert.equal(ACHIEVEMENTS.filter(a => a.mythic).length, 1);
    assert.equal(MYTHIC.name, 'Vice Got a Price!');
  });
  test('nomes no idioma do usuário: os 13 idiomas traduzidos têm os 55 nomes, sem vazio', () => {
    const langs = Object.keys(ACHIEVEMENT_DESCRIPTIONS).sort();
    assert.deepEqual(Object.keys(ACHIEVEMENT_NAMES).sort(), langs);
    assert.equal(langs.length, 13);
    for (const lang of langs) {
      for (const a of ACHIEVEMENTS) assert.ok(ACHIEVEMENT_NAMES[lang][a.id]?.trim(), `${lang}: ${a.id}`);
      assert.equal(Object.keys(ACHIEVEMENT_NAMES[lang]).length, ACHIEVEMENTS.length, lang);
    }
  });
});

describe('armazenamento local', () => {
  test('sem arquivo: nada desbloqueado; desbloquear grava com data e origem', () => {
    const dir = tempDir('ach');
    assert.deepEqual(store.readAchievements(dir), { unlocked: {}, corrupt: false, pending: [], xboxIds: {} });
    const r = store.unlockAchievement(dir, 'baited-my-tackle', 'manual', new Date('2026-12-09T12:00:00Z'));
    assert.deepEqual(r.newly, ['baited-my-tackle']);
    const saved = JSON.parse(fs.readFileSync(path.join(dir, 'achievements.json'), 'utf8'));
    assert.deepEqual(saved.unlocked['baited-my-tackle'], { at: '2026-12-09T12:00:00.000Z', source: 'manual' });
    // De novo: nada muda, data original mantida.
    assert.deepEqual(store.unlockAchievement(dir, 'baited-my-tackle', 'manual').newly, []);
    assert.equal(store.readAchievements(dir).unlocked['baited-my-tackle'].at, '2026-12-09T12:00:00.000Z');
  });

  test('a Mítica não se marca à mão e desbloqueia sozinha com a última; desmarcar uma volta a travá-la', () => {
    const dir = tempDir('ach');
    assert.throws(() => store.unlockAchievement(dir, MYTHIC.id, 'manual'), /Mítica/);
    for (const a of others.slice(0, -1)) assert.deepEqual(store.unlockAchievement(dir, a.id, 'manual').newly, [a.id]);
    const last = others.at(-1);
    assert.deepEqual(store.unlockAchievement(dir, last.id, 'manual').newly, [last.id, MYTHIC.id]);
    const after = store.lockAchievement(dir, others[0].id);
    assert.equal(after.unlocked[others[0].id], undefined);
    assert.equal(after.unlocked[MYTHIC.id], undefined);
  });

  test('id desconhecido é recusado; arquivo corrompido é guardado e não quebra', () => {
    const dir = tempDir('ach');
    assert.throws(() => store.unlockAchievement(dir, 'nao-existe', 'manual'), /desconhecida/);
    fs.writeFileSync(path.join(dir, 'achievements.json'), '{ quebrado');
    assert.deepEqual(store.readAchievements(dir), { unlocked: {}, corrupt: true, pending: [], xboxIds: {} });
    assert.ok(fs.readdirSync(dir).some(f => f.startsWith('achievements.json.corrupt-')));
    // Entradas inválidas são descartadas na leitura.
    fs.writeFileSync(path.join(dir, 'achievements.json'), JSON.stringify({ unlocked: { 'stick-fiddler': { at: '2026-12-01T00:00:00Z', source: 'x' }, falso: { at: '2026-12-01T00:00:00Z' }, trust: { at: 'ontem' } } }));
    assert.deepEqual(store.readAchievements(dir).unlocked, { 'stick-fiddler': { at: '2026-12-01T00:00:00Z', source: 'manual' } });
  });
});

function seed(achievements) {
  const userData = tempDir('ud-ach');
  const game = tempDir('jogo-ach');
  fs.writeFileSync(path.join(game, 'Game_Scarlett_Master.exe'), 'x');
  fs.writeFileSync(
    path.join(userData, 'settings.json'),
    JSON.stringify({
      schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true,
      gameExePath: path.join(game, 'Game_Scarlett_Master.exe'), larpDir: makeFakeLarp(tempDir('larp-ach')), profile: 'series-x',
      onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '1.0.0' },
    }),
  );
  if (achievements) fs.writeFileSync(path.join(userData, 'achievements.json'), JSON.stringify({ version: 1, unlocked: achievements }));
  return userData;
}

describe('interface', () => {
  test('desbloquear mostra a notificação, soma o gamerscore e persiste; secreta se revela; desmarcar', { timeout: 90000 }, async () => {
    const userData = seed();
    const env = { VICE_STATION_LARP_API: 'http://127.0.0.1:9' };
    const { app, page, errors } = await launch(userData, env);
    try {
      await navigate(page, 'achievements', 'Conquistas');
      await page.waitForSelector('[data-testid="ach-score"]:has-text("0 / 1000 G")');
      // Secreta: nome escondido até revelar.
      await page.waitForSelector('[data-testid="ach-trust"]:has-text("Conquista secreta")');
      await page.click('[data-testid="ach-reveal-trust"]');
      await page.waitForSelector('[data-testid="ach-trust"]:has-text("Conclua Breakfast Run.")');

      await page.click('[data-testid="ach-sound"]'); // sem som no teste
      await page.click('[data-testid="ach-unlock-baited-my-tackle"]');
      await page.waitForSelector('[data-testid="ach-toast"]:has-text("Conquista desbloqueada")');
      await page.waitForSelector('[data-testid="ach-toast"]:has-text("10 G – Isca no anzol")');
      await page.waitForSelector('[data-testid="ach-score"]:has-text("10 / 1000 G")');
      await page.waitForSelector('[data-testid="ach-count"]:has-text("1 de 55 conquistas")');
      // Na lista, o nome traduzido; a busca acha pelo traduzido e pelo original em inglês.
      await page.waitForSelector('[data-testid="ach-baited-my-tackle"]:has-text("Isca no anzol")');
      for (const q of ['isca no anzol', 'baited my tackle']) {
        await page.fill('[data-testid="ach-search"]', q);
        await page.waitForFunction(() => document.querySelectorAll('[data-testid="ach-list"] > li').length === 1);
        await page.waitForSelector('[data-testid="ach-baited-my-tackle"]');
      }
      await page.fill('[data-testid="ach-search"]', '');
      assert.equal(JSON.parse(fs.readFileSync(path.join(userData, 'achievements.json'), 'utf8')).unlocked['baited-my-tackle'].source, 'manual');
      await page.waitForSelector('[data-testid="ach-toast"]', { state: 'detached', timeout: 10000 });
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }

    const second = await launch(userData, env);
    try {
      await autoConfirm(second.page);
      await navigate(second.page, 'achievements', 'Conquistas');
      await second.page.waitForSelector('[data-testid="ach-baited-my-tackle"][data-unlocked="true"]');
      await second.page.click('[data-testid="ach-filter-unlocked"]');
      assert.equal(await second.page.locator('[data-testid="ach-list"] > li').count(), 1);
      await second.page.click('[data-testid="ach-relock-baited-my-tackle"]');
      await second.page.waitForSelector('[data-testid="ach-score"]:has-text("0 / 1000 G")');
    } finally {
      await safeClose(second.app);
    }
  });

  test('desbloquear uma conquista lá embaixo não mexe na página: ela fica no mesmo lugar até reabrir', { timeout: 90000 }, async () => {
    const userData = seed();
    const { app, page, errors } = await launch(userData, { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
    try {
      await navigate(page, 'achievements', 'Conquistas');
      await page.click('[data-testid="ach-sound"]');
      const ids = () => page.locator('[data-testid="ach-list"] > li').evaluateAll(els => els.map(e => e.getAttribute('data-testid')));
      const before = await ids();
      const target = before[before.length - 3];
      const item = page.locator(`[data-testid="${target}"]`);
      await item.scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      const y0 = (await item.boundingBox()).y;
      await item.locator('[data-testid^="ach-unlock-"]').click();
      await page.waitForSelector(`[data-testid="${target}"][data-unlocked="true"]`);
      await page.waitForTimeout(500);
      assert.ok(Math.abs((await item.boundingBox()).y - y0) < 4, `a conquista saiu do lugar: ${y0} → ${(await item.boundingBox()).y}`);
      assert.deepEqual(await ids(), before, 'a ordem não muda enquanto a página está aberta');
      // Ao trocar o filtro (ou reabrir a página), as desbloqueadas vão para o topo, como antes.
      await page.click('[data-testid="ach-filter-unlocked"]');
      await page.click('[data-testid="ach-filter-all"]');
      assert.equal((await ids())[1], target, 'depois da Mítica, a desbloqueada');
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });

  test('ordem em que pegou: nº de cada uma, primeira e mais recente com a data, três jeitos de ordenar', { timeout: 90000 }, async () => {
    const [a, b, c, d] = [ACHIEVEMENTS[5], ACHIEVEMENTS[2], ACHIEVEMENTS[9], ACHIEVEMENTS[1]];
    const userData = seed({
      [d.id]: { at: '2026-12-10T21:00:00.000Z', source: 'auto' },
      [c.id]: { at: '2026-12-03T12:00:00.000Z', source: 'auto' },
      [a.id]: { at: '2026-12-01T09:30:00.000Z', source: 'manual' },
      [b.id]: { at: '2026-12-03T12:00:00.000Z', source: 'auto' },
    });
    const { app, page, errors } = await launch(userData, { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
    try {
      await navigate(page, 'achievements', 'Conquistas');
      // Mesma data (lidas do mesmo save): vale a ordem da lista.
      for (const [x, n] of [[a, 1], [b, 2], [c, 3], [d, 4]]) await page.waitForSelector(`[data-testid="ach-rank-${x.id}"]:text-is("#${n}")`);
      assert.equal(await page.locator(`[data-testid="ach-rank-${a.id}"]`).getAttribute('title'), '1ª conquista desbloqueada');
      await page.waitForSelector('[data-testid="ach-first"]:has-text("Primeira conquista"):has-text("2026")');
      await page.waitForSelector('[data-testid="ach-latest"]:has-text("Mais recente")');
      assert.match(await page.locator('[data-testid="ach-first"]').innerText(), /1 de dezembro de 2026/);
      assert.match(await page.locator('[data-testid="ach-latest"]').innerText(), /10 de dezembro de 2026/);

      const ids = async () => (await page.locator('[data-testid="ach-list"] > li').evaluateAll(els => els.map(e => e.getAttribute('data-testid')))).map(t => t.slice(4));
      // Padrão: mais recentes primeiro (depois da Mítica).
      assert.deepEqual((await ids()).slice(1, 5), [d.id, c.id, b.id, a.id]);
      await page.click('[data-testid="ach-sort-oldest"]');
      assert.deepEqual((await ids()).slice(0, 4), [a.id, b.id, c.id, d.id]);
      await page.click('[data-testid="ach-sort-list"]');
      assert.deepEqual(await ids(), ACHIEVEMENTS.map(x => x.id));
      // A escolha fica guardada.
      await navigate(page, 'overview', 'Visão geral');
      await navigate(page, 'achievements', 'Conquistas');
      assert.equal(await page.locator('[data-testid="ach-sort"]').getAttribute('data-value'), 'list');
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });

  test('a última conquista dispara também a Mítica, uma notificação depois da outra', { timeout: 90000 }, async () => {
    const pre = Object.fromEntries(others.slice(0, -1).map(a => [a.id, { at: '2026-12-01T00:00:00Z', source: 'manual' }]));
    const last = others.at(-1);
    const { app, page, errors } = await launch(seed(pre), { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
    try {
      await navigate(page, 'achievements', 'Conquistas');
      await page.click('[data-testid="ach-sound"]');
      await page.click('[data-testid="ach-filter-locked"]');
      await page.click(`[data-testid="ach-unlock-${last.id}"]`);
      await page.waitForSelector(`[data-testid="ach-toast"][data-id="${last.id}"]`);
      await page.waitForSelector(`[data-testid="ach-toast"][data-id="${MYTHIC.id}"]:has-text("Conquista Mítica desbloqueada")`, { timeout: 10000 });
      await page.waitForSelector('[data-testid="ach-score"]:has-text("1000 / 1000 G")');
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });
});

// Linha como o LARP (tracing com cores) grava no play.log; o formato vem de um play.log real.
const E = '\x1b';
const logLine = (at, id, percent) =>
  `${E}[2m${at}${E}[0m ${E}[32m INFO${E}[0m ${E}[2mlarp_hle::modules::xuser${E}[0m${E}[2m:${E}[0m achievement: progress reported ${E}[3mid${E}[0m${E}[2m=${E}[0m${id} ${E}[3mpercent${E}[0m${E}[2m=${E}[0m${percent}`;

describe('detecção automática (play.log)', () => {
  test('lê as linhas do LARP com cores, CRLF e ignora o resto', () => {
    const text = ['larp 1.3.0', logLine('2026-12-09T18:10:56.784596Z', '12', 100), 'achievement: progress reported id=bad', logLine('2026-12-09T18:11:00Z', '3', 40)].join('\r\n');
    assert.deepEqual(watch.parseAchievementLines(text), [
      { xboxId: '12', percent: 100, at: '2026-12-09T18:10:56.784Z' },
      { xboxId: '3', percent: 40, at: '2026-12-09T18:11:00.000Z' },
    ]);
  });

  test('nº novo fica pendente; identificado uma vez, o mesmo nº desbloqueia sozinho; cada evento conta uma vez', () => {
    const dir = tempDir('ach-auto');
    const ev = (at, xboxId, percent = 100) => ({ at, xboxId, percent });
    let r = store.applyDetected(dir, [ev('2026-12-09T10:00:00.000Z', '112'), ev('2026-12-09T10:01:00.000Z', '103', 40)]);
    assert.deepEqual(r.newly, []);
    assert.deepEqual(r.pendingAdded, ['112']); // 40% não conta
    assert.deepEqual(r.state.pending, [{ xboxId: '112', at: '2026-12-09T10:00:00.000Z' }]);

    r = store.assignXboxId(dir, '112', 'baited-my-tackle');
    assert.deepEqual(r.newly, ['baited-my-tackle']);
    assert.deepEqual(r.state.unlocked['baited-my-tackle'], { at: '2026-12-09T10:00:00.000Z', source: 'auto' });
    assert.deepEqual(r.state.xboxIds, { 112: 'baited-my-tackle' });
    assert.deepEqual(r.state.pending, []);
    assert.throws(() => store.assignXboxId(dir, '112', 'trust'), /pendente/);

    // Desmarcar e reler o mesmo log não desbloqueia de novo; um evento novo do mesmo nº, sim.
    store.lockAchievement(dir, 'baited-my-tackle');
    assert.deepEqual(store.applyDetected(dir, [ev('2026-12-09T10:00:00.000Z', '112')]).newly, []);
    r = store.applyDetected(dir, [ev('2026-12-10T09:00:00.000Z', '112')]);
    assert.deepEqual(r.newly, ['baited-my-tackle']);
    assert.equal(r.state.unlocked['baited-my-tackle'].source, 'auto');

    // Uma conquista não recebe dois números; descartar remove o pendente.
    store.applyDetected(dir, [ev('2026-12-10T09:05:00.000Z', '199')]);
    assert.throws(() => store.assignXboxId(dir, '199', 'baited-my-tackle'), /nº 112/);
    assert.throws(() => store.assignXboxId(dir, '199', MYTHIC.id), /Mítica/);
    assert.deepEqual(store.dismissPending(dir, '199').pending, []);
  });

  test('formato da proposta larpcity/larp#3313: achievements.txt e "achievement unlocked" no play.log', () => {
    assert.deepEqual(watch.parseAchievementsFile('# larp achievement progress: <id>\\t<percent>, the highest the title reported\r\n112\t100\n103\t40\nlixo\n 150 100 \n'), ['112', '150']);
    const larp = tempDir('larp-3313');
    const ud = tempDir('ud-3313');
    fs.mkdirSync(path.join(larp, 'data', '7952987A'), { recursive: true });
    fs.mkdirSync(path.join(larp, 'logs'), { recursive: true });
    fs.writeFileSync(path.join(larp, 'data', '7952987A', 'achievements.txt'), '# x\n112\t100\n103\t40\n');
    const now = new Date('2026-12-10T08:00:00Z');
    let r = watch.scanPlayLog(larp, ud, now);
    assert.deepEqual(r.pendingAdded, ['112']);
    store.assignXboxId(ud, '112', 'baited-my-tackle');
    assert.equal(store.readAchievements(ud).unlocked['baited-my-tackle'].at, '2026-12-10T08:00:00.000Z');
    // Desmarcada, reler o mesmo arquivo não a desbloqueia de novo.
    store.lockAchievement(ud, 'baited-my-tackle');
    assert.deepEqual(watch.scanPlayLog(larp, ud).newly, []);
    // Uma conquista nova chega pelo log (com data) e pelo arquivo: conta uma vez só.
    fs.writeFileSync(path.join(larp, 'logs', 'play.log'), `${E}[2m2026-12-10T09:00:00.5Z${E}[0m ${E}[32m INFO${E}[0m ${E}[2mlarp_hle::achievements${E}[0m${E}[2m:${E}[0m achievement unlocked ${E}[3mid${E}[0m${E}[2m=${E}[0m103`);
    fs.writeFileSync(path.join(larp, 'data', '7952987A', 'achievements.txt'), '# x\n112\t100\n103\t100\n');
    r = watch.scanPlayLog(larp, ud);
    assert.deepEqual(r.pendingAdded, ['103']);
    assert.deepEqual(r.state.pending, [{ xboxId: '103', at: '2026-12-10T09:00:00.500Z' }]);
    store.dismissPending(ud, '103');
    assert.deepEqual(watch.scanPlayLog(larp, ud).pendingAdded, []);
  });

  test('a última conquista detectada desbloqueia também a Mítica, com origem automática', () => {
    const dir = tempDir('ach-auto-m');
    const last = others.at(-1);
    fs.writeFileSync(
      path.join(dir, 'achievements.json'),
      JSON.stringify({ unlocked: Object.fromEntries(others.slice(0, -1).map(a => [a.id, { at: '2026-12-01T00:00:00Z', source: 'manual' }])), xboxIds: {} }),
    );
    const r = store.applyDetected(dir, [{ xboxId: '54', percent: 100, at: '2026-12-09T10:00:00.000Z' }]);
    assert.deepEqual(r.newly, [last.id, MYTHIC.id]);
    assert.equal(r.state.unlocked[MYTHIC.id].source, 'auto');
  });

  test('na tela: o nº detectado aparece para identificar, depois o próximo evento desbloqueia sozinho', { timeout: 120000 }, async () => {
    const userData = seed();
    const larpDir = JSON.parse(fs.readFileSync(path.join(userData, 'settings.json'), 'utf8')).larpDir;
    const playLog = path.join(larpDir, 'logs', 'play.log');
    fs.mkdirSync(path.dirname(playLog), { recursive: true });
    fs.writeFileSync(playLog, ['larp 1.3.0', logLine('2026-12-09T18:10:56.784596Z', '112', 100)].join('\n'));
    const { app, page, errors } = await launch(userData, { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
    try {
      await page.waitForSelector('[data-testid="nav-dot-achievements"]', { timeout: 15000 });
      await navigate(page, 'achievements', 'Conquistas');
      await page.click('[data-testid="ach-sound"]');
      await page.waitForSelector('[data-testid="ach-pending-112"]:has-text("Conquista nº 112 do jogo")');
      await page.selectOption('[data-testid="ach-pending-select-112"]', 'baited-my-tackle');
      await page.click('[data-testid="ach-pending-assign-112"]');
      await page.waitForSelector('[data-testid="ach-toast"]:has-text("10 G – Isca no anzol")');
      await page.waitForSelector('[data-testid="ach-auto-baited-my-tackle"]:has-text("Automática")');
      await page.waitForSelector('[data-testid="ach-pending"]', { state: 'detached' });
      await page.waitForSelector('[data-testid="ach-auto-status"]:has-text("automaticamente: 1")');
      await page.waitForSelector('[data-testid="ach-toast"]', { state: 'detached', timeout: 10000 });

      // Desmarca; o jogo reporta de novo numa sessão nova: volta sozinho, sem perguntar.
      await autoConfirm(page);
      await page.click('[data-testid="ach-relock-baited-my-tackle"]');
      await page.waitForSelector('[data-testid="ach-score"]:has-text("0 / 1000 G")');
      fs.appendFileSync(playLog, '\n' + logLine('2026-12-09T19:00:00Z', '112', 100));
      await navigate(page, 'overview', 'Visão geral');
      await navigate(page, 'achievements', 'Conquistas');
      await page.waitForSelector('[data-testid="ach-toast"]:has-text("Isca no anzol")');
      await page.waitForSelector('[data-testid="ach-score"]:has-text("10 / 1000 G")');
      assert.equal(await page.locator('[data-testid="ach-pending"]').count(), 0);
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });
});

describe('aviso sobre o jogo (overlay)', () => {
  test('conquista detectada com o app minimizado: o aviso aparece por cima de tudo, no canto inferior direito', { timeout: 120000 }, async () => {
    const userData = seed();
    const larpDir = JSON.parse(fs.readFileSync(path.join(userData, 'settings.json'), 'utf8')).larpDir;
    const playLog = path.join(larpDir, 'logs', 'play.log');
    fs.mkdirSync(path.dirname(playLog), { recursive: true });
    fs.writeFileSync(playLog, 'larp 1.3.0\n');
    const { app, page, errors } = await launch(userData, { VICE_STATION_LARP_API: 'http://127.0.0.1:9', VICE_STATION_ACH_SCAN_MS: '500' });
    try {
      await page.waitForSelector('[data-testid="page-title"]');
      await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].minimize());
      fs.appendFileSync(playLog, logLine('2026-12-18T20:00:00Z', '1', 100) + '\n');
      const shown = async () =>
        app.evaluate(({ BrowserWindow, screen }) => {
          const w = BrowserWindow.getAllWindows().find(x => !x.isDestroyed() && x.isVisible() && decodeURIComponent(x.webContents.getURL()).includes('overlay-card'));
          if (!w) return null;
          return { html: decodeURIComponent(w.webContents.getURL()), top: w.isAlwaysOnTop(), focusable: w.isFocusable(), bounds: w.getBounds(), area: screen.getPrimaryDisplay().bounds };
        });
      let o = null;
      for (let i = 0; i < 60 && !o; i++) {
        o = await shown();
        if (!o) await new Promise(r => setTimeout(r, 250));
      }
      assert.ok(o, 'o aviso apareceu');
      assert.equal(o.top, true);
      assert.equal(o.focusable, false, 'não rouba o foco do jogo');
      assert.match(o.html, /Conquista desbloqueada/);
      assert.match(o.html, /<svg/, 'com o ícone da conquista');
      assert.ok(o.bounds.x + o.bounds.width <= o.area.x + o.area.width && o.bounds.x > o.area.x + o.area.width / 2, 'à direita');
      assert.ok(o.bounds.y > o.area.y + o.area.height / 2, 'embaixo');
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });
});

describe('detecção em todos os ports (VODKA)', () => {
  test('pasta do VODKA: play.log.err e achievements.txt alternativo contam como o save', () => {
    const dir = tempDir('vodka-ach');
    const ud = tempDir('ud-vodka-ach');
    fs.writeFileSync(path.join(dir, 'vodka.exe'), 'x');
    fs.mkdirSync(path.join(dir, 'logs'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'data'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'logs', 'play.log.err'), logLine('2026-12-10T09:00:00.5Z', '112', 100));
    fs.writeFileSync(path.join(dir, 'data', 'achievements.txt'), '150\t100\n');
    const r = watch.scanPlayLog(dir, ud, new Date('2026-12-10T10:00:00Z'));
    assert.deepEqual(r.pendingAdded, ['112', '150']);
    const assigned = store.assignXboxId(ud, '112', 'baited-my-tackle');
    assert.deepEqual(assigned.newly, ['baited-my-tackle']);
    assert.equal(store.assignXboxId(ud, '150', 'trust').newly.length, 1);
  });
});

describe('histórico de conquistas (revista do que já foi feito)', () => {
  test('diário do VIceStation recupera conquista antiga mesmo com o log girado (ex.: fim do capítulo 1)', () => {
    const dir = tempDir('ach-historia');
    fs.mkdirSync(path.join(dir, 'logs'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'data', '7952987A'), { recursive: true });
    // Sessão antiga: terminou o capítulo 1 (id 112 a 100%) e andou no id 103 (40%).
    fs.writeFileSync(path.join(dir, 'logs', 'play.log'), `${logLine('2026-12-01T10:00:00Z', '112', 100)}\n${logLine('2026-12-01T10:05:00Z', '103', 40)}\n`);
    const ud1 = tempDir('ud-historia-1');
    const r1 = watch.scanPlayLog(dir, ud1, new Date('2026-12-10T00:00:00Z'));
    assert.deepEqual(r1.pendingAdded, ['112']);
    const journal = fs.readFileSync(watch.journalFile(dir), 'utf8');
    assert.match(journal, /^112\t100$/m);
    assert.match(journal, /^103\t40$/m);
    // E o achievements.txt em si é gravado pelo VIceStation ao lado do settings.ini (o LARP dele não existia aqui).
    const achFile = fs.readFileSync(watch.achievementsFile(dir), 'utf8');
    assert.match(achFile, /^# larp achievement progress:/);
    assert.match(achFile, /^112\t100$/m);
    assert.match(achFile, /^103\t40$/m);

    // O log gira (sessão nova) e aquela linha some do play.log atual.
    fs.writeFileSync(path.join(dir, 'logs', 'play.log'), 'sessão nova\n');
    // Um usuário novo (dados apagados) ainda recupera o histórico pelo diário do port.
    const ud2 = tempDir('ud-historia-2');
    const r2 = watch.scanPlayLog(dir, ud2, new Date('2026-12-10T01:00:00Z'));
    assert.deepEqual(r2.pendingAdded, ['112'], 'conquista do capítulo 1 revista só pelo diário');
    assert.deepEqual(store.assignXboxId(ud2, '112', 'baited-my-tackle').newly, ['baited-my-tackle']);

    // E o progresso parcial guardado vira desbloqueio quando o arquivo do save completar.
    fs.writeFileSync(path.join(dir, 'data', '7952987A', 'achievements.txt'), '103\t100\n');
    const r3 = watch.scanPlayLog(dir, ud2, new Date('2026-12-10T02:00:00Z'));
    assert.deepEqual(r3.pendingAdded, ['103']);
  });

  test('play.log rotacionado (play.log.prev) também é revisto', () => {
    const dir = tempDir('ach-rot');
    fs.mkdirSync(path.join(dir, 'logs'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'logs', 'play.log'), `${logLine('2026-12-01T10:00:00Z', '150', 100)}\n`);
    watch.rotatePlayLog(dir);
    assert.ok(!fs.existsSync(path.join(dir, 'logs', 'play.log')));
    assert.ok(fs.existsSync(path.join(dir, 'logs', 'play.log.prev')));
    const r = watch.scanPlayLog(dir, tempDir('ud-rot'), new Date('2026-12-10T00:00:00Z'));
    assert.ok(r.pendingAdded.includes('150'));
  });

  test('log arquivado antes de girar recupera a sessão jogada por fora (sem diário nem achievements.txt)', () => {
    const dir = tempDir('ach-archive');
    fs.mkdirSync(path.join(dir, 'logs'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'logs', 'play.log'), `${logLine('2026-12-01T10:00:00Z', '150', 100)}\n`);
    watch.archivePlayLog(dir, new Date('2026-12-10T00:00:00Z'));
    // Sessões seguintes giram o log várias vezes; o arquivo some e o diário é apagado junto.
    fs.writeFileSync(path.join(dir, 'logs', 'play.log'), 'sessão nova\n');
    try {
      fs.unlinkSync(watch.journalFile(dir));
    } catch {
      /* ainda não havia diário */
    }
    const r = watch.scanPlayLog(dir, tempDir('ud-archive'), new Date('2026-12-10T01:00:00Z'));
    assert.ok(r.pendingAdded.includes('150'), 'veio do log arquivado');
  });
});

/** LZ4 só com literais, para montar um save de teste no formato real (o VIceStation só lê). */
function lz4Literals(data) {
  const extra = data.length - 15;
  return Buffer.concat([Buffer.from([0xf0]), Buffer.alloc(Math.floor(extra / 255), 255), Buffer.from([extra % 255]), data]);
}
function storySave(numbers, { percent = 49.5, savedAt = '2026-12-10T10:00:00Z' } = {}) {
  const section = Buffer.from(JSON.stringify({ '$0x7a47cb05': { '$0x3000010d': { '$0x0d01aa6b': [
    { '$0xe3232852': { $data: '0x11111111' }, '$0x272d68ad': [] },
    { '$0xe3232852': { $data: '0x348d4be2' }, '$0x272d68ad': ids.ACHIEVEMENT_SAVE_HASHES.map((h, i) => ({ '$0xb96168ee': { $data: h }, '$0x5b6d61b8': numbers.includes(i + 1) })) },
  ] } } }));
  const head = Buffer.alloc(36);
  head.write('JSAV');
  [3, 1, 0, 0x3000010d, 0, 0, 36, section.length].forEach((v, i) => head.writeUInt32LE(v, 4 + i * 4));
  const jsav = Buffer.concat([head, section]);
  const packed = lz4Literals(jsav);
  const pad = 16 - (packed.length % 16);
  const cipher = crypto.createCipheriv('aes-256-ctr', Buffer.from('76a15074d1daeea87a1d19efac61e8bab3cce5a19658c5f5cb998d2261919eb2', 'hex'), Buffer.from('6370edc3c58aa56eaac4550b68556e06', 'hex'));
  const body = cipher.update(Buffer.concat([packed, Buffer.alloc(pad, pad)]));
  const h = Buffer.alloc(0x170);
  h.write('ASAV');
  for (const [o, v] of [[4, 2], [8, 1], [12, 3], [16, 0x180], [20, 0x170], [0x18, 0x170 + packed.length], [0x1c, 0x170 + jsav.length], [0x168, 0x170 + body.length + 32]]) h.writeUInt32LE(v, o);
  h.writeBigUInt64LE(BigInt(Date.parse(savedAt) / 1000), 0x20);
  h.writeFloatLE(percent, 0x158);
  h.writeUInt32LE(awards.headerChecksum(h), 0x160);
  return Buffer.concat([h, body, Buffer.alloc(32)]);
}
/** Grava o save num contêiner como os ports fazem: <slot>~<hash>\\v<n>\\manifest + blobs 0, 1... */
function putSave(dir, slot, version, data) {
  const v = path.join(dir, 'data', '7952987A', 'saves', '0009000000000001', 'cfg', `${slot}~0123456789abcdef`, `v${version}`);
  fs.mkdirSync(v, { recursive: true });
  const text = t => {
    const b = Buffer.from(t);
    const n = Buffer.alloc(4);
    n.writeUInt32LE(b.length);
    return Buffer.concat([n, b]);
  };
  fs.writeFileSync(path.join(v, 'manifest'), Buffer.concat([slot, slot, 'Save Game Header', 'Save Game Data'].map(text)));
  fs.writeFileSync(path.join(v, '0'), 'cabeçalho');
  fs.writeFileSync(path.join(v, '1'), data);
}

describe('conquistas lidas do save de história (todos os ports)', () => {
  test('números 1 a 54 na ordem da lista, marcas únicas, a Mítica sem número', () => {
    assert.equal(ids.ACHIEVEMENT_SAVE_HASHES.length, 54);
    assert.equal(new Set(ids.ACHIEVEMENT_SAVE_HASHES).size, 54);
    assert.equal(ids.achievementByNumber('1'), 'just-like-paradise');
    assert.equal(ids.achievementByNumber(52), 'treat-yo-self');
    for (const bad of ['0', '55', 'x', '']) assert.equal(ids.achievementByNumber(bad), null);
    assert.ok(!Array.from({ length: 54 }, (_, i) => ids.achievementByNumber(i + 1)).includes(MYTHIC.id));
  });

  test('save íntegro é lido; adulterado, cortado ou de outro tipo é recusado', () => {
    const good = storySave([1, 19, 52]);
    assert.deepEqual(awards.decodeStorySave(good), { percent: 49.5, savedAt: '2026-12-10T10:00:00.000Z', ids: [1, 19, 52] });
    assert.deepEqual(awards.decodeStorySave(storySave([1], { percent: 100 })).ids, [1, 13]);
    const flipped = Buffer.from(good);
    flipped[0x30] ^= 1;
    assert.throws(() => awards.decodeStorySave(flipped));
    assert.throws(() => awards.decodeStorySave(good.subarray(0, good.length - 40)));
    assert.throws(() => awards.decodeStorySave(Buffer.from('player chapter 3 tuned $150,000')));
    assert.throws(() => awards.lz4Block(Buffer.from([0x0f, 1, 0, 0]), 100));
  });

  for (const [port, exe] of [['LARP City', 'bin/larp.exe'], ['VODKA', 'vodka.exe'], ['Clancy', 'bin/clancy.exe'], ['VIctory Bogdy', 'victory-amd.exe']]) {
    test(`${port}: desbloqueia com a data do save mais antigo e grava o achievements.txt`, () => {
      const dir = tempDir('ach-save');
      fs.mkdirSync(path.dirname(path.join(dir, exe)), { recursive: true });
      fs.writeFileSync(path.join(dir, exe), 'x');
      putSave(dir, 'SARC0001', 1, storySave([1], { savedAt: '2026-12-01T10:00:00Z' }));
      putSave(dir, 'SARC0015', 8, storySave([1, 2], { savedAt: '2026-12-05T10:00:00Z' }));
      const ud = tempDir('ud-save');
      const r = watch.scanPlayLog(dir, ud);
      assert.deepEqual(r.newly, ['just-like-paradise', 'paradise-lost']);
      assert.deepEqual(r.state.unlocked['just-like-paradise'], { at: '2026-12-01T10:00:00.000Z', source: 'auto' });
      assert.deepEqual(r.pendingAdded, []);
      assert.match(fs.readFileSync(watch.achievementsFile(dir), 'utf8'), /^1\t100\n2\t100$/m);
      // O jogo salva de novo (versão nova do contêiner): só a conquista nova aparece.
      putSave(dir, 'SARC0015', 9, storySave([1, 2, 21], { savedAt: '2026-12-16T04:30:51Z' }));
      assert.deepEqual(watch.scanPlayLog(dir, ud).newly, ['road-to-rehabilitation']);
      assert.deepEqual(watch.scanPlayLog(dir, ud).newly, []);
      assert.match(fs.readFileSync(watch.achievementsFile(dir), 'utf8'), /^21\t100$/m);
      // Desmarcada à mão, não volta sozinha.
      store.lockAchievement(ud, 'paradise-lost');
      assert.deepEqual(watch.scanPlayLog(dir, ud).newly, []);
    });
  }

  test('palpites das versões antigas: o save confirma ou desfaz; pendentes conhecidos se resolvem', () => {
    const dir = tempDir('ach-old');
    putSave(dir, 'SARC0000', 1, storySave([52], { savedAt: '2026-12-13T10:00:00Z' }));
    const ud = tempDir('ud-old');
    const old = { at: '2026-12-14T00:00:00Z', source: 'inferred' };
    fs.writeFileSync(path.join(ud, 'achievements.json'), JSON.stringify({ unlocked: { 'treat-yo-self': old, trust: old, 'top-fun': { ...old, source: 'manual' } }, pending: { 19: { at: '2026-12-02T00:00:00Z' } }, xboxIds: { 52: 'trust' } }));
    const r = watch.scanPlayLog(dir, ud);
    assert.deepEqual(r.state.unlocked, {
      'treat-yo-self': { at: '2026-12-13T10:00:00.000Z', source: 'auto' },
      'top-fun': { ...old, source: 'manual' },
      'baited-my-tackle': { at: '2026-12-02T00:00:00Z', source: 'auto' },
    });
    assert.deepEqual(r.state.pending, []);
  });

  test('um save ilegível não atrapalha os outros', () => {
    const dir = tempDir('ach-bad');
    putSave(dir, 'SARC0000', 1, Buffer.from('lixo'));
    putSave(dir, 'SARC0001', 1, storySave([3]));
    assert.deepEqual(watch.scanPlayLog(dir, tempDir('ud-bad')).newly, ['t-s-ass-drug-money']);
  });
});
