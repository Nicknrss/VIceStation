/**
 * 4.0.0: a versão certa em cada backup, as novidades depois de atualizar, vários ports lado a lado, o tempo de jogo por dia,
 * a nota de compatibilidade e a instalação de mods, de ponta a ponta.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { ROOT, autoConfirm, cleanup, launch, makeFakeLarp, navigate, readSettings, safeClose, serveGithubWeb, sha256, tempDir } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const load = f => require(path.join(ROOT, 'build', f));
const bk = load('electron/backups.js');
const stats = load('electron/play-stats.js');
const est = load('shared/fps-estimate.js');
const { modPlan, pickAsset } = load('electron/mods.js');
const { newsSince, WHATS_NEW } = load('shared/whats-new.js');
const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

after(cleanup);

const write = (f, data = 'x') => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, data);
};
const save = (dir, text, when = new Date()) => {
  const f = path.join(dir, 'data', '7952987A', 'saves', 'slot', 'SARC0000');
  write(f, text);
  const storage = path.join(dir, 'data', '7952987A', 'storage', 's.bin');
  write(storage);
  for (const x of [f, storage]) fs.utimesSync(x, when, when);
};
const suspect = dir => {
  write(path.join(dir, 'suspect-classic.exe'), Buffer.alloc(4096, 7));
  write(path.join(dir, 'suspect.toml'), '[graphics]\n');
  return dir;
};

describe('Versão dos saves, dias jogados e nota', () => {
  test('backups antigos: vale a versão da sessão anterior, corrigida uma vez só', () => {
    const dir = tempDir('bkv');
    const add = (stamp, v, reason, port = 'bogdy') => {
      const id = `VIceStation-saves-VIctory-Bogdy-v${v}-${stamp}-${reason}`;
      write(path.join(dir, 'VIctory Bogdy', `${id}.json`), JSON.stringify({ schema: 1, id, createdAt: `${stamp.slice(0, 4)}-${stamp.slice(4, 6)}-${stamp.slice(6, 8)}T10:00:00.000Z`, reason, port, larpDir: 'X', larpVersion: v, containers: 1, dataBytes: 1, zipBytes: 1, sha256: '', fingerprint: stamp }));
      return () => JSON.parse(fs.readFileSync(path.join(dir, 'VIctory Bogdy', `${id}.json`), 'utf8')).larpVersion;
    };
    const first = add('20261221-100000', '3.1.0', 'before-launch');
    const manual = add('20261222-100000', '3.1.0', 'manual');
    const updated = add('20261227-100000', '3.2.0', 'before-launch');
    const played = add('20261228-100000', '3.2.0', 'before-launch');
    for (let i = 0; i < 2; i++) {
      bk.fixVersions(dir);
      assert.deepEqual([first(), manual(), updated(), played()], ['3.1.0', '3.1.0', '3.1.0', '3.2.0']);
    }
  });

  test('depois de atualizar, o backup fica com a versão que fez os saves; ao jogar, passa para a nova', async () => {
    const backups = tempDir('bkn');
    const dir = makeFakeLarp(path.join(tempDir('lv'), 'Larp AMD'), { version: '1.4.0' });
    save(dir, 'a');
    bk.markSavesVersion(dir, '1.3.0');
    const args = { dir: backups, larpDir: dir, larpVersion: '1.4.0', containers: 1 };
    const entry = await bk.createBackup({ ...args, reason: 'manual' });
    assert.equal(entry.larpVersion, '1.3.0');
    assert.match(entry.id, /v1\.3\.0/);
    bk.markSavesVersion(dir, '1.4.0');
    assert.equal((await bk.createBackup({ ...args, reason: 'manual' })).larpVersion, '1.4.0');
    // Restaurar devolve também a versão dos saves; a anotação de outro port não vale aqui.
    await bk.restoreBackup({ dir: backups, id: entry.id, larpDir: dir, larpVersion: '1.4.0', containers: 1 });
    assert.equal(bk.savesVersion(dir, '1.4.0', backups), '1.3.0');
    write(path.join(dir, 'data', 'vicestation-saves.json'), JSON.stringify({ version: '3.2.0', port: 'bogdy' }));
    assert.equal(bk.savesVersion(dir, '1.4.0', backups), '1.4.0');
  });

  test('tempo por dia: a sessão que vira a noite é dividida; os dias antigos saem do log uma vez', () => {
    const end = new Date(2026, 11, 28, 1, 0, 0);
    assert.deepEqual(stats.addDays({}, end.toISOString(), 3 * 3600), { '2026-12-28': 3600, '2026-12-27': 7200 });
    const user = tempDir('days');
    write(path.join(user, 'play-stats.json'), JSON.stringify({ totalSec: 900, sessions: 1, lastPlayedAt: null, lastDurationSec: 900 }));
    write(path.join(user, 'logs', 'vice-station.log'), `${new Date(2026, 11, 29, 12).toISOString()} [INFO] Jogo encerrado (user): código 0 após 900 s\n`);
    for (let i = 0; i < 2; i++) stats.fillDaysFromLogs(user, path.join(user, 'logs'));
    assert.deepEqual(stats.readPlayStats(user).daily, { '2026-12-29': 900 });
  });

  test('nota de 0 a 100: só com relatos do port em placas da marca', () => {
    const rx = 'AMD Radeon RX 9070 XT';
    const range = port => est.estimateFps(port, null, { gpuName: rx, vendor: 'AMD', vramGB: 16, display: { width: 2560, height: 1440 }, profile: 'series-x' });
    const bogdy = est.portCompat('bogdy', rx, range('bogdy'));
    assert.ok(bogdy > 50 && bogdy <= 100, String(bogdy));
    assert.ok(est.portCompat('lmb', rx, range('lmb')) < bogdy, 'o LMB chega ao mundo aberto em metade dos relatos de Radeon');
    assert.equal(est.portCompat('tequila', rx, range('tequila')), null);
    assert.ok(WHATS_NEW[version]?.length, `faltam as novidades da ${version}`);
  });
});

describe('Para onde vai cada mod', () => {
  const plan = (list, vise) => {
    const p = modPlan(list.map(f => path.normalize(f)), vise && (() => true));
    return [p.vise, p.files.map(f => f.to.replace(/\\/g, '/')).sort(), p.skipped];
  };
  test('mods, scripts e plugins, pelo conteúdo do pacote', () => {
    assert.deepEqual(plan(['X-1.0/mods/A.asi', 'X-1.0/mods/ViceHook.dll', 'X-1.0/README.md']), [false, ['A.asi'], 0]);
    assert.deepEqual(plan(['A.asi'], true), [true, ['plugins/A.asi'], 0]);
    assert.deepEqual(plan(['H-1/bin/plugins/a.asi', 'H-1/bin/plugins/vise-luau.asi', 'H-1/bin/scripts/b.luau', 'H-1/bin/scripts/ViceHook.dll', 'H-1/tools/L.dll', 'H-1/install.cmd']), [true, ['plugins/a.asi', 'scripts/b.luau'], 0]);
    assert.deepEqual(plan(['R/plugins/r.asi', 'R/plugins/r/Solo.exe', 'R/plugins/r/a.wav']), [true, ['plugins/r.asi', 'plugins/r/a.wav'], 1]);
    assert.deepEqual(plan(['s/no_honor.luau', 's/lib/x.luau']), [true, ['scripts/lib/x.luau', 'scripts/no_honor.luau'], 0]);
    assert.deepEqual(plan(['mods/Achievements.dll']), [false, ['Achievements.dll'], 0]);
    assert.deepEqual(plan(['Setup.exe', 'leia.txt']), [false, [], 1]);
    // O .lua do ViceHook e a pasta scripts com .ps1 não são do VISE.
    assert.deepEqual(plan(['scripts/install.ps1', 'mods/B.asi']), [false, ['B.asi'], 0]);
  });
  test('o pacote certo da release: nem código, nem Linux, nem o da outra placa', () => {
    const pick = (v, ...n) => pickAsset(n.map(name => ({ name })), v)?.name;
    assert.equal(pick('AMD', 'M-NVIDIA.zip', 'M-AMD.zip', 'M-source.zip', 'M-linux-x64.zip'), 'M-AMD.zip');
    assert.equal(pick('NVIDIA', 'M_AMD.zip', 'M_NVIDIA.zip'), 'M_NVIDIA.zip');
    assert.equal(pick(null, 'SHA256SUMS.txt', 'ViceHook.dll', 'SafeExit.dll'), 'SafeExit.dll');
    assert.equal(pick('AMD', 'Setup.exe', 'nofilter.luau'), 'nofilter.luau');
  });
});

describe('Na interface', { timeout: 200000 }, () => {
  let server;
  let base;
  const files = new Map();
  before(async () => {
    const src = tempDir('modsrc');
    write(path.join(src, 'pacote', 'Teste.asi'), 'plugin');
    write(path.join(src, 'pacote', 'Teste.ini'), 'a=1');
    write(path.join(src, 'pacote', 'LEIA-ME.txt'), 'x');
    const zip = path.join(tempDir('modzip'), 'm.zip');
    execFileSync(path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe'), ['-a', '-cf', zip, '-C', src, 'pacote']);
    files.set('Teste.zip', fs.readFileSync(zip));
    files.set('s.luau', Buffer.from('print(1)'));
    server = http.createServer((req, res) => {
      const url = req.url.split('?')[0];
      if (url === '/mods.json')
        return res.writeHead(200, { 'Content-Type': 'application/json' }).end(
          JSON.stringify({ updated: '2026-12-30T00:00:00Z', mods: [{ id: 'teste', name: 'Mod de Teste', repo: 'autor/teste', category: 'fun', description: 'Um mod', gh: { stars: 3, release: { tag: 'v1.0' } }, listedAt: '2026-12-20T00:00:00Z' }, { id: 'script', name: 'Mod de Script', repo: 'autor/script', category: 'fun', description: 'Um script', gh: { stars: 1, release: { tag: 'v1.0' } }, listedAt: '2026-12-20T00:00:00Z' }] }),
        );
      if (url.startsWith('/dl/')) return res.writeHead(200).end(files.get(url.split('/').pop()));
      const name = url.startsWith('/autor/script') ? 's.luau' : 'Teste.zip';
      const asset = { name, size: files.get(name).length, browser_download_url: `${base}/dl/releases/download/v1.0/${name}`, digest: `sha256:${sha256(files.get(name))}` };
      req.url = req.url.replace(/^\/autor\/(teste|script)/, '');
      if (serveGithubWeb(req, res, [{ tag_name: 'v1.0', name: 'v1.0', draft: false, prerelease: false, published_at: '2026-12-29T00:00:00Z', body: '', assets: [asset] }])) return;
      res.writeHead(404).end();
    });
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${server.address().port}`;
  });
  after(() => server?.close());

  function seed(appVersion) {
    const parent = tempDir('ports');
    const larp = makeFakeLarp(path.join(parent, 'Larp AMD'), { version: '1.4.0' });
    save(larp, 'novo', new Date('2026-12-28T00:00:00Z'));
    const other = suspect(path.join(parent, 'Suspect Classic'));
    save(other, 'velho', new Date('2026-12-01T00:00:00Z'));
    const game = tempDir('g');
    write(path.join(game, 'game_scarlett_master.exe'));
    const user = tempDir('u');
    write(
      path.join(user, 'settings.json'),
      JSON.stringify({
        schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true, gameExePath: path.join(game, 'game_scarlett_master.exe'), larpDir: larp, larpPort: 'larpcity', profile: 'series-x',
        portPromptSeen: true, vodkaRdnaPromptSeen: true, clancyPromptSeen: true, bogdyPromptSeen: true, lmbPromptSeen: true, suspectPromptSeen: true, tequilaPromptSeen: true, mandyPromptSeen: true, darnerPromptSeen: true,
        onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion }, systemInfo: null,
      }),
    );
    const today = new Date();
    write(path.join(user, 'play-stats.json'), JSON.stringify({ totalSec: 7200, sessions: 2, lastPlayedAt: today.toISOString(), lastDurationSec: 3600, daily: { [today.toLocaleDateString('sv')]: 7200 } }));
    return { user, larp, other };
  }

  test('novidades: uma vez para quem atualizou, nenhuma na instalação nova', { timeout: 90000 }, async () => {
    const env = { VICE_STATION_TEST_QUIET_NEWS: '', VICE_STATION_LARP_API: 'http://127.0.0.1:9' };
    const { user } = seed('3.7.1');
    let s = await launch(user, env);
    try {
      await s.page.waitForSelector('[data-testid="whats-new"][data-kind="app"]');
      assert.equal(await s.page.locator('[data-testid="whats-new"] li').count(), newsSince('3.7.1', version).flatMap(g => g.items).length);
      await s.page.click('[data-testid="whats-new-ok"]');
      await s.page.waitForSelector('[data-testid="whats-new"]', { state: 'detached' });
      assert.equal(readSettings(user).newsSeen, version);
      await navigate(s.page, 'updates', 'Atualizações');
      // A lista inteira, para rever quando quiser: cada mudança leva à tela dela.
      await s.page.click('[data-testid="open-news"]');
      await s.page.waitForSelector('[data-testid="news-page"]');
      assert.deepEqual(await s.page.locator('[data-testid="news-card"]').evaluateAll(e => e.map(x => x.dataset.version)), Object.keys(WHATS_NEW));
      assert.equal(await s.page.locator('[data-testid="news-card"] li').count(), Object.values(WHATS_NEW).flat().length);
      assert.equal(await s.page.locator('[data-testid="news-card"] .badge').count(), 1);
      assert.equal(await s.page.evaluate(() => document.scrollingElement.scrollTop), 0, 'a aba abre no começo, na versão mais nova');
      await s.page.click('[data-testid="news-go-news380_7"]');
      await s.page.waitForSelector('[data-testid="mods-page"]');
      await navigate(s.page, 'news', 'Novidades');
      assert.deepEqual(s.errors, []);
    } finally {
      await safeClose(s.app);
    }
    const settings = readSettings(user);
    write(path.join(user, 'settings.json'), JSON.stringify({ ...settings, portNews: { port: 'larpcity', version: 'v1.4.0' } }));
    s = await launch(user, env);
    try {
      // Port recém-atualizado: as novidades dele, até ser dispensado.
      await s.page.waitForSelector('[data-testid="whats-new"][data-kind="game"]:has-text("LARP City")');
      await s.page.click('[data-testid="whats-new-ok"]');
      await s.page.waitForSelector('[data-testid="whats-new"]', { state: 'detached' });
      assert.equal(readSettings(user).portNews, null);
    } finally {
      await safeClose(s.app);
    }
    s = await launch(seed(version).user, env);
    try {
      await s.page.waitForSelector('[data-testid="overview"]');
      await s.page.waitForTimeout(600);
      assert.equal(await s.page.locator('[data-testid="whats-new"]').count(), 0);
    } finally {
      await safeClose(s.app);
    }
  });

  test('mod em .luau: o VISE entra junto, convive com o xinput1_4.dll que já estava, e tudo sai sem sobras', { timeout: 90000 }, async () => {
    const { user, larp } = seed(version);
    const bin = path.join(larp, 'bin');
    fs.appendFileSync(path.join(bin, 'larp.exe'), 'xinput1_4.dll');
    write(path.join(bin, 'xinput1_4.dll'), 'edições');
    const src = tempDir('visesrc');
    for (const f of ['xinput1_4.dll', 'vise_core.dll', 'vise.ini', 'ViceHook.dll', 'Install-VISE.cmd', 'profiles/1.json', 'plugins/vise-luau.asi', 'plugins/vise-menu.asi', 'licenses/VISE.txt']) write(path.join(src, 'VISE', f), `vise ${f}`);
    const zip = path.join(tempDir('visezip'), 'v.zip');
    execFileSync(path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe'), ['-a', '-cf', zip, '-C', src, 'VISE']);
    const tree = () => fs.readdirSync(bin, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => path.relative(bin, path.join(f.parentPath, f.name)).replace(/\\/g, '/')).filter(f => !/^mods\/|^\.vicestation/.test(f)).sort();
    const before = tree();
    const { app, page, errors } = await launch(user, { VICE_STATION_LARP_API: 'http://127.0.0.1:9', VICE_STATION_MODS_URL: `${base}/mods.json`, VICE_STATION_MODS_GITHUB: base, VICE_STATION_TEST_VISE_ZIP: zip });
    try {
      await autoConfirm(page);
      await navigate(page, 'mods', 'Mods');
      await page.click('[data-testid="mod-install-script"]');
      await page.waitForSelector('[data-testid="mods-result"].ok:has-text("VISE")', { timeout: 30000 });
      assert.deepEqual(tree().filter(f => !before.includes(f)), ['licenses/VISE.txt', 'plugins/vise-luau.asi', 'profiles/1.json', 'scripts/s.luau', 'vise.ini', 'vise_core.dll', 'xinput1_4_orig.dll']);
      assert.equal(fs.readFileSync(path.join(bin, 'xinput1_4_orig.dll'), 'utf8'), 'edições');
      assert.equal(fs.readFileSync(path.join(bin, 'xinput1_4.dll'), 'utf8'), 'vise xinput1_4.dll');

      // Uma versão nova do port leva os mods e o VISE.
      const next = makeFakeLarp(path.join(tempDir('novo'), 'Larp AMD'), { version: '1.5.0' });
      fs.appendFileSync(path.join(next, 'bin', 'larp.exe'), 'xinput1_4.dll');
      await load('electron/vise.js').carryVise(larp, next);
      await load('electron/mods.js').carryMods(larp, next);
      assert.equal(fs.readFileSync(path.join(next, 'bin', 'xinput1_4_orig.dll'), 'utf8'), 'edições');
      assert.ok(fs.existsSync(path.join(next, 'bin', 'scripts', 's.luau')) && fs.existsSync(path.join(next, 'bin', '.vicestation-mods.json')));

      await page.click('[data-testid="mods-view-installed"]');
      await page.waitForSelector('[data-testid="vise"][data-state="ours"]:has-text("1.2.2")');
      await page.click('[data-testid="mod-remove-script"]');
      await page.waitForSelector('[data-testid="mod-remove-script"]', { state: 'detached' });
      await page.click('[data-testid="vise-toggle"]');
      await page.waitForSelector('[data-testid="vise"][data-state="none"]');
      assert.deepEqual(tree(), before);
      assert.equal(fs.readFileSync(path.join(bin, 'xinput1_4.dll'), 'utf8'), 'edições');
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });

  test('abas unidas, gráfico, troca e remoção de port, e um mod instalado e removido', { timeout: 120000 }, async () => {
    const { user, larp, other } = seed(version);
    const trash = tempDir('lixeira');
    const { app, page, errors } = await launch(user, { VICE_STATION_LARP_API: 'http://127.0.0.1:9', VICE_STATION_TEST_TRASH: trash, VICE_STATION_MODS_URL: `${base}/mods.json`, VICE_STATION_MODS_GITHUB: base });
    try {
      assert.equal(await page.locator('[data-testid="ov-playtime"] .week-bars li').count(), 7);
      assert.match(await page.textContent('[data-testid="ov-playtime"] li:last-child'), /2 h/);
      assert.equal(await page.locator('.nav-item[data-page="updates"], .nav-item[data-page="gameSettings"], .nav-item[data-page="backups"]').count(), 0);
      assert.deepEqual(await page.locator('.nav-item').evaluateAll(e => e.map(x => x.dataset.page)), ['overview', 'codex', 'game', 'controls', 'mods', 'modmenu', 'servers', 'saves', 'troubleshoot', 'settings']);

      await autoConfirm(page);
      await navigate(page, 'mods', 'Mods');
      await page.click('[data-testid="mod-install-teste"]');
      await page.waitForSelector('[data-testid="mod-remove-teste"]', { timeout: 30000 });
      const found = fs.readdirSync(larp, { recursive: true }).map(String).filter(f => /Teste\.(asi|ini)$/.test(f));
      assert.equal(found.length, 2, found.join());
      await page.click('[data-testid="mod-remove-teste"]');
      await page.waitForSelector('[data-testid="mod-install-teste"]');
      assert.equal(fs.readdirSync(larp, { recursive: true }).filter(f => /Teste\./.test(String(f))).length, 0);

      await navigate(page, 'game', 'Meu jogo');
      await page.waitForSelector('[data-testid="installed-port"][data-port="suspect"]');
      assert.equal(await page.locator('[data-testid="installed-port"]').count(), 2);
      await page.click('[data-testid="port-use"]');
      await page.waitForSelector('[data-testid="installed-port"][data-port="suspect"][data-current="1"]');
      assert.equal(readSettings(user).larpDir, other);
      assert.equal(fs.readFileSync(path.join(other, 'data', '7952987A', 'saves', 'slot', 'SARC0000'), 'utf8'), 'novo');
      const zips = () => fs.readdirSync(path.join(user, 'backups'), { recursive: true }).map(String).filter(f => f.endsWith('.zip'));
      assert.equal(zips().length, 1, 'o save que saiu virou um backup');

      await page.click('[data-testid="port-remove"]');
      await page.waitForFunction(() => document.querySelectorAll('[data-testid="installed-port"]').length === 1);
      assert.ok(!fs.existsSync(larp) && fs.existsSync(path.join(trash, 'Larp AMD')));
      assert.equal(zips().length, 2, 'e os saves do removido também');

      await navigate(page, 'saves', 'Saves e backups');
      await page.waitForSelector('[data-testid="backup-group"] [data-testid="backup-restore"]');
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });
});
