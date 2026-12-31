/**
 * Download e instalação do LARP City de ponta a ponta, com um servidor local no lugar das páginas do GitHub
 * (VICE_STATION_LARP_API). Cobre: build certa pela GPU, pasta escolhida, migração de saves,
 * builds de teste, download corrompido e funcionamento offline.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { ROOT, cleanup, launch, makeFakeLarp, makeFakeLarpZip, navigate, readSettings, safeClose, serveGithubWeb, sha256, tempDir, autoConfirm } from './_helpers.mjs';

let server;
let base;
let corrupt = false;
let offline = false;
const files = new Map();

function asset(name, buf, digestOverride) {
  files.set(name, buf);
  return { name, size: buf.length, browser_download_url: `${base}/releases/download/v/${encodeURIComponent(name)}`, digest: `sha256:${digestOverride ?? sha256(buf)}` };
}

before(async () => {
  server = http.createServer((req, res) => {
    if (offline) {
      res.writeHead(503).end();
      return;
    }
    const m = /^\/releases\/download\/v\/(.+)$/.exec(req.url);
    if (!m && serveGithubWeb(req, res, releases())) return;
    const buf = m && files.get(decodeURIComponent(m[1]));
    if (!buf) {
      res.writeHead(404).end();
      return;
    }
    const body = corrupt ? Buffer.concat([buf, Buffer.from('x')]) : buf;
    res.writeHead(200, { 'Content-Length': body.length, 'Content-Type': 'application/zip' }).end(body);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
  const z = tempDir('zips');
  const amd999 = makeFakeLarpZip(path.join(z, 'a.zip'), { vendor: 'AMD', version: '9.9.9-amd' });
  const nv999 = makeFakeLarpZip(path.join(z, 'n.zip'), { vendor: 'NVIDIA', version: '9.9.9' });
  const amdRc = makeFakeLarpZip(path.join(z, 'r.zip'), { vendor: 'AMD', version: '10.0.0-amd-rc.1' });
  const amdUpd = makeFakeLarpZip(path.join(z, 'u.zip'), { vendor: 'AMD', version: '9.9.9-amd', kind: 'UPDATE' });
  const amd980 = makeFakeLarpZip(path.join(z, 'o.zip'), { vendor: 'AMD', version: '9.8.0-amd' });
  releasesData = [
    {
      tag_name: 'v10.0.0-amd-rc.1', name: 'LarpCity v10.0.0-amd-rc.1 - Windows AMD [Test]', draft: false, prerelease: true,
      published_at: '2026-12-08T10:00:00Z', html_url: 'https://github.com/larpcity/larp/releases/tag/v10.0.0-amd-rc.1', body: 'Build de teste',
      assets: [asset('larp-v10.0.0-amd-rc.1-windows-amd-FULL.zip', amdRc)],
    },
    {
      tag_name: 'v9.9.9', name: 'LarpCity v9.9.9 - NVIDIA, AMD', draft: false, prerelease: false,
      published_at: '2026-12-01T10:00:00Z', html_url: 'https://github.com/larpcity/larp/releases/tag/v9.9.9', body: '## Novidades\n- Correções de teste',
      assets: [asset('larp-v9.9.9-windows-FULL.zip', nv999), asset('larp-v9.9.9-amd-windows-amd-FULL.zip', amd999), asset('larp-v9.9.9-amd-windows-amd-UPDATE.zip', amdUpd)],
    },
    {
      tag_name: 'v9.8.0', name: 'LarpCity v9.8.0 - AMD', draft: false, prerelease: false,
      published_at: '2026-11-01T10:00:00Z', html_url: 'https://github.com/larpcity/larp/releases/tag/v9.8.0', body: 'Versão antiga',
      assets: [asset('larp-v9.8.0-amd-windows-amd-FULL.zip', amd980)],
    },
  ];
});
let releasesData = [];
const releases = () => releasesData;

after(async () => {
  await cleanup();
  server?.close();
});

/** Configuração pronta (onboarding concluído) com GPU AMD fixa, para o teste não depender da máquina. */
function prepared(name) {
  const dir = tempDir(name);
  const game = tempDir('game');
  fs.writeFileSync(path.join(game, 'Game_Scarlett_Master.exe'), Buffer.alloc(4096, 1));
  fs.writeFileSync(
    path.join(dir, 'settings.json'),
    JSON.stringify({
      schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true,
      gameExePath: path.join(game, 'Game_Scarlett_Master.exe'), larpDir: null, profile: 'series-x',
      onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '0.2.9' },
      systemInfo: {
        os: 'Windows 11', osName: 'Windows 11', osVersion: '24H2', osBuild: '26100', arch: '64 bits', cpu: 'CPU', cpuName: 'CPU',
        physicalCores: 8, logicalCores: 16, ram: '32 GB', ramGB: 32, gpu: 'AMD Radeon Teste',
        gpuDetails: [{ name: 'AMD Radeon Teste', vendor: 'AMD', vramGB: 16, vramSource: 'registry', driver: '1', deviceId: 'PCI\\VEN_1002' }],
        detectedAt: '2026-12-09T00:00:00Z',
      },
    }),
  );
  return dir;
}

describe('Instalação do LARP City', { timeout: 240000 }, () => {
  const userData = prepared('install');
  const parent = tempDir('destino');
  const env = () => ({ VICE_STATION_LARP_API: base, VICE_STATION_TEST_PICK_INSTALL_DIR: parent });

  test('baixa a build FULL estável certa para a GPU (AMD) na pasta escolhida', { timeout: 90000 }, async () => {
    const { app, page, errors } = await launch(userData, env());
    try {
      await navigate(page, 'updates', 'Atualizações');
      await page.waitForSelector('[data-testid="latest-version"]:has-text("v9.9.9")');
      assert.match(await page.locator('[data-testid="update-status"]').innerText(), /Não instalado/);
      await page.click('[data-testid="choose-install-dir"]');
      await page.waitForSelector('[data-testid="start-install"]:not([disabled])');
      await page.click('[data-testid="start-install"]');
      await page.waitForSelector('[data-testid="install-result"]', { timeout: 60000 });
      assert.match(await page.locator('[data-testid="install-result"]').innerText(), /instalado em/);
      await page.waitForSelector('[data-testid="installed-version"]:has-text("v9.9.9-amd")');
      assert.match(await page.locator('[data-testid="update-status"]').innerText(), /versão mais recente/);
      // Em dia: o botão principal procura atualizações; reinstalar fica como opção secundária.
      assert.equal(await page.locator('[data-testid="start-install"]').count(), 0);
      await page.click('[data-testid="check-larp-update"]');
      await page.waitForSelector('[data-testid="check-result"]:has-text("Nenhuma versão nova")');
      await page.waitForSelector('[data-testid="last-check"]');
      await page.waitForSelector('[data-testid="reinstall"]');
      // A pasta das próximas atualizações aparece e é a própria instalação atual.
      assert.equal(await page.locator('[data-testid="install-dir-line"] strong').innerText(), path.join(parent, 'Larp AMD'));
      // Padrão desde a 1.5.0: perguntar antes de atualizar.
      await page.waitForSelector('[data-testid="larp-update-ask"]:checked');
      await page.waitForSelector('[data-testid="larp-backups-empty"]');
      await page.click('[data-testid="reinstall"]');
      await page.waitForSelector('[data-testid="install-dir-hint"]:has-text("entra na pasta atual")');
      assert.equal(await page.locator('[data-testid="start-install"]').isDisabled(), false, 'instalar sem escolher pasta');
      assert.match(await page.locator('[data-testid="choose-install-dir"]').innerText(), /Mudar local/);

      const installed = path.join(parent, 'Larp AMD');
      assert.equal(readSettings(userData).larpDir, installed);
      assert.match(fs.readFileSync(path.join(installed, 'BUILD.txt'), 'utf8'), /Windows AMD \(FULL\)/);
      assert.deepEqual(fs.readdirSync(parent), ['Larp AMD'], 'pasta fixa por fabricante, sem temporários');
      assert.deepEqual(errors, [], `erros no console: ${errors.join('\n')}`);
    } finally {
      await safeClose(app);
    }
  });

  test('builds de teste: atualiza para a rc em "Larp AMD" sem perguntar a pasta, trazendo os saves e guardando a anterior como cópia leve', { timeout: 90000 }, async () => {
    const old = path.join(parent, 'Larp AMD');
    fs.mkdirSync(path.join(old, 'data'), { recursive: true });
    fs.writeFileSync(path.join(old, 'data', 'save.sav'), 'meu save');
    fs.mkdirSync(path.join(old, 'cache', 'shaders'), { recursive: true });
    fs.writeFileSync(path.join(old, 'cache', 'shaders', 'big.bin'), Buffer.alloc(1024));
    fs.mkdirSync(path.join(old, 'logs'), { recursive: true });
    fs.writeFileSync(path.join(old, 'logs', 'play.log'), 'log antigo');
    fs.writeFileSync(path.join(old, 'options.ini'), fs.readFileSync(path.join(old, 'options.ini'), 'utf8').replace('frame_rate = 60', 'frame_rate = 40'));
    const { app, page } = await launch(userData, env());
    try {
      await navigate(page, 'updates', 'Atualizações');
      await page.waitForSelector('[data-testid="latest-version"]:has-text("v9.9.9")');
      // O estado da caixa vem das configurações salvas: espera o efeito do clique, não a caixa em si.
      // Canal de versões no cartão do jogo: cada opção mostra a versão que traria para esta placa.
      await page.waitForSelector('[data-testid="release-channel"][data-channel="stable"]');
      assert.match(await page.locator('[data-testid="channel-stable"]').innerText(), /v9\.9\.9/);
      assert.match(await page.locator('[data-testid="include-prereleases"]').innerText(), /v10\.0\.0-amd-rc\.1/);
      await page.click('[data-testid="include-prereleases"]');
      await page.waitForSelector('[data-testid="latest-version"]:has-text("v10.0.0-amd-rc.1")');
      await page.waitForSelector('[data-testid="release-channel"][data-channel="test"]');
      await page.waitForSelector('[data-testid="channel-note"]');
      assert.match(await page.locator('[data-testid="update-status"]').innerText(), /Nova versão disponível/);
      // Atualizar não pergunta a pasta: já vem a da instalação atual.
      await page.waitForSelector('[data-testid="start-install"]:not([disabled])');
      assert.match(await page.locator('[data-testid="install-dir-hint"]').innerText(), new RegExp(parent.replace(/\\/g, '\\\\')));
      await page.click('[data-testid="start-install"]');
      await page.waitForSelector('[data-testid="install-result"]', { timeout: 60000 });

      assert.match(await page.locator('[data-testid="install-result"]').innerText(), /anterior foi guardada em "Larp backups\\Larp AMD v9\.9\.9 \(\d{4}-\d\d-\d\d\)" \(só bin e arquivos\)/);
      const fresh = path.join(parent, 'Larp AMD');
      const backups = path.join(parent, 'Larp backups');
      const [copy] = fs.readdirSync(backups);
      const kept = path.join(backups, copy);
      assert.equal(readSettings(userData).larpDir, fresh);
      assert.match(fs.readFileSync(path.join(fresh, 'BUILD.txt'), 'utf8'), /v10\.0\.0-amd-rc\.1/);
      assert.equal(fs.readFileSync(path.join(fresh, 'data', 'save.sav'), 'utf8'), 'meu save', 'save copiado');
      assert.match(fs.readFileSync(path.join(fresh, 'options.ini'), 'utf8'), /^frame_rate = 40$/m, 'opção preservada');
      // A cópia: só bin e os arquivos da raiz, sem cache, saves e logs; a pasta antiga inteira some (os saves estão na nova).
      assert.deepEqual(fs.readdirSync(kept).sort(), ['BUILD.txt', 'bin', 'configure.cmd', 'options.ini', 'series-s.cmd', 'series-x.cmd', 'vicestation-backup.json']);
      assert.match(fs.readFileSync(path.join(kept, 'BUILD.txt'), 'utf8'), /v9\.9\.9-amd/);
      assert.ok(fs.existsSync(path.join(kept, 'bin', 'larp.exe')));
      assert.deepEqual(fs.readdirSync(parent).sort(), ['Larp AMD', 'Larp backups']);
      assert.ok(!fs.existsSync(path.join(fresh, 'cache')), 'cache antigo não vai para a nova');
      // A cópia aparece na página, com Restaurar.
      await page.waitForSelector('[data-testid="larp-backup"] strong:has-text("v9.9.9")');
    } finally {
      await safeClose(app);
    }
  });

  test('"Atualizar sozinho": instala a versão nova na própria pasta atual, com os saves, sem perguntar', { timeout: 90000 }, async () => {
    const ud = prepared('auto');
    const home = tempDir('auto-home');
    const current = makeFakeLarp(path.join(home, 'Meu LARP'), { vendor: 'AMD', version: '9.9.0-amd' });
    fs.mkdirSync(path.join(current, 'data', '7952987A', 'saves'), { recursive: true });
    fs.writeFileSync(path.join(current, 'data', '7952987A', 'saves', 'blob'), 'meu save');
    const s = JSON.parse(fs.readFileSync(path.join(ud, 'settings.json'), 'utf8'));
    fs.writeFileSync(path.join(ud, 'settings.json'), JSON.stringify({ ...s, larpDir: current, askBeforeUpdate: false }));
    const { app, page, errors } = await launch(ud, { VICE_STATION_LARP_API: base, VICE_STATION_LARP_AUTO_UPDATE_DELAY_MS: '300' });
    try {
      // Na Visão geral, o aviso aparece sozinho.
      await page.waitForSelector('[data-testid="auto-update-banner"]:has-text("atualizado para v9.9.9")', { timeout: 60000 });
      assert.equal(await page.locator('[data-testid="update-prompt"]').count(), 0, 'sem pergunta');
      assert.match(fs.readFileSync(path.join(current, 'BUILD.txt'), 'utf8'), /v9\.9\.9-amd/, 'versão nova na mesma pasta');
      assert.equal(fs.readFileSync(path.join(current, 'data', '7952987A', 'saves', 'blob'), 'utf8'), 'meu save', 'saves vieram junto');
      const [copy] = fs.readdirSync(path.join(home, 'Larp backups'));
      assert.match(copy, /^Meu LARP v9\.9\.0 \(/);
      assert.match(fs.readFileSync(path.join(home, 'Larp backups', copy, 'BUILD.txt'), 'utf8'), /v9\.9\.0-amd/, 'anterior guardada como cópia');
      assert.deepEqual(fs.readdirSync(home).sort(), ['Larp backups', 'Meu LARP'], 'sem temporários');
      assert.equal(readSettings(ud).larpDir, current);
      await page.click('[data-testid="auto-update-banner"]');
      await page.waitForSelector('[data-testid="installed-version"]:has-text("v9.9.9-amd")');
      await page.waitForSelector('[data-testid="auto-update-done"]');
      assert.deepEqual(errors, [], `erros no console: ${errors.join('\n')}`);
    } finally {
      await safeClose(app);
    }
  });

  test('"Só avisar": mostra o aviso no topo, sem pergunta e sem baixar nada; a versão nova fica para o botão', { timeout: 90000 }, async () => {
    const ud = prepared('auto-off');
    const current = makeFakeLarp(path.join(tempDir('auto-off-home'), 'Larp AMD'), { vendor: 'AMD', version: '9.9.0-amd' });
    const s = JSON.parse(fs.readFileSync(path.join(ud, 'settings.json'), 'utf8'));
    fs.writeFileSync(path.join(ud, 'settings.json'), JSON.stringify({ ...s, larpDir: current, autoUpdateLarp: false, askBeforeUpdate: false }));
    const { app, page } = await launch(ud, { VICE_STATION_LARP_API: base, VICE_STATION_LARP_AUTO_UPDATE_DELAY_MS: '300' });
    try {
      // Desligada, ainda avisa que há versão nova (na Visão geral e no menu).
      await page.waitForSelector('[data-testid="auto-update-banner"]:has-text("Nova versão do LARP City AMD disponível: v9.9.9")', { timeout: 30000 });
      await page.waitForSelector('[data-testid="nav-dot-game"]');
      await navigate(page, 'updates', 'Atualizações');
      await page.waitForSelector('[data-testid="update-status"]:has-text("Nova versão disponível")');
      await page.waitForSelector('[data-testid="larp-update-notify"]:checked');
      await page.waitForTimeout(3000);
      assert.equal(await page.locator('[data-testid="update-prompt"]').count(), 0, 'sem pergunta');
      assert.match(fs.readFileSync(path.join(current, 'BUILD.txt'), 'utf8'), /v9\.9\.0-amd/);
      assert.equal(await page.locator('[data-testid="auto-update-progress"]').count(), 0);
      assert.equal(await page.locator('[data-testid="install-dir-hint"]').innerText().then(t => /entra na pasta atual/.test(t)), true);
    } finally {
      await safeClose(app);
    }
  });

  test('padrão: pergunta "deseja atualizar?"; "Agora não" não instala; "Atualizar agora" instala com cópia', { timeout: 120000 }, async () => {
    const ud = prepared('ask');
    const home = tempDir('ask-home');
    const current = makeFakeLarp(path.join(home, 'Larp AMD'), { vendor: 'AMD', version: '9.9.0-amd' });
    fs.mkdirSync(path.join(current, 'data'), { recursive: true });
    fs.writeFileSync(path.join(current, 'data', 'save.sav'), 'meu save');
    fs.mkdirSync(path.join(current, 'data', '7952987A'), { recursive: true });
    fs.writeFileSync(path.join(current, 'data', '7952987A', 'settings.ini'), '[picture]\nmotion_blur = off\n');
    const s = JSON.parse(fs.readFileSync(path.join(ud, 'settings.json'), 'utf8'));
    fs.writeFileSync(path.join(ud, 'settings.json'), JSON.stringify({ ...s, larpDir: current }));
    const env = { VICE_STATION_LARP_API: base, VICE_STATION_LARP_AUTO_UPDATE_DELAY_MS: '300' };
    let run = await launch(ud, env);
    try {
      await run.page.waitForSelector('[data-testid="update-prompt"][data-kind="larp"]', { timeout: 30000 });
      assert.match(await run.page.locator('[data-testid="update-prompt"]').innerText(), /Nova atualização do LARP City AMD encontrada[\s\S]*v9\.9\.9[\s\S]*Deseja atualizar agora\?/);
      await run.page.click('[data-testid="update-prompt-no"]');
      await run.page.waitForSelector('[data-testid="update-prompt"]', { state: 'detached' });
      await run.page.waitForTimeout(2000);
      assert.match(fs.readFileSync(path.join(current, 'BUILD.txt'), 'utf8'), /v9\.9\.0-amd/, '"Agora não" não instala');
      assert.equal(await run.page.locator('[data-testid="update-prompt"]').count(), 0, 'não pergunta de novo na mesma sessão');
    } finally {
      await safeClose(run.app);
    }
    // Ao abrir de novo, pergunta outra vez; agora aceita.
    run = await launch(ud, env);
    try {
      await run.page.waitForSelector('[data-testid="update-prompt"][data-kind="larp"]', { timeout: 30000 });
      // Ajustes do jogo / Controles abertos antes: o VIceStation vigia data\7952987A, o que fazia o Windows
      // recusar renomear "Larp AMD" (EPERM) na 2.0.0. A vigia tem de ser solta antes da troca de pasta.
      await run.page.evaluate(() => Promise.all([window.viceStation.getGameSettings(), window.viceStation.getControls()]));
      await run.page.click('[data-testid="update-prompt-yes"]');
      await run.page.waitForSelector('[data-testid="auto-update-banner"]:has-text("atualizado para v9.9.9")', { timeout: 60000 });
      assert.match(fs.readFileSync(path.join(current, 'BUILD.txt'), 'utf8'), /v9\.9\.9-amd/);
      assert.equal(fs.readFileSync(path.join(current, 'data', 'save.sav'), 'utf8'), 'meu save');
      assert.deepEqual(fs.readdirSync(home).sort(), ['Larp AMD', 'Larp backups']);
      // Restaurar a cópia pela página: volta a v9.9.0 e a v9.9.9 vira cópia.
      await navigate(run.page, 'updates', 'Atualizações');
      await autoConfirm(run.page);
      await run.page.click('[data-testid="larp-backup"] [data-testid="larp-backup-restore"]');
      await run.page.waitForSelector('[data-testid="larp-backup-result"]:has-text("de volta à v9.9.0")');
      assert.match(fs.readFileSync(path.join(current, 'BUILD.txt'), 'utf8'), /v9\.9\.0-amd/);
      assert.equal(fs.readFileSync(path.join(current, 'data', 'save.sav'), 'utf8'), 'meu save', 'saves não mudam ao restaurar');
      await run.page.waitForSelector('[data-testid="installed-version"]:has-text("v9.9.0-amd")');
      await run.page.waitForSelector('[data-testid="larp-backup"] strong:has-text("v9.9.9")');
    } finally {
      await safeClose(run.app);
    }
  });

  test('Diagnóstico 0x80000003: reinstala do zero na mesma pasta, ficam só os saves; o resto vai para cópias', { timeout: 120000 }, async () => {
    const ud = prepared('reinstall');
    const home = tempDir('reinstall-home');
    const current = makeFakeLarp(path.join(home, 'Larp AMD'), { vendor: 'AMD', version: '9.9.9-amd' });
    const title = path.join(current, 'data', '7952987A');
    for (const [rel, text] of [['saves/blob', 'meu save'], ['storage/profile', 'perfil'], ['settings.ini', 'resolution = 1280x720\n']]) {
      fs.mkdirSync(path.dirname(path.join(title, rel)), { recursive: true });
      fs.writeFileSync(path.join(title, rel), text);
    }
    fs.writeFileSync(path.join(current, 'controls.ini'), 'meus controles');
    fs.writeFileSync(path.join(current, 'options.ini'), 'frame_rate = 30\n');
    fs.mkdirSync(path.join(current, 'cache'));
    fs.writeFileSync(path.join(current, 'cache', 'shaders.bin'), 'cache');
    const s = JSON.parse(fs.readFileSync(path.join(ud, 'settings.json'), 'utf8'));
    fs.writeFileSync(path.join(ud, 'settings.json'), JSON.stringify({ ...s, larpDir: current }));
    const { app, page, errors } = await launch(ud, { VICE_STATION_LARP_API: base, VICE_STATION_LARP_AUTO_UPDATE_DELAY_MS: '300' });
    try {
      // Espera a verificação de atualização terminar (já está na mais recente) e pede a reinstalação.
      let r;
      for (let i = 0; i < 60; i++) {
        r = await page.evaluate(() => window.viceStation.runDiagnosisAction('reinstall-larp'));
        if (r.ok) break;
        await page.waitForTimeout(500);
      }
      assert.ok(r.ok, r.error);
      assert.match(r.data, /v9\.9\.9/);
      await page.waitForSelector('[data-testid="auto-update-banner"]:has-text("reinstalado do zero")', { timeout: 60000 });
      assert.match(fs.readFileSync(path.join(current, 'BUILD.txt'), 'utf8'), /v9\.9\.9-amd/);
      assert.equal(fs.readFileSync(path.join(title, 'saves', 'blob'), 'utf8'), 'meu save', 'saves ficaram');
      assert.equal(fs.readFileSync(path.join(title, 'storage', 'profile'), 'utf8'), 'perfil', 'storage ficou');
      assert.ok(!fs.existsSync(path.join(title, 'settings.ini')), 'ajustes do F10 voltaram ao padrão');
      assert.ok(!fs.existsSync(path.join(current, 'controls.ini')), 'controles voltaram ao padrão');
      assert.ok(!fs.existsSync(path.join(current, 'cache')), 'sem o cache antigo');
      assert.match(fs.readFileSync(path.join(current, 'options.ini'), 'utf8'), /frame_rate = 60/, 'options.ini do pacote');
      const [copy] = fs.readdirSync(path.join(home, 'Larp backups'));
      assert.match(copy, /^Larp AMD v9\.9\.9 \(/, 'versão anterior guardada como cópia');
      assert.equal(fs.readFileSync(path.join(home, 'Larp backups', copy, 'controls.ini'), 'utf8'), 'meus controles');
      // O resto da data\ antiga (settings.ini) não estava na nova: a pasta antiga fica só com a data\.
      const old = fs.readdirSync(home).find(n => n.startsWith('Larp AMD (v9.9.9'));
      assert.ok(old, `pasta anterior com a data\\ antiga: ${fs.readdirSync(home)}`);
      assert.deepEqual(fs.readdirSync(path.join(home, old)), ['data']);
      assert.equal(fs.readFileSync(path.join(home, old, 'data', '7952987A', 'settings.ini'), 'utf8'), 'resolution = 1280x720\n');
      assert.deepEqual(errors, [], `erros no console: ${errors.join('\n')}`);
    } finally {
      await safeClose(app);
    }
  });

  test('larp.exe some logo depois da extração (antivírus): recusa, explica e não instala nada', { timeout: 90000 }, async () => {
    const name = 'larp-v9.9.9-amd-windows-amd-FULL.zip';
    const rel = releasesData.find(r => r.tag_name === 'v9.9.9');
    const a = rel.assets.find(x => x.name === name);
    const saved = { buf: files.get(name), digest: a.digest, size: a.size };
    const work = tempDir('noexe');
    makeFakeLarp(path.join(work, 'Larp'), { vendor: 'AMD', version: '9.9.9-amd' });
    fs.rmSync(path.join(work, 'Larp', 'bin', 'larp.exe'));
    const zip = path.join(work, 'x.zip');
    execFileSync(path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe'), ['-a', '-cf', zip, '-C', work, 'Larp']);
    const buf = fs.readFileSync(zip);
    files.set(name, buf);
    Object.assign(a, { digest: `sha256:${sha256(buf)}`, size: buf.length });
    const ud = prepared('noexe');
    const dest = tempDir('noexe-dest');
    const { app, page } = await launch(ud, { VICE_STATION_LARP_API: base, VICE_STATION_TEST_PICK_INSTALL_DIR: dest });
    try {
      await navigate(page, 'updates', 'Atualizações');
      await page.click('[data-testid="choose-install-dir"]');
      await page.click('[data-testid="start-install"]');
      const err = page.locator('[data-testid="install-result"]');
      await err.waitFor({ timeout: 60000 });
      assert.match(await err.innerText(), /quarentena/);
      assert.deepEqual(fs.readdirSync(dest), [], 'nada ficou na pasta');
    } finally {
      await safeClose(app);
      files.set(name, saved.buf);
      Object.assign(a, { digest: saved.digest, size: saved.size });
    }
  });

  test('integrada AMD + RTX: Atualizações pergunta qual build, indica a NVIDIA; trocar para AMD instala ao lado com os saves', { timeout: 220000 }, async () => {
    const ud = prepared('hybrid');
    const s = JSON.parse(fs.readFileSync(path.join(ud, 'settings.json'), 'utf8'));
    s.systemInfo.cpu = s.systemInfo.cpuName = 'AMD Ryzen 7 5800H with Radeon Graphics';
    s.systemInfo.gpuDetails = [
      { name: 'AMD Radeon(TM) Graphics', vendor: 'AMD', vramGB: 0.5, vramSource: 'registry', driver: '1', deviceId: 'PCI\\VEN_1002' },
      { name: 'NVIDIA GeForce RTX 3060 Laptop GPU', vendor: 'NVIDIA', vramGB: 6, vramSource: 'registry', driver: '1', deviceId: 'PCI\\VEN_10DE' },
    ];
    fs.writeFileSync(path.join(ud, 'settings.json'), JSON.stringify(s));
    const dest = tempDir('hybrid-dest');
    const { app, page, errors } = await launch(ud, { VICE_STATION_LARP_API: base, VICE_STATION_TEST_PICK_INSTALL_DIR: dest });
    try {
      await navigate(page, 'updates', 'Atualizações');
      await page.waitForSelector('[data-testid="build-choice"]');
      await page.waitForSelector('[data-testid="build-choice-NVIDIA"]:checked');
      assert.match(await page.locator('[data-testid="build-choice"] label:has([data-testid="build-choice-NVIDIA"])').innerText(), /Recomendada[\s\S]*RTX 3060/);
      assert.match(await page.locator('[data-testid="build-choice"] label:has([data-testid="build-choice-AMD"])').innerText(), /Vídeo integrado: AMD Radeon\(TM\) Graphics/);
      await page.waitForSelector('[data-testid="latest-version"]:has-text("v9.9.9")');
      // Instala a indicada (NVIDIA).
      await page.click('[data-testid="choose-install-dir"]');
      await page.click('[data-testid="start-install"]');
      await page.waitForSelector('[data-testid="installed-version"]:has-text("v9.9.9")', { timeout: 60000 });
      const nv = path.join(dest, 'Larp NVIDIA');
      assert.match(fs.readFileSync(path.join(nv, 'BUILD.txt'), 'utf8'), /NVIDIA/);
      fs.mkdirSync(path.join(nv, 'data', '7952987A', 'saves'), { recursive: true });
      fs.writeFileSync(path.join(nv, 'data', '7952987A', 'saves', 'blob'), 'meu save');
      // O usuário escolhe a AMD: o app avisa a diferença e instala a AMD numa pasta própria.
      await page.click('[data-testid="build-choice-AMD"]');
      await page.waitForSelector('[data-testid="update-status"]:has-text("instalada é NVIDIA; a escolhida é AMD")');
      assert.equal(readSettings(ud).larpBuildVendor, 'AMD');
      await page.waitForSelector('[data-testid="install-dir-hint"]:has-text("pasta própria")');
      // Com a máquina ocupada, a tela ainda pode estar trocando de estado: só clica no botão pronto e confere que começou.
      for (let i = 0; i < 3 && !fs.existsSync(path.join(dest, 'Larp AMD')); i++) {
        await page.click('[data-testid="start-install"]:not([disabled])');
        try {
          await page.waitForSelector('[data-testid="install-progress"], [data-testid="installed-version"]:has-text("v9.9.9-amd")', { timeout: 10000 });
          break;
        } catch {
          /* tenta de novo */
        }
      }
      // No CI (máquina lenta) a instalação ao lado passa de 60 s.
      await page.waitForSelector('[data-testid="installed-version"]:has-text("v9.9.9-amd")', { timeout: 120000 });
      const amd = path.join(dest, 'Larp AMD');
      assert.equal(readSettings(ud).larpDir, amd);
      assert.equal(fs.readFileSync(path.join(amd, 'data', '7952987A', 'saves', 'blob'), 'utf8'), 'meu save', 'saves vieram junto');
      assert.match(fs.readFileSync(path.join(nv, 'BUILD.txt'), 'utf8'), /NVIDIA/, 'a NVIDIA ficou como estava');
      assert.deepEqual(fs.readdirSync(dest).sort(), ['Larp AMD', 'Larp NVIDIA']);
      await page.waitForSelector('[data-testid="update-status"]:has-text("versão mais recente")');
      // Voltar à indicada grava null (segue a dedicada).
      await page.click('[data-testid="build-choice-NVIDIA"]');
      await page.waitForTimeout(300);
      assert.equal(readSettings(ud).larpBuildVendor, null);
      assert.deepEqual(errors, [], `erros no console: ${errors.join('\n')}`);
    } finally {
      await safeClose(app);
    }
  });

  test('uma placa só: sem a escolha de build', { timeout: 60000 }, async () => {
    const { app, page } = await launch(prepared('single'), { VICE_STATION_LARP_API: base });
    try {
      await navigate(page, 'updates', 'Atualizações');
      await page.waitForSelector('[data-testid="latest-version"]:has-text("v9.9.9")');
      assert.equal(await page.locator('[data-testid="build-choice"]').count(), 0);
    } finally {
      await safeClose(app);
    }
  });

  test('versão anterior: "Baixar esta versão" no histórico instala a v9.8.0 e segura as atualizações até liberar', { timeout: 150000 }, async () => {
    const ud = prepared('older');
    const home = tempDir('older-home');
    const current = makeFakeLarp(path.join(home, 'Larp AMD'), { vendor: 'AMD', version: '9.9.9-amd' });
    fs.mkdirSync(path.join(current, 'data', '7952987A', 'saves'), { recursive: true });
    fs.writeFileSync(path.join(current, 'data', '7952987A', 'saves', 'blob'), 'meu save');
    const s = JSON.parse(fs.readFileSync(path.join(ud, 'settings.json'), 'utf8'));
    // "Atualizar sozinho": sem a trava, a v9.9.9 voltaria na hora.
    fs.writeFileSync(path.join(ud, 'settings.json'), JSON.stringify({ ...s, larpDir: current, askBeforeUpdate: false, autoUpdateLarp: true }));
    const { app, page, errors } = await launch(ud, { VICE_STATION_LARP_API: base, VICE_STATION_LARP_AUTO_UPDATE_DELAY_MS: '300' });
    try {
      await navigate(page, 'updates', 'Atualizações');
      const item = page.locator('[data-testid="release-item"][data-tag="v9.8.0"]');
      await item.waitFor();
      // Espera o app ler a versão instalada (no CI, mais lento, a lista chega antes).
      await page.waitForSelector('[data-testid="installed-version"]:has-text("v9.9.9")', { timeout: 30000 });
      await page.locator('[data-testid="release-item"][data-tag="v9.9.9"] [data-testid="release-install"]').waitFor({ state: 'detached', timeout: 15000 });
      // A instalada não tem o botão.
      assert.equal(await page.locator('[data-testid="release-item"][data-tag="v9.9.9"] [data-testid="release-install"]').count(), 0);
      await item.locator('[data-testid="release-install"]').click();
      await item.locator('[data-testid="older-version-hint"]').waitFor();
      await item.locator('[data-testid="start-install"]:not([disabled])').click();
      await page.waitForSelector('[data-testid="installed-version"]:has-text("v9.8.0-amd")', { timeout: 60000 });
      assert.match(fs.readFileSync(path.join(current, 'BUILD.txt'), 'utf8'), /v9\.8\.0-amd/);
      assert.equal(fs.readFileSync(path.join(current, 'data', '7952987A', 'saves', 'blob'), 'utf8'), 'meu save');
      assert.match(fs.readdirSync(path.join(home, 'Larp backups'))[0], /^Larp AMD v9\.9\.9 \(/, 'a v9.9.9 virou cópia');
      assert.equal(readSettings(ud).larpHoldVersion, 'v9.8.0');
      await page.waitForSelector('[data-testid="larp-hold"]:has-text("v9.8.0")');
      // Nada de reinstalar a v9.9.9 nem perguntar.
      await page.waitForTimeout(3000);
      assert.match(fs.readFileSync(path.join(current, 'BUILD.txt'), 'utf8'), /v9\.8\.0-amd/, 'continua na v9.8.0');
      assert.equal(await page.locator('[data-testid="update-prompt"]').count(), 0);
      // Liberar: o modo "Atualizar sozinho" volta a valer.
      await page.click('[data-testid="larp-hold-release"]');
      await page.waitForSelector('[data-testid="installed-version"]:has-text("v9.9.9-amd")', { timeout: 60000 });
      assert.equal(readSettings(ud).larpHoldVersion, null);
      assert.equal(await page.locator('[data-testid="larp-hold"]').count(), 0);
      assert.deepEqual(errors, [], `erros no console: ${errors.join('\n')}`);
    } finally {
      await safeClose(app);
    }
  });

  test('download corrompido: SHA-256 recusado e nada é instalado', { timeout: 90000 }, async () => {
    const dir = prepared('corrupt');
    const target = tempDir('destino-corrupt');
    corrupt = true;
    const { app, page } = await launch(dir, { VICE_STATION_LARP_API: base, VICE_STATION_TEST_PICK_INSTALL_DIR: target });
    try {
      await navigate(page, 'updates', 'Atualizações');
      await page.click('[data-testid="choose-install-dir"]');
      await page.click('[data-testid="start-install"]');
      await page.waitForSelector('[data-testid="install-result"]', { timeout: 60000 });
      assert.match(await page.locator('[data-testid="install-result"]').innerText(), /SHA-256 não confere/);
      assert.deepEqual(fs.readdirSync(target), [], 'nenhum arquivo deixado na pasta');
      assert.equal(readSettings(dir).larpDir, null);
    } finally {
      corrupt = false;
      await safeClose(app);
    }
  });

  test('sem conexão: mostra os dados salvos da última consulta', { timeout: 90000 }, async () => {
    offline = true;
    const { app, page } = await launch(userData, env());
    try {
      await navigate(page, 'updates', 'Atualizações');
      await page.waitForSelector('text=/Sem conexão com o GitHub/');
      await page.waitForSelector('[data-testid="installed-version"]:has-text("v10.0.0-amd-rc.1")');
    } finally {
      offline = false;
      await safeClose(app);
    }
  });

  test('atualização do VIceStation: desativada fora do app instalado, com aviso claro', { timeout: 60000 }, async () => {
    const { app, page } = await launch(userData, env());
    try {
      // 2.1.0: a atualização do VIceStation fica em Atualizações, junto com a do jogo; não está mais em Configurações.
      await navigate(page, 'updates', 'Atualizações');
      await page.waitForSelector('[data-testid="app-update-status"]');
      assert.match(await page.locator('[data-testid="app-update-status"]').innerText(), /VIceStation-Setup\.exe/);
      assert.equal(await page.locator('[data-testid="check-app-update"]').isDisabled(), true);
      await page.waitForSelector('[data-testid="update-tile-app-status"]:has-text("Atualização manual")');
      await page.waitForSelector('[data-testid="update-tile-game-status"]');
      // "Procurar atualizações" do topo confere o jogo; o app, fora do instalador, não é consultado.
      await page.click('[data-testid="check-all-updates"]');
      await page.waitForSelector('[data-testid="check-all-updates"]:not([disabled])');
      await navigate(page, 'settings', 'Configurações');
      assert.equal(await page.locator('[data-testid="app-update-card"]').count(), 0);
    } finally {
      await safeClose(app);
    }
  });
});

describe('Vários ports lado a lado', { timeout: 240000 }, () => {
  const { outsidePorts } = createRequire(import.meta.url)(path.join(ROOT, 'build', 'electron', 'installed-ports.js'));
  const write = (f, data) => {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, data);
  };
  /** Port em uso (Suspect) em `port1`; com `older`, um LARP City parado em `port2`. */
  function seed(older) {
    const parent = tempDir('lado');
    const one = path.join(parent, 'port1');
    const two = path.join(parent, 'port2');
    write(path.join(one, 'suspect-classic.exe'), Buffer.alloc(4096, 7));
    write(path.join(one, 'suspect.toml'), '[graphics]\n');
    write(path.join(one, 'BUILD.txt'), 'Suspect v1.0.0\n');
    write(path.join(one, 'data', '7952987A', 'saves', 'slot', 'SARC0000'), 'meu save');
    if (older) makeFakeLarp(two, { version: '9.8.0-amd' });
    const ud = prepared('lado-ud');
    const s = readSettings(ud);
    write(path.join(ud, 'settings.json'), JSON.stringify({ ...s, larpDir: one, larpPort: 'suspect', editionsAsked: true, guideSeen: true }));
    return { parent, one, two, ud };
  }

  test('a pasta de um port nunca serve para outro', () => {
    const { parent, one } = seed(false);
    assert.equal(outsidePorts(one), parent);
    assert.equal(outsidePorts(path.join(one, 'data', 'x')), parent);
    assert.equal(outsidePorts(parent), parent);
  });

  test('sobra de instalação interrompida: sai ao abrir; save sem cópia vira backup, e o resto da pasta não é tocado', { timeout: 60000 }, async () => {
    const { parent, one, ud } = seed(false);
    const same = path.join(parent, '.vice-station-download-1798629880562');
    write(path.join(same, 'extract', 'data', '7952987A', 'saves', 'slot', 'SARC0000'), 'meu save');
    const only = path.join(parent, '.vice-station-download-1798629880999');
    write(path.join(only, 'extract', 'Pacote', 'data', '7952987A', 'saves', 'slot', 'SARC0000'), 'só aqui');
    write(path.join(one, 'data', '.vicestation-import-1798629880000', 'x'), 'x');
    const mine = path.join(parent, '.vice-station-download-fotos');
    write(path.join(mine, 'a.txt'), 'do usuário');
    const { app, page, errors } = await launch(ud, { VICE_STATION_LARP_API: base });
    try {
      await page.waitForSelector('[data-testid="overview"]');
      for (let i = 0; i < 60 && (fs.existsSync(same) || fs.existsSync(only)); i++) await page.waitForTimeout(250);
      assert.deepEqual(fs.readdirSync(parent).sort(), ['.vice-station-download-fotos', 'port1']);
      assert.ok(!fs.existsSync(path.join(one, 'data', '.vicestation-import-1798629880000')));
      assert.equal(fs.readFileSync(path.join(one, 'data', '7952987A', 'saves', 'slot', 'SARC0000'), 'utf8'), 'meu save');
      const zips = fs.readdirSync(path.join(ud, 'backups'), { recursive: true }).map(String).filter(f => f.endsWith('.zip'));
      assert.equal(zips.length, 1, 'só o save que não existia em nenhum port');
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });

  test('Atualizações › Instalar outro port: escolher a pasta do port atual instala ao lado, e não dentro', { timeout: 100000 }, async () => {
    const { parent, one, ud } = seed(false);
    const { app, page, errors } = await launch(ud, { VICE_STATION_LARP_API: base, VICE_STATION_TEST_PICK_INSTALL_DIR: path.join(one, 'data') });
    page.setDefaultTimeout(15000);
    try {
      await navigate(page, 'updates', 'Atualizações');
      await page.click('[data-testid="updates-page"] [data-testid="ports-add"]');
      await page.click('[data-testid="installer-larpcity"]');
      const wanted = path.join(parent, 'Larp AMD');
      const target = '[data-testid="port-installer"] [data-testid="install-target"]';
      await page.waitForFunction(([s, w]) => document.querySelector(s)?.textContent === w, [target, wanted]);
      await page.click('[data-testid="port-installer"] [data-testid="choose-install-dir"]');
      await page.waitForSelector('[data-testid="port-installer"] [data-testid="install-dir-hint"]:has-text("fica na pasta dele")');
      assert.equal(await page.textContent(target), wanted);
      assert.equal(await page.locator('[data-testid="port-keep"] [data-testid="port-replace"]').count(), 1, 'manter ou substituir o atual');
      await page.click('[data-testid="port-installer"] [data-testid="start-install"]');
      await page.waitForSelector('[data-testid="installer-done"]', { timeout: 60000 });
      assert.equal(readSettings(ud).larpDir, wanted);
      assert.ok(fs.existsSync(path.join(one, 'suspect-classic.exe')));
      assert.deepEqual(fs.readdirSync(parent).sort(), ['Larp AMD', 'port1']);
      assert.ok(!fs.readdirSync(one, { recursive: true }).some(f => /BUILD\.txt$/.test(String(f)) && String(f) !== 'BUILD.txt'), 'nada instalado dentro do port1');
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });

  test('atualiza na própria pasta um port que não está em uso, e desinstala o que está', { timeout: 100000 }, async () => {
    const { parent, one, two, ud } = seed(true);
    const trash = tempDir('lixeira');
    const { app, page, errors } = await launch(ud, { VICE_STATION_LARP_API: base, VICE_STATION_TEST_TRASH: trash });
    page.setDefaultTimeout(15000);
    try {
      await navigate(page, 'updates', 'Atualizações');
      await page.click('[data-testid="check-all-updates"]');
      await navigate(page, 'overview', 'Visão geral');
      await navigate(page, 'updates', 'Atualizações');
      await page.click('[data-testid="installed-port"][data-port="larpcity"] [data-testid="port-update-go"]');
      await page.waitForFunction(w => document.querySelector('[data-testid="port-installer"] [data-testid="install-target"]')?.textContent === w, two);
      await page.click('[data-testid="port-installer"] [data-testid="start-install"]');
      await page.waitForSelector('[data-testid="installer-done"]', { timeout: 60000 });
      assert.match(fs.readFileSync(path.join(two, 'BUILD.txt'), 'utf8'), /9\.9\.9/);
      assert.equal(readSettings(ud).larpDir, one, 'o port em uso continua o mesmo');
      assert.ok(!fs.existsSync(path.join(parent, 'Larp AMD')));
      await page.click('[data-testid="port-installer-close"]');

      await autoConfirm(page);
      await page.click('[data-testid="port-remove-current"]');
      await page.waitForSelector('[data-testid="installed-port"][data-port="larpcity"][data-current="1"]');
      assert.equal(readSettings(ud).larpDir, two);
      assert.ok(!fs.existsSync(one) && fs.existsSync(path.join(trash, 'port1')));
      assert.equal(fs.readFileSync(path.join(two, 'data', '7952987A', 'saves', 'slot', 'SARC0000'), 'utf8'), 'meu save', 'o save foi para o outro port');

      // O último: fica sem port, e a tela oferece instalar de novo.
      await page.click('[data-testid="port-remove-current"]');
      await page.waitForSelector('[data-testid="installed-ports"]', { state: 'detached' });
      assert.equal(readSettings(ud).larpDir, null);
      await page.waitForSelector('[data-testid="installed-version"]:has-text("Não instalado")');
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });
});
