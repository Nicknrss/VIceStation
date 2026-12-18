/**
 * Aviso de conquista sobre o jogo (overlay): payloads a partir do resultado da detecção,
 * HTML escapado, retângulo no canto inferior direito da tela; e o interruptor em Configurações › Jogar.
 * A janela em si só surge com jogo/minimizado — aqui ficam as regras puras e a preferência.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { ROOT, cleanup, launch, navigate, readSettings, safeClose, tempDir } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const overlay = require(path.join(ROOT, 'build/electron/overlay.js'));
const { setMainLocale } = require(path.join(ROOT, 'build/electron/i18n.js'));

after(cleanup);

describe('Overlay de conquistas: regras puras', () => {
  test('payloads resolvem nome (no idioma do app) e gamerscore das recém-desbloqueadas, ignoram ids desconhecidos', () => {
    setMainLocale('pt-BR');
    const items = overlay.overlayPayloads({ newly: ['just-like-paradise', 'a-long-road', 'id-que-nao-existe'] });
    assert.equal(items.length, 2);
    assert.equal(items[0].name, 'Igualzinho ao paraíso', 'no idioma do app, como na página');
    assert.equal(items[1].gamerscore, 100);
    assert.equal(items[0].subtitle, 'Conquista desbloqueada');
    assert.deepEqual(overlay.overlayPayloads({ newly: [] }), []);
  });

  test('HTML escapa nome e não traz script', () => {
    const html = overlay.toastHtml({ name: '<script>alert(1)</script>', subtitle: 'Conquista desbloqueada', gamerscore: 20 });
    assert.ok(!html.includes('<script>alert'));
    assert.ok(html.includes('&lt;script&gt;'));
    assert.ok(html.includes('20G'));
    assert.ok(!overlay.toastHtml({ name: 'X', subtitle: 'Y', gamerscore: 0 }).includes('0G'), 'platinum 0G sem selo');
  });

  test('retângulo fica no canto inferior direito com margem (como a Steam), cabendo em telas pequenas', () => {
    assert.deepEqual(overlay.overlayRect({ x: 0, y: 0, width: 1920, height: 1080 }), { x: 1920 - 360 - 24, y: 1080 - 96 - 24, width: 360, height: 96 });
    const small = overlay.overlayRect({ x: 100, y: 50, width: 320, height: 600 });
    assert.equal(small.x, 100 + 320 - small.width - 24);
    assert.equal(small.y, 50 + 600 - 96 - 24);
    assert.ok(small.width >= 240 && small.width <= 320 - 24);
  });

  test('aviso no idioma do app, com descrição, ícone na cor do nível e a Mítica com título próprio', () => {
    setMainLocale('en');
    const [a, m] = overlay.overlayPayloads({ newly: ['just-like-paradise', 'vice-got-a-price'] });
    assert.deepEqual([a.name, a.subtitle, a.mythic], ['Just Like Paradise', 'Achievement unlocked', false]);
    assert.equal(a.description, 'Complete Gone Fishing.');
    assert.deepEqual([m.subtitle, m.mythic], ['Mythic achievement unlocked', true]);
    const html = overlay.toastHtml(a);
    assert.match(html, /<svg[^>]*>.*<path d="M/s);
    assert.match(html, /#c98a55/, 'bronze');
    assert.match(html, /Complete Gone Fishing\./);
    setMainLocale('pt-BR');
  });
});

function seed() {
  const userData = tempDir('ud-overlay');
  fs.writeFileSync(
    path.join(userData, 'settings.json'),
    JSON.stringify({
      schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true,
      onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '1.0.0' },
    }),
  );
  return userData;
}

describe('Overlay de conquistas: preferência', () => {
  test('Configurações › Jogar liga/desliga e grava a escolha', { timeout: 120000 }, async () => {
    const userData = seed();
    const { app, page, errors } = await launch(userData, { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
    try {
      await navigate(page, 'settings', 'Configurações');
      await page.click('[data-testid="settings-tab-play"]');
      await page.waitForSelector('[data-testid="achievement-overlay"]');
      assert.equal(await page.locator('[data-testid="achievement-overlay"]').isChecked(), true);
      // Clique + espera (não uncheck/check): a caixa é controlada pelo settings do processo
      // principal, e a ida-e-volta do IPC pode passar da janela de verificação do Playwright na CI.
      await page.click('[data-testid="achievement-overlay"]');
      await page.waitForFunction(() => document.querySelector('[data-testid="achievement-overlay"]') && !document.querySelector('[data-testid="achievement-overlay"]').checked);
      assert.equal(readSettings(userData).achievementOverlay, false);
      await page.click('[data-testid="achievement-overlay"]');
      await page.waitForFunction(() => document.querySelector('[data-testid="achievement-overlay"]')?.checked);
      assert.equal(readSettings(userData).achievementOverlay, true);
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });
});
