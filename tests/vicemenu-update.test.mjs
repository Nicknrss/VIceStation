/** Atualização do VIceMenu pelo GitHub dele (4.0.0). O GitHub é um servidor de mentira neste PC. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, test } from 'node:test';
import { createRequire } from 'node:module';
import { ROOT, cleanup, launch, makeFakeVodka, navigate, safeClose, sha256, tempDir } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const { atomVersions } = require(path.join(ROOT, 'build/electron/vicemenu-update.js'));
after(cleanup);

test('lista do GitHub: a mais nova primeiro, com pré-lançamentos e sem outras tags', () => {
  const link = t => `<link rel="alternate" type="text/html" href="https://github.com/Nicknrss/VIceMenu/releases/tag/${t}"/>`;
  assert.deepEqual(atomVersions(['v0.1.0', 'v0.10.0', 'teste', 'v0.2.0', 'v0.2.0'].map(link).join('')), ['v0.10.0', 'v0.2.0', 'v0.1.0']);
  assert.deepEqual(atomVersions(''), []);
});

test('acha, avisa, confere, instala no port e continua valendo ao reabrir', { timeout: 120000 }, async () => {
  const work = tempDir('menu-zip');
  fs.mkdirSync(path.join(work, 'VIceMenu', 'lang'), { recursive: true });
  for (const [f, v] of [['VIceMenu.asi', 'menu novo'], ['ViceHook.dll', 'hook novo'], ['VIceMenu/lang/pt-BR.ini', 'a=b']]) fs.writeFileSync(path.join(work, f), v);
  const zip = path.join(tempDir('menu-pacote'), 'p.zip');
  execFileSync(path.join(process.env.SystemRoot, 'System32', 'tar.exe'), ['-a', '-cf', zip, '-C', work, 'VIceMenu.asi', 'ViceHook.dll', 'VIceMenu']);
  const body = fs.readFileSync(zip);
  let sum = 'a'.repeat(64);
  const server = http.createServer((req, res) => {
    if (req.url.endsWith('/releases.atom')) return res.end(['v0.1.0', 'v0.9.1', 'v0.9.0'].map(t => `<link href="x/releases/tag/${t}"/>`).join(''));
    // A 0.9.1 já tem tag, mas ainda não tem pacote.
    if (req.url.endsWith('/expanded_assets/v0.9.1')) return res.end('<li><a href="/Nicknrss/VIceMenu/archive/v0.9.1.zip">x</a></li>');
    if (req.url.endsWith('/expanded_assets/v0.9.0')) return res.end(`<li><a href="/Nicknrss/VIceMenu/releases/download/v0.9.0/VIceMenu-0.9.0-mods.zip">x</a> <span>sha256:${sum}</span> <span>2 KB</span></li>`);
    if (req.url.endsWith('-mods.zip')) return res.end(body);
    res.statusCode = 404;
    res.end();
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const dir = makeFakeVodka(path.join(tempDir('menu'), 'Vodka Continued AMD'), { version: '1.1.5' });
  const ud = tempDir('menu-ud');
  const seen = Object.fromEntries(['port', 'vodkaRdna', 'clancy', 'bogdy', 'lmb', 'suspect', 'tequila', 'mandy', 'darner'].map(p => [`${p}PromptSeen`, true]));
  fs.writeFileSync(path.join(ud, 'settings.json'), JSON.stringify({ schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: process.env.VS_THEME ?? 'dark', palette: 'vice-city', legacyImported: true, larpDir: dir, larpPort: 'vodka-rdna', ...seen, guideSeen: true, starPrompt: 'done', editionsAsked: true, onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '1.0.0' } }));
  const env = { VICE_STATION_MODS_GITHUB: `http://127.0.0.1:${server.address().port}`, VICE_STATION_LARP_API: 'http://127.0.0.1:9', VICE_STATION_TEST_GAME_PROCESSES: 'vs-menu-teste.exe' };
  const asi = path.join(dir, 'mods', 'VIceMenu.asi');
  let s = await launch(ud, env);
  try {
    // Sozinho, alguns segundos depois de abrir.
    await s.page.waitForFunction(() => document.querySelector('.nav-item[data-page="modmenu"]')?.innerHTML.includes('dot'), null, { timeout: 20000 });
    await s.page.click('.nav-item[data-page="modmenu"]');
    await s.page.waitForSelector('[data-testid="vicemenu-updates"][data-update="0.9.0"]');
    if (process.env.VS_CAP) await s.page.screenshot({ path: path.join(process.env.VS_CAP, `menu-${process.env.VS_THEME ?? 'dark'}.png`) });
    await s.page.click('[data-testid="vicemenu-update"]');
    await s.page.waitForSelector('[data-testid="vicemenu-update-result"].error:has-text("SHA-256")', { timeout: 20000 });
    assert.ok(!fs.existsSync(asi) || fs.readFileSync(asi, 'utf8') !== 'menu novo', 'pacote alterado: nada entrou');
    sum = sha256(body);
    await s.page.click('[data-testid="vicemenu-update"]');
    await s.page.waitForSelector('[data-testid="vicemenu-update-result"].ok:has-text("0.9.0")', { timeout: 20000 });
    assert.equal(fs.readFileSync(asi, 'utf8'), 'menu novo');
    assert.equal(fs.readFileSync(path.join(dir, 'mods', 'ViceHook.dll'), 'utf8'), 'hook novo');
    await s.page.waitForSelector('[data-testid="vicemenu"]:has-text("Versão 0.9.0")');
    await s.page.click('[data-testid="vicemenu-check"]');
    await s.page.waitForSelector('[data-testid="vicemenu-update-result"]:has-text("mais nova")');
    await navigate(s.page, 'updates', '');
    assert.equal(await s.page.locator('[data-testid="update-menu"]').count(), 0);
    assert.deepEqual(s.errors, []);
    await safeClose(s.app);
    // Reaberto: continua na baixada. Com o arquivo estragado, volta à que vem com o VIceStation.
    s = await launch(ud, env);
    await s.page.click('.nav-item[data-page="modmenu"]');
    await s.page.waitForSelector('[data-testid="vicemenu"]:has-text("Versão 0.9.0")');
    fs.writeFileSync(path.join(ud, 'vicemenu', '0.9.0', 'VIceMenu.asi'), 'estragado');
    await s.page.waitForSelector('[data-testid="vicemenu"]:has-text("Versão 0.5.1")', { timeout: 10000 });
  } finally {
    await safeClose(s.app);
    server.close();
  }
});
