/**
 * Preparo dos shaders antes do jogo, "Deixar pronto para este PC" e as verificações de desempenho (4.0.0).
 * Os motores são programas de mentira, compilados aqui: escrevem o mesmo andamento e anotam cada chamada em chamadas.txt.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { ROOT, cleanup, launch, makeFakeVodka, navigate, readSettings, safeClose, tempDir } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const prep = require(path.join(ROOT, 'build/electron/shader-prep.js'));
const { pcChecks } = require(path.join(ROOT, 'build/electron/pc-checks.js'));
const vodka = require(path.join(ROOT, 'build/electron/vodka.js'));
const { VODKA_OPTIONS_INI } = require(path.join(ROOT, 'build/electron/larp.js'));

const CSC = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe');
const CARD = { vendor: 'AMD', name: 'AMD Radeon RX 9070 XT', vramGB: 16, driver: '32.0.1' };
let engine;
before(() => {
  const dir = tempDir('motor');
  const src = path.join(dir, 'm.cs');
  engine = path.join(dir, 'm.exe');
  // VS_LENTO: o preparo demora, para dar tempo de cancelar. VS_FALHA: termina com erro.
  fs.writeFileSync(src, `using System;using System.IO;using System.Threading;using System.Runtime.InteropServices;class M{
    // A janela de espera do motor nativo: a mesma classe, o Enter para seguir e o fechar para desistir.
    delegate IntPtr Proc(IntPtr w,uint m,IntPtr a,IntPtr b);
    [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]struct WC{public uint style;public Proc proc;public int a,b;public IntPtr inst,icon,cur,bg;public string menu,name;}
    [StructLayout(LayoutKind.Sequential)]struct MSG{public IntPtr w;public uint m;public IntPtr a,b;public uint t;public int x,y;}
    [DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern ushort RegisterClassW(ref WC c);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern IntPtr CreateWindowExW(uint e,string c,string n,uint s,int x,int y,int w,int h,IntPtr p,IntPtr m,IntPtr i,IntPtr l);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern IntPtr DefWindowProcW(IntPtr w,uint m,IntPtr a,IntPtr b);
    [DllImport("user32.dll")]static extern int GetMessageW(out MSG m,IntPtr w,uint a,uint b);
    [DllImport("user32.dll")]static extern IntPtr DispatchMessageW(ref MSG m);
    [DllImport("user32.dll")]static extern bool IsWindowVisible(IntPtr w);
    [DllImport("user32.dll")]static extern bool ShowWindowAsync(IntPtr w,int c);
    static Proc keep=(w,m,a,b)=>{if(m==0x100&&(int)a==13){wish=1;return IntPtr.Zero;}if(m==0x10){wish=2;return IntPtr.Zero;}return DefWindowProcW(w,m,a,b);};
    static volatile int wish;static IntPtr win;
    static void Window(){wish=0;if(win!=IntPtr.Zero){ShowWindowAsync(win,5);return;}var up=new ManualResetEvent(false);var t=new Thread(()=>{var c=new WC{proc=keep,name="hustler-waiting"};RegisterClassW(ref c);
      win=CreateWindowExW(0,"hustler-waiting","Grand Theft Auto VI",0x90000000,60,60,240,90,IntPtr.Zero,IntPtr.Zero,IntPtr.Zero,IntPtr.Zero);up.Set();MSG m;while(GetMessageW(out m,IntPtr.Zero,0,0)>0)DispatchMessageW(ref m);});t.IsBackground=true;t.Start();up.WaitOne();}
    static int Native(string root){
      string pc=Path.Combine(root,"cache","native","cache","pipelines","pc");Directory.CreateDirectory(pc);
      if(!File.Exists(Path.Combine(pc,"collected.txt"))){
        Console.Error.WriteLine("INFO collect: PC renderer: nobody knows yet what the engine creates here: the game opens once to say so");
        Window();while(wish==0)Thread.Sleep(30);if(wish==2)return 0;
        File.AppendAllText(Path.Combine(root,"chamadas.txt"),"lista\\n");
        Console.Error.WriteLine("INFO hustler_pc::start: this version: d137");Thread.Sleep(1500);
        Console.Error.WriteLine("INFO hustler_pc::start: everything is in place; the game begins");Thread.Sleep(500);
        File.WriteAllText(Path.Combine(pc,"collected.txt"),"x");Console.Error.WriteLine("INFO collect: PC renderer: the engine has said what it creates");}
      if(!File.Exists(Path.Combine(pc,"ready-1.learned.bin"))){
        Console.Error.WriteLine("INFO prepare: PC renderer: 96100 of the engine's pipelines are not finished for this driver");
        Window();bool seen=false;int n=File.Exists(Path.Combine(root,"VS_LENTO"))?100:16;
        for(int i=1;i<=n&&wish==0;i++){Thread.Sleep(300);seen=IsWindowVisible(win);Console.Error.WriteLine("INFO prepare: PC renderer: compiling before play: "+i+" of 96100 compiled in 0.2 minutes, 1 % of the work ("+i*100+" ms on 14 threads, "+(n-i)*100+" to go; 10 expected for all)");}
        File.AppendAllText(Path.Combine(root,"chamadas.txt"),seen?"visivel\\n":"escondida\\n");
        if(wish==2)return 0;
        if(wish==1)Console.Error.WriteLine("INFO prepare: PC renderer: 336 of 96100 pipelines (1 % of the work) are compiled before play, 0.1 minutes; the next start goes on there");
        else{File.WriteAllText(Path.Combine(pc,"ready-1.learned.bin"),"x");Console.Error.WriteLine("INFO prepare: PC renderer: everything is compiled before play: 96100 pipelines, 0.1 minutes");}
        Thread.Sleep(1500);}
      Console.Error.WriteLine("INFO hustler_pc::start: everything is in place; the game begins");Thread.Sleep(900);
      File.AppendAllText(Path.Combine(root,"chamadas.txt"),"jogo\\n");Thread.Sleep(6000);return 0;}
    static int Main(string[] a){
    string root=Environment.GetEnvironmentVariable("LARP_CACHE_DIR");root=root==null?Directory.GetCurrentDirectory():Path.GetDirectoryName(root);
    File.AppendAllText(Path.Combine(root,"chamadas.txt"),a[0]+" "+string.Join(" ",a)+"\\n");
    if(a[0]=="prepare-shaders"||a[0]=="prepare"){
      if(File.Exists(Path.Combine(root,"VS_FALHA"))){Console.WriteLine("sem espaco");return 3;}
      int ms=File.Exists(Path.Combine(root,"VS_LENTO"))?400:40;
      for(int i=0;i<=50;i++){Console.WriteLine("PROGRESS "+i+"/50");Thread.Sleep(ms);}
      if(a[0]=="prepare"){string n=Path.Combine(root,"cache","native");Directory.CreateDirectory(n);File.WriteAllText(Path.Combine(n,"current"),"x");}
      else Console.WriteLine("prepared     50/50 shaders");
      return 0;}
    if(a[0]=="play"){if(File.Exists(Path.Combine(root,"VS_REFAZ"))){Console.WriteLine("Settings changed. Preparing now.");for(int i=0;i<=30;i++){Console.WriteLine("PROGRESS "+i+"/30");Thread.Sleep(100);}}Console.WriteLine("Starting the game.");return Native(root);}
    if(a[0]=="run"){Thread.Sleep(7000);return 0;}
    return 0;}}`);
  execFileSync(CSC, ['/nologo', `/out:${engine}`, src]);
});
after(cleanup);

function install(renderer) {
  const dir = makeFakeVodka(path.join(tempDir('prep'), 'Vodka Continued AMD'), { version: '1.1.5' });
  fs.copyFileSync(engine, path.join(dir, 'vodka-continued.exe'));
  fs.mkdirSync(path.join(dir, 'native'));
  fs.copyFileSync(engine, path.join(dir, 'native', 'vodka-native.exe'));
  fs.writeFileSync(path.join(dir, 'launcher-config.json'), JSON.stringify({ launch: { renderer } }));
  fs.writeFileSync(path.join(dir, 'options.ini'), VODKA_OPTIONS_INI);
  const game = tempDir('prep-game');
  fs.writeFileSync(path.join(game, 'game_scarlett_master.exe'), 'MZ');
  fs.writeFileSync(path.join(game, 'appdata0.rpf'), 'x');
  return { dir, game };
}
const calls = dir => (fs.existsSync(path.join(dir, 'chamadas.txt')) ? fs.readFileSync(path.join(dir, 'chamadas.txt'), 'utf8') : '').split('\n').map(l => l.split(' ')[0]).filter(c => c && c !== 'nvprofile');

async function open(renderer, extra = {}) {
  const { dir, game } = install(renderer);
  const ud = tempDir('prep-ud');
  const seen = Object.fromEntries(['port', 'vodkaRdna', 'clancy', 'bogdy', 'lmb', 'suspect', 'tequila', 'mandy', 'darner'].map(p => [`${p}PromptSeen`, true]));
  fs.writeFileSync(path.join(ud, 'settings.json'), JSON.stringify({
    schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: process.env.VS_THEME ?? 'dark', palette: 'vice-city', legacyImported: true, larpDir: dir, larpPort: 'vodka-rdna', gameExePath: path.join(game, 'game_scarlett_master.exe'),
    profile: 'series-x', minimizeOnLaunch: false, viceMenu: false, achievementOverlay: false, autoBackupBeforeLaunch: false, preferDedicatedGpu: false, ...seen, guideSeen: true, starPrompt: 'done', editionsAsked: true,
    onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '1.0.0' },
    systemInfo: { os: 'Windows 11', cpu: 'x', cpuName: 'x', physicalCores: 8, logicalCores: 16, ram: '32 GB', ramGB: 32, gpu: CARD.name, gpuDetails: [CARD], detectedAt: '2026-12-09T00:00:00Z' }, ...extra,
  }));
  const s = await launch(ud, {
    VICE_STATION_LARP_API: 'http://127.0.0.1:9', VICE_STATION_TEST_GAME_PROCESSES: 'vs-prep-teste.exe', VICE_STATION_TEST_DISPLAY: '2560x1440',
    VICE_STATION_TEST_PC_FACTS: JSON.stringify({ power: 'GUID: a1841308-3541-4fab-bc81-f71556f20b4a  (Economia)', gameMode: 1, hz: 60, maxHz: 144, disks: { N: 'SSD' }, ram: [{ speed: 3200, now: 3200, type: 26 }, { speed: 3200, now: 3200, type: 26 }] }),
  });
  return { ...s, dir, game, ud };
}
const shot = (page, name) => (process.env.VS_CAP ? page.screenshot({ path: path.join(process.env.VS_CAP, `${name}-${process.env.VS_THEME ?? 'dark'}.png`) }) : null);

describe('preparo dos shaders', () => {
  test('andamento: as linhas dos ports, com e sem etapas', () => {
    assert.deepEqual(prep.prepProgress('PROGRESS 64/128'), { step: 1, steps: 1, done: 0.5 });
    assert.deepEqual(prep.prepProgress("PROGRESS 5/10 Converting the game's shaders (step 1 of 2), 50 %"), { step: 1, steps: 2, done: 0.5 });
    assert.equal(prep.prepProgress('PROGRESS 0/0'), null);
    assert.equal(prep.prepProgress('programs 3 translated'), null);
  });

  test('comandos do Vodka Continued e quando o preparo deixa de valer', () => {
    const { dir, game } = install('legacy');
    const cmd = (nv = false) => prep.prepCommand(dir, game, 'series-s', vodka.vodkaCommand(dir, game, 'series-s', {}, true, [], nv ? { vendor: 'NVIDIA', name: 'NVIDIA GeForce RTX 4070' } : CARD));
    assert.deepEqual(cmd().args, ['prepare-shaders', game, '--console', 'series-s', '--pipelines']);
    assert.equal(cmd().env.LARP_CACHE_DIR, path.join(dir, 'cache'));
    const a = prep.prepStamp(dir, game, 'series-x', CARD);
    assert.notEqual(prep.prepStamp(dir, game, 'series-x', { ...CARD, driver: '33' }), a, 'driver novo');
    assert.notEqual(prep.prepStamp(dir, game, 'series-s', CARD), a, 'outro console');
    fs.writeFileSync(path.join(dir, 'launcher-config.json'), JSON.stringify({ launch: { renderer: 'native' } }));
    assert.deepEqual(cmd().args, ['prepare', game, '--hosted']);
    assert.deepEqual(cmd(true).args, ['prepare', game, '--hosted', '--nvidia']);
    assert.equal(cmd().exe, path.join(dir, 'native', 'vodka-native.exe'));
    assert.equal(prep.shadersReady(dir, game, 'series-x', CARD), false);
    fs.mkdirSync(path.join(dir, 'cache', 'native'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'cache', 'native', 'current'), 'x');
    assert.equal(prep.shadersReady(dir, game, 'series-x', CARD), true, 'preparado pelo launcher do port');
  });

  test('Legacy: o jogo só abre no fim; da segunda vez, abre direto; cancelar não abre; pular abre', { timeout: 150000 }, async () => {
    const s = await open('legacy');
    try {
      fs.writeFileSync(path.join(s.dir, 'VS_LENTO'), '');
      await s.page.click('[data-testid="play"]');
      await s.page.waitForSelector('[data-testid="prep-screen"]', { timeout: 60000 });
      await s.page.waitForFunction(() => parseInt(document.querySelector('[data-testid="prep-pct"]')?.textContent ?? '') >= 4, null, { timeout: 20000 });
      await shot(s.page, 'prep');
      assert.deepEqual(calls(s.dir), ['prepare-shaders'], 'o jogo ainda não abriu');
      // Esconder e trazer de volta.
      await s.page.click('[data-testid="prep-hide"]');
      await s.page.waitForSelector('[data-testid="prep-screen"]', { state: 'detached' });
      await s.page.click('[data-testid="preparing-show"]');
      await s.page.click('[data-testid="prep-cancel"]');
      await s.page.waitForSelector('[data-testid="launch-result"]:has-text("Preparo cancelado")');
      assert.deepEqual(calls(s.dir), ['prepare-shaders'], 'cancelado: nada abriu');

      fs.rmSync(path.join(s.dir, 'VS_LENTO'));
      await s.page.click('[data-testid="play"]');
      await s.page.waitForSelector('[data-testid="launch-result"]:has-text("Jogo iniciado")', { timeout: 40000 });
      assert.deepEqual(calls(s.dir), ['prepare-shaders', 'prepare-shaders', 'run']);
      await s.page.waitForSelector('[data-testid="play"]:not([disabled])', { timeout: 30000 });
      await s.page.click('[data-testid="play"]');
      await s.page.waitForSelector('[data-testid="launch-result"]:has-text("Jogo iniciado")', { timeout: 30000 });
      assert.deepEqual(calls(s.dir).slice(3), ['run'], 'já prontos');
      await s.page.waitForSelector('[data-testid="play"]:not([disabled])', { timeout: 30000 });

      // Cache limpo: prepara de novo, e pular abre o jogo na hora.
      fs.rmSync(path.join(s.dir, 'cache'), { recursive: true });
      fs.writeFileSync(path.join(s.dir, 'VS_LENTO'), '');
      await s.page.click('[data-testid="play"]');
      await s.page.click('[data-testid="prep-skip"]', { timeout: 40000 });
      await s.page.waitForSelector('[data-testid="launch-result"]:has-text("Preparo pulado")', { timeout: 30000 });
      assert.deepEqual(calls(s.dir).slice(4), ['prepare-shaders', 'run']);
      assert.deepEqual(s.errors, []);
    } finally {
      await safeClose(s.app);
    }
  });

  test('preparar agora, pelo Diagnóstico; uma falha não impede de jogar; desligado, abre direto', { timeout: 150000 }, async () => {
    const s = await open('legacy');
    try {
      await s.page.waitForSelector('[data-testid="tune-note"]');
      await shot(s.page, 'nota');
      await s.page.click('[data-testid="tune-note-open"]');
      await s.page.waitForSelector('[data-testid="tune-shaders"][data-ok="false"]');
      await s.page.waitForSelector('[data-testid="ts-check-power-plan"][data-status="warn"]', { timeout: 40000 });
      await s.page.waitForSelector('[data-testid="ts-check-refresh-rate"]:has-text("144 Hz")');
      await shot(s.page, 'pronto');

      // Gráficos recomendados: aplicar e desfazer.
      const ini = () => { const f = path.join(s.dir, 'data', '7952987A', 'settings.ini'); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''; };
      const old = ini();
      await s.page.click('[data-testid="tune-graphics-more"] > summary');
      await shot(s.page, 'graficos');
      await s.page.click('[data-testid="rec-apply"]');
      await s.page.waitForSelector('[data-testid="rec-result"]');
      assert.match(await s.page.locator('[data-testid="rec-result"]').getAttribute('class'), /ok/, await s.page.locator('[data-testid="rec-result"]').textContent());
      await s.page.waitForSelector('[data-testid="tune-graphics"][data-ok="true"]', { timeout: 5000 });
      await s.page.click('[data-testid="rec-undo"]');
      await s.page.waitForSelector('[data-testid="tune-graphics"][data-ok="false"]');
      assert.equal(ini(), old, 'os ajustes de antes voltaram');

      await s.page.click('[data-testid="tune-prepare"]');
      await s.page.waitForSelector('[data-testid="prep-screen"]', { timeout: 40000 });
      assert.equal(await s.page.locator('[data-testid="prep-skip"]').count(), 0, 'sem jogo a abrir, nada a pular');
      await s.page.waitForSelector('[data-testid="tune-shaders"][data-ok="true"]', { timeout: 30000 });
      assert.deepEqual(calls(s.dir), ['prepare-shaders'], 'só preparou');

      // Falhou: avisa e abre o jogo.
      fs.rmSync(path.join(s.dir, 'cache'), { recursive: true });
      fs.writeFileSync(path.join(s.dir, 'VS_FALHA'), '');
      await navigate(s.page, 'overview', 'Visão geral');
      await s.page.click('[data-testid="play"]');
      await s.page.waitForSelector('[data-testid="launch-result"]:has-text("sem espaco")', { timeout: 40000 });
      assert.deepEqual(calls(s.dir).slice(1), ['prepare-shaders', 'run']);
      await s.page.waitForSelector('[data-testid="play"]:not([disabled])', { timeout: 30000 });

      await navigate(s.page, 'troubleshoot', 'Diagnóstico');
      await s.page.click('[data-testid="tune-prepare-auto"]');
      await s.page.waitForFunction(() => !document.querySelector('[data-testid="tune-prepare-auto"]')?.checked);
      await navigate(s.page, 'overview', 'Visão geral');
      await s.page.click('[data-testid="play"]');
      await s.page.waitForSelector('[data-testid="launch-result"]:has-text("Jogo iniciado")', { timeout: 40000 });
      assert.deepEqual(calls(s.dir).slice(3), ['run']);
      assert.equal(readSettings(s.ud).prepareShaders, false);
      await s.page.waitForSelector('[data-testid="tune-note-hide"]', { timeout: 30000 });
      await s.page.click('[data-testid="tune-note-hide"]');
      await s.page.waitForSelector('[data-testid="tune-note"]', { state: 'detached' });
      assert.deepEqual(s.errors, []);
    } finally {
      await safeClose(s.app);
    }
  });

  test('Nativo: o preparo inteiro no VIceStation, com a janela do motor escondida', { timeout: 150000 }, async () => {
    const s = await open('native');
    try {
      const until = async (what, ms = 25000) => { for (const end = Date.now() + ms; Date.now() < end && !calls(s.dir).includes(what); ) await new Promise(r => setTimeout(r, 100)); assert.ok(calls(s.dir).includes(what), `${what}: ${calls(s.dir)}`); };
      // Preparar agora: tradução, o jogo abre uma vez para listar, compilação, e fecha sem jogar.
      await navigate(s.page, 'troubleshoot', 'Diagnóstico');
      await s.page.click('[data-testid="tune-prepare"]');
      await s.page.waitForSelector('[data-testid="prep-screen"]:has-text("etapa 1 de 3")', { timeout: 40000 });
      await s.page.waitForSelector('[data-testid="prep-open"]', { timeout: 30000 });
      assert.match(await s.page.locator('[data-testid="prep-screen"]').textContent(), /etapa 2 de 3/);
      await shot(s.page, 'abrir-uma-vez');
      assert.deepEqual(calls(s.dir), ['prepare', 'play'], 'a lista só começa quando o jogador manda');
      await s.page.click('[data-testid="prep-open"]');
      await until('lista');
      await s.page.waitForSelector('[data-testid="prep-screen"]', { state: 'detached' });
      await s.page.waitForSelector('[data-testid="prep-screen"]:has-text("etapa 3 de 3")', { timeout: 15000 });
      await s.page.waitForFunction(() => parseInt(document.querySelector('[data-testid="prep-pct"]')?.textContent ?? '') >= 20, null, { timeout: 15000 });
      assert.equal(await s.page.locator('[data-testid="prep-skip"]').count(), 0);
      await s.page.waitForSelector('[data-testid="tune-shaders"][data-ok="true"]', { timeout: 30000 });
      await s.page.waitForSelector('[data-testid="tune-result"].ok:has-text("prontos")');
      await new Promise(r => setTimeout(r, 1500));
      assert.deepEqual(calls(s.dir), ['prepare', 'play', 'lista', 'escondida'], 'o jogo não chegou a abrir');

      // Já pronto: joga direto.
      await navigate(s.page, 'overview', 'Visão geral');
      await s.page.click('[data-testid="play"]');
      await until('jogo');
      assert.deepEqual(calls(s.dir).slice(4), ['play', 'jogo']);
      await s.page.waitForSelector('[data-testid="play"]:not([disabled])', { timeout: 30000 });

      // Driver novo: só a compilação, com pular (o Enter na janela do motor) e o jogo em seguida.
      fs.rmSync(path.join(s.dir, 'cache', 'native', 'cache', 'pipelines', 'pc', 'ready-1.learned.bin'));
      fs.writeFileSync(path.join(s.dir, 'VS_LENTO'), '');
      await s.page.click('[data-testid="play"]');
      await s.page.click('[data-testid="prep-skip"]', { timeout: 40000 });
      await s.page.waitForSelector('[data-testid="prep-screen"]', { state: 'detached', timeout: 15000 });
      for (const end = Date.now() + 15000; Date.now() < end && calls(s.dir).filter(c => c === 'jogo').length < 2; ) await new Promise(r => setTimeout(r, 100));
      assert.equal(calls(s.dir).at(-1), 'jogo');
      await s.page.waitForSelector('[data-testid="play"]:not([disabled])', { timeout: 30000 });

      // Cancelar fecha o motor, e nada abre.
      const n = calls(s.dir).length;
      await s.page.click('[data-testid="play"]');
      await s.page.click('[data-testid="prep-cancel"]', { timeout: 40000 });
      await s.page.waitForSelector('[data-testid="play"]:not([disabled])', { timeout: 40000 });
      assert.ok(!calls(s.dir).slice(n).includes('jogo'), calls(s.dir).join());
      assert.deepEqual(s.errors, []);
    } finally {
      await safeClose(s.app);
    }
  });

  test('Nativo: se o motor refizer a tradução ao abrir, a tela fica até o jogo aparecer', { timeout: 90000 }, async () => {
    const s = await open('native');
    try {
      const pc = path.join(s.dir, 'cache', 'native', 'cache', 'pipelines', 'pc');
      fs.mkdirSync(pc, { recursive: true });
      for (const f of ['collected.txt', 'ready-1.learned.bin']) fs.writeFileSync(path.join(pc, f), 'x');
      fs.writeFileSync(path.join(s.dir, 'cache', 'native', 'current'), 'x');
      fs.writeFileSync(path.join(s.dir, 'VS_REFAZ'), '');
      await s.page.click('[data-testid="play"]');
      await s.page.waitForSelector('[data-testid="prep-screen"]', { timeout: 40000 });
      await s.page.waitForSelector('[data-testid="prep-screen"]', { state: 'detached', timeout: 15000 });
      await s.page.waitForSelector('[data-testid="stop"]');
      assert.deepEqual(s.errors, []);
    } finally {
      await safeClose(s.app);
    }
  });
});

describe('desempenho do PC', () => {
  const by = facts => Object.fromEntries(pcChecks(facts).map(c => [c.id, c]));
  test('só acusa o que tem certeza', () => {
    assert.deepEqual(pcChecks({}), []);
    const good = by({ power: 'GUID: b5b05828-1c9e-4c6d-a09c-2af9a76e50d0  (Desempenho Máximo)', gameMode: null, hz: 143, maxHz: 144, disks: { C: 'SSD', N: 'SSD' }, ram: [{ speed: 3200, now: 3200, type: 26 }, { speed: 3200, now: 3200, type: 26 }] });
    assert.deepEqual(Object.values(good).map(c => c.status), ['ok', 'ok', 'ok', 'ok', 'ok']);
    assert.match(good['power-plan'].detail, /Desempenho Máximo/);
    assert.equal(by({ disks: { N: 'Unspecified' } })['game-disk'], undefined);
  });
  test('o que tira desempenho, com a correção', () => {
    const bad = by({ power: 'a1841308-3541-4fab-bc81-f71556f20b4a', gameMode: 0, hz: 60, maxHz: 165, disks: { N: 'HDD' }, onBattery: true, ram: [{ speed: 6000, now: 4800, type: 34 }] });
    assert.deepEqual(Object.keys(bad).sort(), ['battery', 'game-disk', 'game-mode', 'power-plan', 'ram-speed', 'refresh-rate']);
    assert.ok(Object.values(bad).every(c => c.status === 'warn'));
    assert.match(bad['ram-speed'].detail, /4800.*6000.*Só um pente/);
    assert.equal(by({ ram: [{ speed: 2666, now: 2666, type: 26 }, { speed: 2666, now: 2666, type: 26 }] })['ram-speed'].status, 'info');
  });
});
