// Menu em cima ou na lateral e páginas que usam a largura da janela.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, test } from 'node:test';
import { cleanup, launch, makeFakeLarp, navigate, readSettings, safeClose, tempDir } from './_helpers.mjs';

after(cleanup);

test('menu na lateral: troca na hora, fica gravado e navega; nenhuma página passa da largura', { timeout: 90000 }, async () => {
  const dir = tempDir('layout');
  fs.writeFileSync(
    path.join(dir, 'settings.json'),
    JSON.stringify({
      schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true, navPlace: 'qualquer',
      larpDir: makeFakeLarp(tempDir('layout-larp')), profile: 'series-x',
      onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '1.0.0' },
    }),
  );
  const { app, page, errors } = await launch(dir, { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
  const place = () => page.getAttribute('[data-testid="dashboard"]', 'data-nav');
  const box = sel => page.locator(sel).evaluate(e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  try {
    assert.equal(await place(), 'top', 'valor desconhecido vira o padrão');
    await navigate(page, 'settings', 'Configurações');
    await page.click('[data-testid="nav-place-side"]');
    await page.waitForSelector('[data-testid="dashboard"][data-nav="side"]');
    const bar = await box('.topbar');
    const content = await box('.content');
    assert.ok(bar.h > bar.w && content.x >= bar.w - 1, `o conteúdo fica ao lado do menu: ${JSON.stringify({ bar, content })}`);
    assert.equal(readSettings(dir).navPlace, 'side');
    for (const [id, title] of [['game', 'Meu jogo'], ['gameSettings', 'Ajustes do jogo'], ['controls', 'Controles'], ['modmenu', 'VIceMenu'], ['codex', 'VIce Codex'], ['saves', 'Saves'], ['backups', 'Backups'], ['updates', 'Atualizações'], ['news', 'Novidades'], ['settings', 'Configurações']]) {
      await navigate(page, id, title);
      assert.equal(await page.evaluate(() => document.scrollingElement.scrollWidth - document.scrollingElement.clientWidth), 0, `${title} passa da largura`);
    }
    await page.click('[data-testid="nav-place-top"]');
    await page.waitForSelector('[data-testid="dashboard"][data-nav="top"]');
    const top = await box('.topbar');
    assert.ok(top.w > top.h);
    assert.deepEqual(errors, []);
  } finally {
    await safeClose(app);
  }
});
