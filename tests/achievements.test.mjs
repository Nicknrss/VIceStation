// Conquistas locais: base de dados, armazenamento (achievements.json) e a página com a notificação.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { cleanup, launch, makeFakeLarp, navigate, safeClose, tempDir, autoConfirm } from './_helpers.mjs';
import { ROOT } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const store = require(path.join(ROOT, 'build/electron/achievements.js'));
const watch = require(path.join(ROOT, 'build/electron/achievement-watch.js'));
const infer = require(path.join(ROOT, 'build/electron/achievement-infer.js'));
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
    let r = store.applyDetected(dir, [ev('2026-12-09T10:00:00.000Z', '12'), ev('2026-12-09T10:01:00.000Z', '3', 40)]);
    assert.deepEqual(r.newly, []);
    assert.deepEqual(r.pendingAdded, ['12']); // 40% não conta
    assert.deepEqual(r.state.pending, [{ xboxId: '12', at: '2026-12-09T10:00:00.000Z' }]);

    r = store.assignXboxId(dir, '12', 'baited-my-tackle');
    assert.deepEqual(r.newly, ['baited-my-tackle']);
    assert.deepEqual(r.state.unlocked['baited-my-tackle'], { at: '2026-12-09T10:00:00.000Z', source: 'auto' });
    assert.deepEqual(r.state.xboxIds, { 12: 'baited-my-tackle' });
    assert.deepEqual(r.state.pending, []);
    assert.throws(() => store.assignXboxId(dir, '12', 'trust'), /pendente/);

    // Desmarcar e reler o mesmo log não desbloqueia de novo; um evento novo do mesmo nº, sim.
    store.lockAchievement(dir, 'baited-my-tackle');
    assert.deepEqual(store.applyDetected(dir, [ev('2026-12-09T10:00:00.000Z', '12')]).newly, []);
    r = store.applyDetected(dir, [ev('2026-12-10T09:00:00.000Z', '12')]);
    assert.deepEqual(r.newly, ['baited-my-tackle']);
    assert.equal(r.state.unlocked['baited-my-tackle'].source, 'auto');

    // Uma conquista não recebe dois números; descartar remove o pendente.
    store.applyDetected(dir, [ev('2026-12-10T09:05:00.000Z', '99')]);
    assert.throws(() => store.assignXboxId(dir, '99', 'baited-my-tackle'), /nº 12/);
    assert.throws(() => store.assignXboxId(dir, '99', MYTHIC.id), /Mítica/);
    assert.deepEqual(store.dismissPending(dir, '99').pending, []);
  });

  test('formato da proposta larpcity/larp#3313: achievements.txt e "achievement unlocked" no play.log', () => {
    assert.deepEqual(watch.parseAchievementsFile('# larp achievement progress: <id>\\t<percent>, the highest the title reported\r\n12\t100\n3\t40\nlixo\n 50 100 \n'), ['12', '50']);
    const larp = tempDir('larp-3313');
    const ud = tempDir('ud-3313');
    fs.mkdirSync(path.join(larp, 'data', '7952987A'), { recursive: true });
    fs.mkdirSync(path.join(larp, 'logs'), { recursive: true });
    fs.writeFileSync(path.join(larp, 'data', '7952987A', 'achievements.txt'), '# x\n12\t100\n3\t40\n');
    const now = new Date('2026-12-10T08:00:00Z');
    let r = watch.scanPlayLog(larp, ud, now);
    assert.deepEqual(r.pendingAdded, ['12']);
    store.assignXboxId(ud, '12', 'baited-my-tackle');
    assert.equal(store.readAchievements(ud).unlocked['baited-my-tackle'].at, '2026-12-10T08:00:00.000Z');
    // Desmarcada, reler o mesmo arquivo não a desbloqueia de novo.
    store.lockAchievement(ud, 'baited-my-tackle');
    assert.deepEqual(watch.scanPlayLog(larp, ud).newly, []);
    // Uma conquista nova chega pelo log (com data) e pelo arquivo: conta uma vez só.
    fs.writeFileSync(path.join(larp, 'logs', 'play.log'), `${E}[2m2026-12-10T09:00:00.5Z${E}[0m ${E}[32m INFO${E}[0m ${E}[2mlarp_hle::achievements${E}[0m${E}[2m:${E}[0m achievement unlocked ${E}[3mid${E}[0m${E}[2m=${E}[0m3`);
    fs.writeFileSync(path.join(larp, 'data', '7952987A', 'achievements.txt'), '# x\n12\t100\n3\t100\n');
    r = watch.scanPlayLog(larp, ud);
    assert.deepEqual(r.pendingAdded, ['3']);
    assert.deepEqual(r.state.pending, [{ xboxId: '3', at: '2026-12-10T09:00:00.500Z' }]);
    store.dismissPending(ud, '3');
    assert.deepEqual(watch.scanPlayLog(larp, ud).pendingAdded, []);
  });

  test('a última conquista detectada desbloqueia também a Mítica, com origem automática', () => {
    const dir = tempDir('ach-auto-m');
    const last = others.at(-1);
    fs.writeFileSync(
      path.join(dir, 'achievements.json'),
      JSON.stringify({ unlocked: Object.fromEntries(others.slice(0, -1).map(a => [a.id, { at: '2026-12-01T00:00:00Z', source: 'manual' }])), xboxIds: { 7: last.id } }),
    );
    const r = store.applyDetected(dir, [{ xboxId: '7', percent: 100, at: '2026-12-09T10:00:00.000Z' }]);
    assert.deepEqual(r.newly, [last.id, MYTHIC.id]);
    assert.equal(r.state.unlocked[MYTHIC.id].source, 'auto');
  });

  test('na tela: o nº detectado aparece para identificar, depois o próximo evento desbloqueia sozinho', { timeout: 120000 }, async () => {
    const userData = seed();
    const larpDir = JSON.parse(fs.readFileSync(path.join(userData, 'settings.json'), 'utf8')).larpDir;
    const playLog = path.join(larpDir, 'logs', 'play.log');
    fs.mkdirSync(path.dirname(playLog), { recursive: true });
    fs.writeFileSync(playLog, ['larp 1.3.0', logLine('2026-12-09T18:10:56.784596Z', '12', 100)].join('\n'));
    const { app, page, errors } = await launch(userData, { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
    try {
      await page.waitForSelector('[data-testid="nav-dot-achievements"]', { timeout: 15000 });
      await navigate(page, 'achievements', 'Conquistas');
      await page.click('[data-testid="ach-sound"]');
      await page.waitForSelector('[data-testid="ach-pending-12"]:has-text("Conquista nº 12 do jogo")');
      await page.selectOption('[data-testid="ach-pending-select-12"]', 'baited-my-tackle');
      await page.click('[data-testid="ach-pending-assign-12"]');
      await page.waitForSelector('[data-testid="ach-toast"]:has-text("10 G – Isca no anzol")');
      await page.waitForSelector('[data-testid="ach-auto-baited-my-tackle"]:has-text("Automática")');
      await page.waitForSelector('[data-testid="ach-pending"]', { state: 'detached' });
      await page.waitForSelector('[data-testid="ach-auto-status"]:has-text("1 conquista")');
      await page.waitForSelector('[data-testid="ach-toast"]', { state: 'detached', timeout: 10000 });

      // Desmarca; o jogo reporta de novo numa sessão nova: volta sozinho, sem perguntar.
      await autoConfirm(page);
      await page.click('[data-testid="ach-relock-baited-my-tackle"]');
      await page.waitForSelector('[data-testid="ach-score"]:has-text("0 / 1000 G")');
      fs.appendFileSync(playLog, '\n' + logLine('2026-12-09T19:00:00Z', '12', 100));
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

describe('detecção em todos os ports (VODKA)', () => {
  test('pasta do VODKA: play.log.err e achievements.txt alternativo contam como o save', () => {
    const dir = tempDir('vodka-ach');
    const ud = tempDir('ud-vodka-ach');
    fs.writeFileSync(path.join(dir, 'vodka.exe'), 'x');
    fs.mkdirSync(path.join(dir, 'logs'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'data'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'logs', 'play.log.err'), logLine('2026-12-10T09:00:00.5Z', '12', 100));
    fs.writeFileSync(path.join(dir, 'data', 'achievements.txt'), '50\t100\n');
    const r = watch.scanPlayLog(dir, ud, new Date('2026-12-10T10:00:00Z'));
    assert.deepEqual(r.pendingAdded, ['12', '50']);
    const assigned = store.assignXboxId(ud, '12', 'baited-my-tackle');
    assert.deepEqual(assigned.newly, ['baited-my-tackle']);
    assert.equal(store.assignXboxId(ud, '50', 'trust').newly.length, 1);
  });
});

describe('histórico de conquistas (revista do que já foi feito)', () => {
  test('diário do VIceStation recupera conquista antiga mesmo com o log girado (ex.: fim do capítulo 1)', () => {
    const dir = tempDir('ach-historia');
    fs.mkdirSync(path.join(dir, 'logs'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'data', '7952987A'), { recursive: true });
    // Sessão antiga: terminou o capítulo 1 (id 12 a 100%) e andou no id 3 (40%).
    fs.writeFileSync(path.join(dir, 'logs', 'play.log'), `${logLine('2026-12-01T10:00:00Z', '12', 100)}\n${logLine('2026-12-01T10:05:00Z', '3', 40)}\n`);
    const ud1 = tempDir('ud-historia-1');
    const r1 = watch.scanPlayLog(dir, ud1, new Date('2026-12-10T00:00:00Z'));
    assert.deepEqual(r1.pendingAdded, ['12']);
    const journal = fs.readFileSync(watch.journalFile(dir), 'utf8');
    assert.match(journal, /^12\t100$/m);
    assert.match(journal, /^3\t40$/m);
    // E o achievements.txt em si é gravado pelo VIceStation ao lado do settings.ini (o LARP dele não existia aqui).
    const achFile = fs.readFileSync(watch.achievementsFile(dir), 'utf8');
    assert.match(achFile, /^# larp achievement progress:/);
    assert.match(achFile, /^12\t100$/m);
    assert.match(achFile, /^3\t40$/m);

    // O log gira (sessão nova) e aquela linha some do play.log atual.
    fs.writeFileSync(path.join(dir, 'logs', 'play.log'), 'sessão nova\n');
    // Um usuário novo (dados apagados) ainda recupera o histórico pelo diário do port.
    const ud2 = tempDir('ud-historia-2');
    const r2 = watch.scanPlayLog(dir, ud2, new Date('2026-12-10T01:00:00Z'));
    assert.deepEqual(r2.pendingAdded, ['12'], 'conquista do capítulo 1 revista só pelo diário');
    assert.deepEqual(store.assignXboxId(ud2, '12', 'baited-my-tackle').newly, ['baited-my-tackle']);

    // E o progresso parcial guardado vira desbloqueio quando o arquivo do save completar.
    fs.writeFileSync(path.join(dir, 'data', '7952987A', 'achievements.txt'), '3\t100\n');
    const r3 = watch.scanPlayLog(dir, ud2, new Date('2026-12-10T02:00:00Z'));
    assert.deepEqual(r3.pendingAdded, ['3']);
  });

  test('play.log rotacionado (play.log.prev) também é revisto', () => {
    const dir = tempDir('ach-rot');
    fs.mkdirSync(path.join(dir, 'logs'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'logs', 'play.log'), `${logLine('2026-12-01T10:00:00Z', '50', 100)}\n`);
    watch.rotatePlayLog(dir);
    assert.ok(!fs.existsSync(path.join(dir, 'logs', 'play.log')));
    assert.ok(fs.existsSync(path.join(dir, 'logs', 'play.log.prev')));
    const r = watch.scanPlayLog(dir, tempDir('ud-rot'), new Date('2026-12-10T00:00:00Z'));
    assert.ok(r.pendingAdded.includes('50'));
  });

  test('log arquivado antes de girar recupera a sessão jogada por fora (sem diário nem achievements.txt)', () => {
    const dir = tempDir('ach-archive');
    fs.mkdirSync(path.join(dir, 'logs'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'logs', 'play.log'), `${logLine('2026-12-01T10:00:00Z', '50', 100)}\n`);
    watch.archivePlayLog(dir, new Date('2026-12-10T00:00:00Z'));
    // Sessões seguintes giram o log várias vezes; o arquivo some e o diário é apagado junto.
    fs.writeFileSync(path.join(dir, 'logs', 'play.log'), 'sessão nova\n');
    try {
      fs.unlinkSync(watch.journalFile(dir));
    } catch {
      /* ainda não havia diário */
    }
    const r = watch.scanPlayLog(dir, tempDir('ud-archive'), new Date('2026-12-10T01:00:00Z'));
    assert.ok(r.pendingAdded.includes('50'), 'veio do log arquivado');
  });
});

describe('inferência pelo save (quem está no capítulo 3, carro tunado...)', () => {
  const none = new Set();
  test('capítulo referenciado implica os anteriores; concluído explícito inclui o atual', () => {
    assert.deepEqual(infer.inferAchievements('progress: current chapter 3, mercury rising', none), ['paradise-lost', 't-s-ass-drug-money']);
    assert.deepEqual(infer.inferAchievements('chapter 3 complete\nchapter 4 current', none), ['paradise-lost', 't-s-ass-drug-money', 'vice-city-baby']);
    assert.deepEqual(infer.inferAchievements('capitulo 2 liberado', none), ['paradise-lost']);
    assert.deepEqual(infer.inferAchievements('sem nada aqui', none), []);
  });

  test('missão nomeada e gasto/tuning viram as conquistas delas', () => {
    const ids = infer.inferAchievements('Gone Fishing reward claimed; rideout customs tuned engine $120,000 spent', none);
    assert.ok(ids.includes('just-like-paradise'), ids.join(','));
    assert.ok(ids.includes('treat-yo-self'), ids.join(','));
    assert.ok(!infer.inferAchievements('bought a cheap car for $500', none).includes('treat-yo-self'));
  });

  test('scanPlayLog desbloqueia as inferidas do save com origem inferred', () => {
    const dir = tempDir('ach-infer');
    const blobDir = path.join(dir, 'data', '7952987A', 'saves', 'slot1');
    fs.mkdirSync(blobDir, { recursive: true });
    fs.writeFileSync(path.join(blobDir, '0'), 'player progress current chapter 3 rideout customs tuned $150,000 spent_total');
    const ud = tempDir('ud-infer');
    const r = watch.scanPlayLog(dir, ud, new Date('2026-12-10T00:00:00Z'));
    assert.ok(r.newly.includes('paradise-lost'), r.newly.join(','));
    assert.ok(r.newly.includes('treat-yo-self'), r.newly.join(','));
    assert.equal(r.state.unlocked['paradise-lost'].source, 'inferred');
    // Segunda leitura não repete nem desfaz.
    const again = watch.scanPlayLog(dir, ud, new Date('2026-12-10T01:00:00Z'));
    assert.equal(again, null);
  });
});
