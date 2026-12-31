/** 4.0.0: relatar um problema pelo GitHub, com o formulário preenchido e sem dados pessoais. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { createRequire } from 'node:module';
import { ROOT, cleanup, launch, makeFakeLarp, navigate, safeClose, tempDir } from './_helpers.mjs';

const { reportUrl, scrub, REPORT_URL_MAX } = createRequire(import.meta.url)(path.join(ROOT, 'build/shared/report.js'));
after(cleanup);

test('scrub tira conta, e-mail, IP e chaves, e deixa versões e caminhos', () => {
  const s = scrub('C:\\Users\\Maria Silva\\AppData x "C:\\\\Users\\\\maria\\\\y" maria@a.com 192.168.0.7 8.8.8.8:80 127.0.0.1:7788 build 1.0.2.1 Windows 10.0.26300 N:\\Jogo ghp_abc123 password=segredo PC-DA-MARIA', ['maria', 'PC-DA-MARIA']);
  assert.doesNotMatch(s, /maria|silva|192\.168|8\.8\.8|ghp_|segredo/i);
  for (const keep of ['AppData', '127.0.0.1:7788', '1.0.2.1', '10.0.26300', 'N:\\Jogo']) assert.ok(s.includes(keep), `${keep}: ${s}`);
});

test('o endereço nunca passa do limite: sai o começo do log, depois o fim do texto', () => {
  const info = { version: '4.0.0', larp: 'x', system: 'y', log: Array.from({ length: 200 }, (_, i) => `linha ${i} ção`).join('\n') };
  const u = new URL(reportUrl(info, 't', 'o que houve'));
  assert.ok(u.href.length <= REPORT_URL_MAX);
  assert.match(u.searchParams.get('log'), /linha 199/);
  assert.equal(u.searchParams.get('what'), 'o que houve');
  assert.ok(reportUrl(info, 't', '😀ção'.repeat(900)).length <= REPORT_URL_MAX);
  const form = fs.readFileSync(path.join(ROOT, '.github/ISSUE_TEMPLATE/bug.yml'), 'utf8');
  for (const id of ['version', 'larp', 'system', 'what', 'log']) assert.match(form, new RegExp(`id: ${id}\\b`));
});

test('de qualquer página: mostra o que vai junto e abre o GitHub preenchido', { timeout: 60000 }, async () => {
  const larp = makeFakeLarp(path.join(tempDir('rep'), 'Larp AMD'));
  const user = tempDir('repu');
  const seen = Object.fromEntries(['port', 'vodkaRdna', 'clancy', 'bogdy', 'lmb', 'suspect', 'tequila', 'mandy', 'darner'].map(p => [`${p}PromptSeen`, true]));
  fs.writeFileSync(path.join(user, 'settings.json'), JSON.stringify({ schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true, larpDir: larp, larpPort: 'larpcity', profile: 'series-x', ...seen, onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '1.0.0' }, systemInfo: null }));
  const { app, page, errors } = await launch(user);
  try {
    await app.evaluate(({ shell }) => {
      shell.openExternal = async url => void (globalThis.aberto = url);
    });
    for (const [id, title] of [['saves', 'Saves e backups'], ['mods', 'Mods']]) {
      await navigate(page, id, title);
      await page.waitForSelector('[data-testid="report-button"]:has-text("Relatar um problema")');
    }
    await page.click('[data-testid="report-button"]');
    assert.ok(await page.locator('[data-testid="report-open"]').isDisabled());
    await page.fill('[data-testid="report-what"]', 'O jogo fecha ao abrir. Esperava jogar.');
    await page.click('[data-testid="report-preview"] summary');
    const shown = await page.textContent('[data-testid="report-preview"] pre');
    assert.ok(!shown.toLowerCase().includes(`users\\${os.userInfo().username.toLowerCase()}`));
    await page.click('[data-testid="report-open"]');
    await page.waitForSelector('[data-testid="report-dialog"]', { state: 'detached' });
    await page.waitForTimeout(800);
    const u = new URL(await app.evaluate(() => globalThis.aberto));
    assert.equal(u.origin + u.pathname, 'https://github.com/Nicknrss/VIceStation/issues/new');
    assert.equal(u.searchParams.get('title'), 'O jogo fecha ao abrir.');
    assert.match(u.searchParams.get('version'), /^\d+\.\d+\.\d+$/);
    assert.ok(u.searchParams.get('log'));
    assert.deepEqual(errors, []);
  } finally {
    await safeClose(app);
  }
});
