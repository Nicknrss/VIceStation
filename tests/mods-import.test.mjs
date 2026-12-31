/** 4.0.0: importar o próprio mod (arquivo, pasta ou pacote) e a VIceTubeRadio, que só instala quando tiver release. */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { autoConfirm, cleanup, launch, makeFakeLarp, navigate, safeClose, tempDir } from './_helpers.mjs';

after(cleanup);
const write = (f, data = 'x') => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, data);
};
const zipOf = files => {
  const src = tempDir('zsrc');
  for (const [f, data] of Object.entries(files)) write(path.join(src, 'p', f), data);
  const zip = path.join(tempDir('zout'), 'Meu Mod.zip');
  execFileSync(path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe'), ['-a', '-cf', zip, '-C', path.join(src, 'p'), '.']);
  return zip;
};

describe('Mods próprios', { timeout: 240000 }, () => {
  let server;
  let base;
  let tag = null;
  const radio = zipOf({ 'VIceTubeRadio.asi': 'asi', 'VIceTubeRadio.exe': 'exe', 'LICENSE.txt': 'MIT', 'outro.exe': 'não' });
  const sum = crypto.createHash('sha256').update(fs.readFileSync(radio)).digest('hex');
  before(async () => {
    server = http.createServer((req, res) => {
      const repo = '/Nicknrss/VIceTubeRadio/releases';
      if (req.url === '/mods.json') return res.end(JSON.stringify({ updated: '2026-12-30', mods: [{ id: 'local-um', name: 'Um', repo: 'a/b', category: 'fun', gh: { release: { tag: 'v1' } } }] }));
      if (req.url === `${repo}/latest`) return res.writeHead(302, { Location: `${base}${repo}${tag ? `/tag/${tag}` : ''}` }).end();
      if (tag && req.url === `${repo}/expanded_assets/${tag}`) return res.end(`<li><a href="${repo}/download/${tag}/VIceTubeRadio.zip">x</a><span>sha256:${sum}</span></li>`);
      if (tag && req.url === `${repo}/download/${tag}/VIceTubeRadio.zip`) return res.end(fs.readFileSync(radio));
      res.writeHead(404).end();
    });
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${server.address().port}`;
  });
  after(() => server?.close());
  async function open(extra = {}) {
    const larp = makeFakeLarp(path.join(tempDir('imp'), 'Larp AMD'));
    const user = tempDir('impu');
    const seen = Object.fromEntries(['port', 'vodkaRdna', 'clancy', 'bogdy', 'lmb', 'suspect', 'tequila', 'mandy', 'darner'].map(p => [`${p}PromptSeen`, true]));
    write(path.join(user, 'settings.json'), JSON.stringify({ schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', palette: 'vice-city', legacyImported: true, larpDir: larp, larpPort: 'larpcity', profile: 'series-x', ...seen, onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '1.0.0' }, systemInfo: null }));
    const s = await launch(user, { VICE_STATION_MODS_URL: `${base}/mods.json`, VICE_STATION_MODS_GITHUB: base, ...extra });
    await autoConfirm(s.page);
    await navigate(s.page, 'mods', 'Mods');
    const find = re => fs.readdirSync(larp, { recursive: true }).map(String).filter(f => re.test(f)).map(f => path.basename(f)).sort();
    return { ...s, larp, find };
  }

  test('importa pelo botão e soltando na tela; programas ficam de fora; remove sem sobras', { timeout: 90000 }, async () => {
    const zip = zipOf({ 'meu.asi': 'a', 'meu.ini': 'b', 'instalar.exe': 'c' });
    const { app, page, errors, find } = await open({ VICE_STATION_TEST_PICK_MOD: zip });
    try {
      await page.click('[data-testid="mods-view-import"]');
      await page.click('[data-testid="mod-pick"]');
      await page.waitForSelector('[data-testid="mods-result"].ok:has-text("Meu Mod")', { timeout: 20000 });
      assert.deepEqual(find(/meu\.|instalar/), ['meu.asi', 'meu.ini']);

      // Dois arquivos soltos juntos são um mod só.
      const dir = tempDir('solto');
      write(path.join(dir, 'solto.asi'), 'a');
      write(path.join(dir, 'solto.ini'), 'b');
      const drop = async files => {
        await page.evaluate(() => {
          const i = document.createElement('input');
          i.type = 'file';
          i.multiple = true;
          i.id = 'soltar';
          document.body.append(i);
        });
        await page.setInputFiles('#soltar', files);
        await page.evaluate(() => {
          const i = document.querySelector('#soltar');
          const data = new DataTransfer();
          for (const f of i.files) data.items.add(f);
          document.querySelector('[data-testid="mod-drop"]').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: data }));
          i.remove();
        });
      };
      await drop([path.join(dir, 'solto.asi'), path.join(dir, 'solto.ini')]);
      await page.waitForSelector('[data-testid="mods-result"].ok:has-text("solto")', { timeout: 20000 });
      assert.equal(await page.locator('.mod-card').count(), 2);

      write(path.join(dir, 'foto.png'));
      await drop([path.join(dir, 'foto.png')]);
      await page.waitForSelector('[data-testid="mods-result"].error:has-text("foto.png")');

      await page.click('[data-testid="mods-view-all"]');
      assert.equal(await page.locator('.mod-card').count(), 2, 'a rádio e o do catálogo; os importados têm a própria lista');
      await page.click('[data-testid="mods-view-import"]');
      for (let n = 2; n > 0; n--) {
        await page.locator('[data-testid^="mod-remove-own:"]').first().click();
        await page.waitForFunction(k => document.querySelectorAll('.mod-card').length === k, n - 1);
      }
      assert.deepEqual(find(/meu\.|solto\./), []);
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });

  test('VIceTubeRadio: "em breve" sem release; com ela, instala o .asi e o programa e sai sem sobras', { timeout: 90000 }, async () => {
    let s = await open();
    try {
      await s.page.waitForSelector('[data-testid="radio-soon"]');
      assert.equal(await s.page.locator('.mod-card').first().getAttribute('data-testid'), 'mod-vicetuberadio');
      assert.equal(await s.page.locator('[data-testid="mod-install-vicetuberadio"]').count(), 0);
    } finally {
      await safeClose(s.app);
    }
    tag = 'v0.1.0';
    s = await open();
    try {
      await s.page.click('[data-testid="mod-install-vicetuberadio"]');
      await s.page.waitForSelector('[data-testid="radio-open"]', { timeout: 20000 });
      assert.deepEqual(s.find(/VIceTubeRadio|outro/), ['VIceTubeRadio.asi', 'VIceTubeRadio.exe', 'VIceTubeRadio.toml']);
      // Sai uma versão nova logo depois da consulta: a busca a encontra na hora, sem ir a Instalados.
      tag = 'v0.3.0';
      await s.page.click('[data-testid="mods-check"]');
      await s.page.waitForSelector('[data-testid="mod-version-vicetuberadio"]:has-text("v0.1.0 → v0.3.0")', { timeout: 15000 });
      await s.page.click('[data-testid="mod-install-vicetuberadio"]');
      await s.page.waitForSelector('[data-testid="mods-result"].ok:has-text("v0.3.0")', { timeout: 20000 });
      // Pela aba Atualizações também.
      tag = 'v0.4.0';
      await navigate(s.page, 'updates', 'Atualizações');
      await s.page.click('[data-testid="check-all-updates"]');
      await s.page.waitForSelector('[data-testid="update-mods"][data-n="1"]', { timeout: 20000 });
      if (process.env.VS_CAP) await s.page.screenshot({ path: path.join(process.env.VS_CAP, 'upd-mods.png') });
      await s.page.click('[data-testid="update-mods-go"]');
      await s.page.waitForSelector('[data-testid="mod-install-vicetuberadio"]');
      await s.page.click('[data-testid="mod-remove-vicetuberadio"]');
      await s.page.waitForSelector('[data-testid="radio-open"]', { state: 'detached' });
      assert.deepEqual(s.find(/VIceTubeRadio/), []);
      // Removida, outra versão sai: instalar traz a mais nova, e não a que estava guardada.
      tag = 'v0.5.0';
      await s.page.click('[data-testid="mod-install-vicetuberadio"]');
      await s.page.waitForSelector('[data-testid="mod-version-vicetuberadio"]:has-text("v0.5.0")', { timeout: 20000 });
      assert.deepEqual(s.errors, []);
    } finally {
      await safeClose(s.app);
    }
  });
});
