/** 4.0.0: a aba Mods acha a versão nova, atualiza um ou todos e troca um mod importado por outro arquivo. */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { autoConfirm, cleanup, launch, makeFakeLarp, navigate, safeClose, tempDir } from './_helpers.mjs';

after(cleanup);
const write = (f, data = 'x') => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, data);
};
const sha = data => crypto.createHash('sha256').update(data).digest('hex');
const zipOf = files => {
  const src = tempDir('zsrc');
  for (const [f, data] of Object.entries(files)) write(path.join(src, f), data);
  const zip = path.join(tempDir('zout'), 'pacote.zip');
  execFileSync(path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe'), ['-a', '-cf', zip, '-C', src, '.']);
  return zip;
};

test('modNewer: só versão mais nova conta', () => {
  const { modNewer } = createRequire(import.meta.url)('../build/shared/mods.js');
  for (const [a, b] of [['v1.2', 'v1.1'], ['mod-v1.0.2', 'mod-v1.0.1'], ['v27', 'v26'], ['v1.0.0', 'v1.0.0-rc20'], ['v0.10.2', 'v0.9.0'], ['1.2.3.5', '1.2.3.4'], ['nightly', 'v1.0']]) assert.ok(modNewer(a, b), `${a} > ${b}`);
  for (const [a, b] of [['v1.1', 'v1.2'], ['v1.0', 'v1.0'], ['1.0.0', 'v1.0'], ['v1.0.0-rc.1', 'v1.0.0'], ['v0.9.0', 'v0.10.0']]) assert.ok(!modNewer(a, b), `${a} não é mais nova que ${b}`);
});

describe('Atualizar mods', { timeout: 240000 }, () => {
  let server;
  let base;
  const pages = {};
  const packs = {
    'a/um/v1.1': zipOf({ 'novo.asi': 'um 1.1', 'um.ini': 'padrão 1.1' }),
    'a/dois/v2.0': zipOf({ 'dois.asi': 'dois 2.0' }),
    'a/tres/v3.0': null,
  };
  before(async () => {
    const entry = (id, tag) => ({ id, name: `Mod ${id}`, repo: `a/${id}`, category: 'fun', gh: { release: { tag } } });
    server = http.createServer((req, res) => {
      // O catálogo está atrasado: só conhece as versões antigas.
      if (req.url === '/mods.json') return res.end(JSON.stringify({ updated: '2026-12-30', mods: [entry('um', 'v1.0'), entry('dois', 'v1.0'), entry('tres', 'v1.0'), entry('outro', 'v9.0')] }));
      const m = /^\/(a\/\w+)\/releases\/(latest|expanded_assets\/(.+)|download\/(.+)\/pacote\.zip)$/.exec(req.url);
      if (!m) return res.writeHead(404).end();
      if (m[2] === 'latest') return pages[m[1]] ? res.writeHead(302, { Location: `${base}/${m[1]}/releases/tag/${pages[m[1]]}` }).end() : res.writeHead(404).end();
      const key = `${m[1]}/${m[3] ?? m[4]}`;
      if (!packs[key]) return res.writeHead(500).end();
      if (m[3]) return res.end(`<li><a href="/${m[1]}/releases/download/${m[3]}/pacote.zip">x</a><span>sha256:${sha(fs.readFileSync(packs[key]))}</span></li>`);
      res.end(fs.readFileSync(packs[key]));
    });
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${server.address().port}`;
  });
  after(() => server?.close());

  test('procura, avisa, atualiza todos e mantém os ajustes; o importado troca de arquivo', { timeout: 120000 }, async () => {
    const larp = makeFakeLarp(path.join(tempDir('upd'), 'Larp AMD'));
    const mods = path.join(larp, 'bin', 'mods');
    const own = `own:${sha('meu mod').slice(0, 12)}`;
    const files = { um: { 'velho.asi': 'um 1.0', 'um.ini': 'padrão 1.0' }, dois: { 'dois.asi': 'dois 1.0' }, tres: { 'tres.asi': 'tres 1.0' }, [own]: { 'meu-1.asi': 'a', 'meu.ini': 'meu' } };
    for (const list of Object.values(files)) for (const [f, d] of Object.entries(list)) write(path.join(mods, f), d);
    write(path.join(mods, '.vicestation-mods.json'), JSON.stringify(Object.entries(files).map(([id, list]) => ({ id, name: id === own ? 'Meu Mod' : `Mod ${id}`, tag: id === own ? '' : 'v1.0', at: '2026-12-01T00:00:00Z', files: Object.entries(list).map(([rel, d]) => ({ rel, sha256: sha(d) })) }))));
    write(path.join(mods, 'um.ini'), 'ajuste do jogador');
    const novo = path.join(tempDir('novo'), 'meu-2.asi');
    write(novo, 'b');

    const user = tempDir('updu');
    const seen = Object.fromEntries(['port', 'vodkaRdna', 'clancy', 'bogdy', 'lmb', 'suspect', 'tequila', 'mandy', 'darner'].map(p => [`${p}PromptSeen`, true]));
    write(path.join(user, 'settings.json'), JSON.stringify({ schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: process.env.VS_TEMA ?? 'dark', palette: 'vice-city', legacyImported: true, larpDir: larp, larpPort: 'larpcity', profile: 'series-x', ...seen, onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '1.0.0' }, systemInfo: null }));
    const { app, page, errors } = await launch(user, { VICE_STATION_MODS_URL: `${base}/mods.json`, VICE_STATION_MODS_GITHUB: base, VICE_STATION_TEST_PICK_MOD: novo });
    try {
      await autoConfirm(page);
      await navigate(page, 'mods', 'Mods');
      await page.click('[data-testid="mods-view-installed"]');
      await page.waitForSelector('[data-testid="mods-updates"][data-n="0"]');
      Object.assign(pages, { 'a/um': 'v1.1', 'a/dois': 'v2.0', 'a/tres': 'v3.0' });
      await page.click('[data-testid="mods-check"]');
      await page.waitForSelector('[data-testid="mods-updates"][data-n="3"]', { timeout: 20000 });
      assert.equal(await page.textContent('[data-testid="mod-version-um"]'), 'v1.0 → v1.1');
      await page.waitForSelector('[data-testid="nav-dot-mods"]', { state: 'attached' });
      if (process.env.VS_CAP) await page.screenshot({ path: path.join(process.env.VS_CAP, `mods-${process.env.VS_TEMA}.png`) });

      await page.click('[data-testid="mods-update-all"]');
      // O terceiro falha no GitHub: os outros dois entram, e o aviso diz qual ficou.
      await page.waitForSelector('[data-testid="mods-result"].error:has-text("Mod tres")', { timeout: 30000 });
      assert.match(await page.textContent('[data-testid="mods-result"]'), /Mod um.*Mod dois|Mod dois.*Mod um/);
      assert.equal(fs.readFileSync(path.join(mods, 'novo.asi'), 'utf8'), 'um 1.1');
      assert.ok(!fs.existsSync(path.join(mods, 'velho.asi')), 'o arquivo que mudou de nome não fica');
      assert.equal(fs.readFileSync(path.join(mods, 'um.ini'), 'utf8'), 'ajuste do jogador');
      assert.equal(fs.readFileSync(path.join(mods, 'dois.asi'), 'utf8'), 'dois 2.0');
      assert.equal(fs.readFileSync(path.join(mods, 'tres.asi'), 'utf8'), 'tres 1.0');
      assert.equal(await page.getAttribute('[data-testid="mods-updates"]', 'data-n'), '1');

      // O importado: outro arquivo, com outro nome, no lugar do antigo; o .ini fica.
      await page.click(`[data-testid="mod-replace-${own}"]`);
      await page.waitForSelector('[data-testid="mods-result"].ok:has-text("Meu Mod")', { timeout: 20000 });
      assert.deepEqual(fs.readdirSync(mods).filter(f => f.startsWith('meu')).sort(), ['meu-2.asi', 'meu.ini']);
      const record = JSON.parse(fs.readFileSync(path.join(mods, '.vicestation-mods.json'), 'utf8'));
      assert.deepEqual(record.find(m => m.id === own).files.map(f => f.rel).sort(), ['meu-2.asi', 'meu.ini']);
      assert.equal(record.length, 4);
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });
});
