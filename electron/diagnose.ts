/**
 * Diagnóstico de quando o jogo fecha com erro, a partir do guia de erros comuns do LARP City
 * (crashes.txt do usuário, baseado no README/troubleshooting oficial):
 *
 *   -2005270523  0x887A0005  GPU "Device Removed" (após o carregamento / placas de 8–12 GB)
 *   -1073741819  0xC0000005  falha no amdxc64.dll ao compilar shaders (AMD RX 9060 XT / 9070 / 9070 XT)
 *   -1073740791  0xC0000409  "WaterTarget: no host copy": GPU errada ou sem VRAM
 *   -2147483645  0x80000003  +0x3e42541 → ttdb_graphics.ttpf ausente; +0x247af2d → resolução personalizada
 *   play.log "no replacement shaders" → larp.exe fora do pacote completo
 *
 * O diagnóstico só lê arquivos. As correções são ações separadas, sempre pedidas pelo usuário.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import type { Diagnosis, DiagnosisAction, GpuDetails, LarpVariant, Profile, TroubleshootCheck } from '../shared/types';
import { parseSettings, settingsFile } from './game-settings';
import { larpPaths, parseOptions } from './larp';
import { titleDir } from './saves';

const execFileAsync = promisify(execFile);

export const CODES = {
  deviceRemoved: -2005270523,
  accessViolation: -1073741819,
  stackOverrun: -1073740791,
  breakpoint: -2147483645,
} as const;

export const TTDB_SIZE = 34_411_776;

export interface LastSession {
  code: number | null;
  at: string;
  durationSec: number;
  larpDir: string;
}

/** Códigos do Windows chegam como inteiro sem sinal (DWORD); o guia usa a forma com sinal. */
export function signedCode(code: number | null): number | null {
  if (code === null) return null;
  return code > 0x7fffffff ? code - 0x100000000 : code;
}

export function hex(code: number | null): string | null {
  if (code === null) return null;
  return '0x' + (code < 0 ? code + 0x100000000 : code).toString(16).toUpperCase().padStart(8, '0');
}

function tail(file: string, bytes = 256 * 1024): string {
  try {
    const fd = fs.openSync(file, 'r');
    try {
      const size = fs.fstatSync(fd).size;
      const len = Math.min(size, bytes);
      const buf = Buffer.alloc(len);
      fs.readSync(fd, buf, 0, len, size - len);
      return buf.toString('utf8');
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    return '';
  }
}

/** crashes.log só conta se foi escrito durante a sessão (o arquivo acumula falhas antigas). */
function sessionCrashes(larpDir: string, session: LastSession): string {
  const file = path.join(titleDir(larpDir), 'crashes.log');
  try {
    const started = Date.parse(session.at) - session.durationSec * 1000 - 60_000;
    if (fs.statSync(file).mtimeMs < started) return '';
  } catch {
    return '';
  }
  return tail(file, 64 * 1024);
}

export interface DiagnoseContext {
  session: LastSession;
  gpuVendor: LarpVariant | null;
  gpuName: string | null;
  vramGB: number | null;
  buildVendor: LarpVariant | null;
  profile: Profile | null;
  gameExePath: string | null;
  gpuHighPerformance: boolean;
  /** Shader heap NVIDIA atual (null = padrão do driver ou sem NVIDIA). */
  nvHeapMb: number | null;
}

export function ttdbStatus(gameExePath: string | null): { file: string | null; ok: boolean; size: number | null } {
  if (!gameExePath) return { file: null, ok: false, size: null };
  const file = path.join(path.dirname(gameExePath), 'data', 'ttdb', 'graphics', 'ttdb_graphics.ttpf');
  try {
    const size = fs.statSync(file).size;
    return { file, ok: size === TTDB_SIZE, size };
  } catch {
    return { file, ok: false, size: null };
  }
}

export function diagnose(ctx: DiagnoseContext): Diagnosis | null {
  const { session } = ctx;
  const code = signedCode(session.code);
  if (code === 0 || code === null) return null;
  const larpDir = session.larpDir;
  const playLog = tail(larpPaths(larpDir).playLog);
  const crashes = sessionCrashes(larpDir, session);
  const logs = `${playLog}\n${crashes}`;
  let options: Record<string, string> = {};
  let gameSettings: Record<string, string> = {};
  try {
    options = parseOptions(fs.readFileSync(larpPaths(larpDir).options, 'utf8'));
  } catch {
    /* sem options.ini */
  }
  try {
    gameSettings = parseSettings(fs.readFileSync(settingsFile(larpDir), 'utf8'));
  } catch {
    /* sem settings.ini */
  }

  const base = { code, codeHex: hex(code), at: session.at, durationSec: session.durationSec };
  const evidence: string[] = [`Código de saída ${code} (${hex(code)}) após ${session.durationSec} s.`];
  const midVram = ctx.vramGB === null || ctx.vramGB <= 12;
  const seriesS: DiagnosisAction = {
    id: 'series-s',
    label: 'Usar o perfil Series S',
    description: 'Mais leve: o LARP recomenda para placas de 6 a 12 GB de VRAM.',
    done: ctx.profile === 'series-s',
  };
  const budget = (mb: '2500' | '2000'): DiagnosisAction => ({
    id: mb === '2500' ? 'stream-budget-2500' : 'stream-budget-2000',
    label: `stream_budget = ${mb}`,
    description: `Limita a memória de texturas e geometria em streaming a ${mb} MB (options.ini).`,
    done: options.stream_budget === mb,
  });
  const zipLogs: DiagnosisAction = {
    id: 'zip-logs',
    label: 'Gerar pacote de logs (larp zip-logs)',
    description: 'Ferramenta do próprio LARP: junta os logs num .zip para relatar o problema. Confira o conteúdo antes de compartilhar.',
  };

  const find = (re: RegExp, label: string) => {
    const m = re.exec(logs);
    if (m) evidence.push(`${label}: "${m[0].trim().slice(0, 160)}"`);
    return !!m;
  };

  // Pacote incompleto (qualquer código)
  if (find(/no replacement shaders[^\n]*/i, 'play.log')) {
    return {
      ...base,
      id: 'no-replacement-shaders',
      title: 'O LARP foi iniciado fora do pacote completo',
      cause: 'O larp.exe não encontrou as pastas shader-replace\\, dlss\\ e fsr\\ ao lado dele: a instalação do LARP está incompleta.',
      steps: ['Reinstale a build FULL pela página Atualizações (o VIceStation baixa e valida o pacote completo).', 'Inicie sempre pelo VIceStation, series-x.cmd ou series-s.cmd, nunca abrindo o larp.exe direto.'],
      actions: [{ id: 'open-updates', label: 'Abrir Atualizações', description: 'Reinstalar a build FULL.' }],
      evidence,
    };
  }

  // 0x887A0005 é o do guia; o crashes.log real também traz 0x887A0006 (hung) e 0x887A0001 (chamada inválida).
  const dxgiCode = code !== null && code >= -2005270527 && code <= -2005270518;
  if (code === CODES.deviceRemoved || dxgiCode || find(/887A000[0-9A-F]|device[ _]removed|host GPU failure/i, 'log')) {
    const actions: DiagnosisAction[] = [];
    const steps: string[] = [];
    if (ctx.gpuVendor === 'NVIDIA' || ctx.buildVendor === 'NVIDIA') {
      const mb = recommendedHeapMb(ctx.vramGB);
      steps.push(`NVIDIA: aumente o shader heap do driver para ${mb} MiB com "larp.exe nv-profile --mb ${mb}" (${mb === 1024 ? 'placas de até 10 GB' : 'placas acima de 10 GB'}). O VIceStation faz isso num PowerShell de administrador.`);
      actions.push({
        id: 'nv-profile',
        label: `Corrigir: shader heap ${mb} MiB`,
        description: 'Abre o PowerShell como administrador e roda larp.exe nv-profile (o Windows pede confirmação).',
        confirm: `O VIceStation vai abrir o PowerShell como administrador e executar:\n\nlarp.exe nv-profile --mb ${mb}\n\nIsso cria ou atualiza o perfil "Larp (shader heap)" no driver NVIDIA. Continuar?`,
        done: ctx.nvHeapMb === mb,
      });
    }
    if (midVram) {
      steps.push('Em placas de 8 a 12 GB: use o perfil Series S e stream_budget = 2500 no options.ini.');
      actions.push(seriesS, budget('2500'));
    }
    steps.push('Mantenha o driver de vídeo atualizado.');
    return {
      ...base,
      id: 'device-removed',
      title: 'A placa de vídeo parou de responder (Device Removed)',
      cause: 'O driver reiniciou a GPU durante o jogo (DXGI_ERROR_DEVICE_REMOVED). Acontece principalmente depois da tela de carregamento, em placas de 8 a 12 GB.',
      steps,
      actions: [...actions, zipLogs],
      evidence,
    };
  }

  if (code === CODES.stackOverrun && find(/WaterTarget[^\n]*/i, 'play.log')) {
    return {
      ...base,
      id: 'water-target',
      title: 'Placa de vídeo errada ou sem memória de vídeo (WaterTarget)',
      cause: 'O jogo ficou sem memória de vídeo ou rodou na GPU errada (comum em notebooks com placa integrada).',
      steps: ['Marque o larp.exe como "Alto desempenho" nas Configurações gráficas do Windows.', 'Use o perfil Series S e stream_budget = 2000 no options.ini.'],
      actions: [
        {
          id: 'gpu-high-performance',
          label: 'Usar a GPU de alto desempenho para o larp.exe',
          description: 'Grava a preferência do Windows (Configurações › Sistema › Tela › Elementos gráficos) para o larp.exe desta instalação.',
          done: ctx.gpuHighPerformance,
        },
        seriesS,
        budget('2000'),
        zipLogs,
      ],
      evidence,
    };
  }

  if (code === CODES.accessViolation) {
    const amdxc = find(/amdxc64[^\n]*/i, 'log');
    const rx9000 = !!ctx.gpuName && /RX\s*90[67]0/i.test(ctx.gpuName);
    if (amdxc || (ctx.gpuVendor === 'AMD' && rx9000)) {
      if (!amdxc && ctx.gpuName) evidence.push(`Placa ${ctx.gpuName}, da série citada no guia.`);
      return {
        ...base,
        id: 'amd-shader-compiler',
        title: amdxc ? 'Falha no compilador de shaders da AMD (amdxc64.dll)' : 'Provável falha no compilador de shaders da AMD',
        cause: 'O compilador de shaders do driver AMD falhou durante a compilação (comum nas RX 9060 XT, 9070 e 9070 XT).',
        steps: [
          'Atualize para a build Windows AMD mais recente, inclusive a de teste (AMD Radeon [Test]).',
          'Limpe a pasta cache do LARP antes de abrir de novo. O cache de shaders será montado outra vez (30 a 60 minutos na primeira abertura).',
        ],
        actions: [
          { id: 'enable-test-builds', label: 'Ver builds AMD de teste', description: 'Ativa as builds de teste e abre Atualizações.' },
          {
            id: 'clear-cache',
            label: 'Limpar o cache de shaders',
            description: 'Apaga a pasta cache\\ do LARP (não toca em saves nem configurações).',
            confirm: 'Apagar a pasta cache\\ desta instalação do LARP?\n\nSaves e configurações não são afetados. Na próxima abertura o jogo monta o cache de shaders de novo, o que pode levar de 30 a 60 minutos.',
          },
          zipLogs,
        ],
        evidence,
      };
    }
  }

  if (code === CODES.breakpoint) {
    const ttdb = ttdbStatus(ctx.gameExePath);
    const missingTtdb = /\+0x3e42541/i.test(crashes) || (ttdb.file !== null && !ttdb.ok);
    if (/\+0x3e42541/i.test(crashes)) evidence.push('crashes.log: +0x3e42541');
    if (missingTtdb) {
      evidence.push(ttdb.size === null ? `Arquivo não encontrado: ${ttdb.file}` : `${ttdb.file}: ${ttdb.size} bytes (esperado ${TTDB_SIZE}).`);
      return {
        ...base,
        id: 'ttdb-missing',
        title: 'Arquivo de texturas do jogo ausente ou incompleto',
        cause: 'Falta o banco de texturas data\\ttdb\\graphics\\ttdb_graphics.ttpf na pasta do jogo. Cópias incompletas às vezes não têm a subpasta graphics\\.',
        steps: [`Confira se existe data\\ttdb\\graphics\\ttdb_graphics.ttpf na pasta do jogo, com ${TTDB_SIZE.toLocaleString('pt-BR')} bytes.`, 'Se faltar, refaça a cópia do jogo a partir da sua mídia original.'],
        actions: [{ id: 'open-game-folder', label: 'Abrir a pasta do jogo', description: 'Para conferir os arquivos.' }],
        evidence,
      };
    }
    if (/\+0x247af2d/i.test(crashes)) {
      evidence.push('crashes.log: +0x247af2d');
      return {
        ...base,
        id: 'custom-resolution',
        title: 'Resolução personalizada não suportada nesta build',
        cause: 'A build do LARP não aceitou a resolução definida no settings.ini ao iniciar (corrigido nas versões mais novas).',
        steps: ['Volte a resolução para o padrão do jogo (remove o efeito da linha resolution do settings.ini).', 'Ou atualize o LARP City.'],
        actions: [
          { id: 'reset-resolution', label: 'Voltar a resolução para o padrão', description: 'Grava resolution = default no settings.ini.', done: !gameSettings.resolution || gameSettings.resolution === 'default' },
          { id: 'open-updates', label: 'Abrir Atualizações', description: 'Ver se há versão mais nova.' },
        ],
        evidence,
      };
    }
  }

  return {
    ...base,
    id: 'unknown',
    title: `O jogo fechou com o código ${code} (${hex(code)})`,
    cause: 'Este erro não está no guia de erros comuns. O play.log e o crashes.log costumam ter os detalhes.',
    steps: ['Veja o play.log em Meu jogo.', 'Gere o pacote de logs e relate em github.com/larpcity/larp/issues, conferindo antes se não há dados pessoais.'],
    actions: [zipLogs, { id: 'open-logs', label: 'Abrir a pasta de logs do LARP', description: 'play.log e pacotes gerados.' }],
    evidence,
  };
}

/** Preferência de GPU do Windows para um executável (HKCU, por usuário). */
const GPU_PREF_KEY = 'HKCU\\Software\\Microsoft\\DirectX\\UserGpuPreferences';

export async function gpuHighPerformance(exe: string): Promise<boolean> {
  try {
    const { stdout } = await execFileAsync('reg.exe', ['query', GPU_PREF_KEY, '/v', exe], { windowsHide: true, timeout: 10000 });
    return /GpuPreference=2;/i.test(stdout);
  } catch {
    return false;
  }
}

export async function setGpuHighPerformance(exe: string): Promise<void> {
  await execFileAsync('reg.exe', ['add', GPU_PREF_KEY, '/v', exe, '/t', 'REG_SZ', '/d', 'GpuPreference=2;', '/f'], { windowsHide: true, timeout: 10000 });
}

/** Shader heap do driver NVIDIA para o larp.exe: "larp.exe nv-profile" só lê (sem administrador). */
export async function nvHeapStatus(larpExe: string): Promise<{ available: boolean; mb: number | null; text: string }> {
  try {
    const { stdout } = await execFileAsync(larpExe, ['nv-profile'], { windowsHide: true, timeout: 30000, cwd: path.dirname(larpExe) });
    return { available: true, ...parseNvHeap(stdout) };
  } catch (error) {
    const out = `${(error as { stdout?: string }).stdout ?? ''}${(error as { stderr?: string }).stderr ?? ''}`.trim();
    return { available: false, mb: null, text: out.split(/\r?\n/)[0] ?? '' };
  }
}

export function parseNvHeap(stdout: string): { mb: number | null; text: string } {
  const line = stdout.split(/\r?\n/).find(l => /^larp\.exe:/i.test(l.trim())) ?? stdout.trim().split(/\r?\n/)[0] ?? '';
  const m = /shader heap (\d+) MiB/i.exec(line);
  return { mb: m ? Number(m[1]) : null, text: line.trim() };
}

/** Valor do guia do LARP: 1024 MiB para placas de até 10 GB, 2048 MiB acima disso. */
export function recommendedHeapMb(vramGB: number | null): 1024 | 2048 {
  return vramGB !== null && vramGB <= 10 ? 1024 : 2048;
}

/**
 * Abre um PowerShell de administrador (o Windows pede confirmação) que roda
 * "larp.exe nv-profile --mb N" da instalação validada, mostra o resultado e fecha sozinho.
 */
export async function runNvProfile(larpExe: string, mb: 1024 | 2048): Promise<string> {
  const q = (v: string) => `'${v.replace(/'/g, "''")}'`;
  const inner = [
    `$host.UI.RawUI.WindowTitle = 'VIceStation - shader heap NVIDIA'`,
    `Write-Host 'VIceStation: configurando o shader heap do driver NVIDIA para ${mb} MiB' -ForegroundColor Cyan`,
    `Write-Host ('> larp.exe nv-profile --mb ${mb}')`,
    `Set-Location -LiteralPath ${q(path.dirname(larpExe))}`,
    `& ${q(larpExe)} nv-profile --mb ${mb}`,
    `$code = $LASTEXITCODE`,
    `Write-Host ''`,
    `if ($code -eq 0) { Write-Host 'Pronto. Esta janela fecha em 6 segundos.' -ForegroundColor Green } else { Write-Host "Falhou (codigo $code). Esta janela fecha em 15 segundos." -ForegroundColor Red; Start-Sleep -Seconds 9 }`,
    `Start-Sleep -Seconds 6`,
    `exit $code`,
  ].join('; ');
  const encoded = Buffer.from(inner, 'utf16le').toString('base64');
  const outer = `try { $p = Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass','-EncodedCommand','${encoded}') -Verb RunAs -Wait -PassThru -ErrorAction Stop; exit $p.ExitCode } catch { Write-Error $_.Exception.Message; exit 1223 }`;
  try {
    await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', outer], { windowsHide: true, timeout: 5 * 60000 });
  } catch (error) {
    const e = error as { code?: number; stderr?: string; message: string };
    if (e.code === 1223 || /cancel/i.test(e.stderr ?? '')) throw new Error('A execução como administrador foi cancelada no aviso do Windows.');
    throw new Error(`larp.exe nv-profile --mb ${mb} falhou (código ${e.code ?? '?'}).`);
  }
  const after = await nvHeapStatus(larpExe);
  if (after.mb !== mb) throw new Error(`O comando terminou, mas o driver informa: ${after.text || 'sem resposta'}.`);
  return after.text;
}

export interface CheckContext {
  larpDir: string;
  gpus: GpuDetails[];
  profile: Profile | null;
  gameExePath: string | null;
}

/** Verificações preventivas do guia de erros comuns, feitas antes de o jogo falhar. Só leem. */
export async function systemChecks(ctx: CheckContext): Promise<TroubleshootCheck[]> {
  const checks: TroubleshootCheck[] = [];
  const exe = larpPaths(ctx.larpDir).larpExe;
  let options: Record<string, string> = {};
  try {
    options = parseOptions(fs.readFileSync(larpPaths(ctx.larpDir).options, 'utf8'));
  } catch {
    /* sem options.ini */
  }
  const nvidia = ctx.gpus.find(g => g.vendor === 'NVIDIA');
  const main = nvidia ?? ctx.gpus.find(g => g.vendor === 'AMD') ?? ctx.gpus[0];
  const vram = main?.vramGB ?? null;

  if (nvidia) {
    const want = recommendedHeapMb(nvidia.vramGB);
    const st = await nvHeapStatus(exe);
    const action: DiagnosisAction = {
      id: 'nv-profile',
      label: `Corrigir: shader heap ${want} MiB`,
      description: 'Abre o PowerShell como administrador e roda larp.exe nv-profile (o Windows pede confirmação).',
      confirm: `O VIceStation vai abrir o PowerShell como administrador e executar:\n\nlarp.exe nv-profile --mb ${want}\n\nIsso cria ou atualiza o perfil "Larp (shader heap)" no driver NVIDIA. Continuar?`,
      done: st.mb === want,
    };
    checks.push({
      id: 'nv-heap',
      status: !st.available ? 'info' : st.mb === want ? 'ok' : st.mb === null ? 'problem' : 'warn',
      title: 'Shader heap do driver NVIDIA',
      detail: !st.available
        ? `Não foi possível consultar o driver (${st.text || 'larp.exe nv-profile não respondeu'}).`
        : st.mb === want
          ? `${st.mb} MiB, o recomendado para ${nvidia.name}${nvidia.vramGB ? ` (${nvidia.vramGB} GB)` : ''}.`
          : st.mb === null
            ? `Ainda no padrão do driver (512 MiB). É a causa do fechamento com o código -2005270523 (0x887A0005, Device Removed) depois da tela de carregamento. Recomendado: ${want} MiB${nvidia.vramGB ? ` para ${nvidia.vramGB} GB de VRAM` : ''}.`
            : `${st.mb} MiB; o recomendado para ${nvidia.vramGB ?? '?'} GB de VRAM é ${want} MiB.`,
      actions: st.available ? [action] : [],
    });
  }

  if (vram !== null && vram <= 12) {
    const budget = Number(options.stream_budget);
    const budgetOk = Number.isFinite(budget) && budget > 0 && budget <= 2500;
    const seriesS = ctx.profile === 'series-s';
    checks.push({
      id: 'vram',
      status: seriesS && budgetOk ? 'ok' : 'warn',
      title: `Memória de vídeo (${vram} GB)`,
      detail:
        seriesS && budgetOk
          ? `Perfil Series S e stream_budget = ${options.stream_budget}, como o guia recomenda para placas de 8 a 12 GB.`
          : 'Em placas de 8 a 12 GB o guia recomenda o perfil Series S e stream_budget = 2500 no options.ini, para evitar falta de VRAM e o Device Removed.',
      actions: [
        { id: 'series-s', label: 'Usar o perfil Series S', description: 'Perfil mais leve.', done: seriesS },
        { id: 'stream-budget-2500', label: 'stream_budget = 2500', description: 'Limita o streaming de texturas a 2500 MB.', done: budgetOk },
      ],
    });
  }

  const integrated = ctx.gpus.some(g => g.vendor === 'Intel' && !/arc/i.test(g.name)) || ctx.gpus.some(g => /radeon\(tm\) graphics|vega \d+ graphics|radeon graphics/i.test(g.name));
  if (ctx.gpus.length > 1 && integrated) {
    const hp = await gpuHighPerformance(exe);
    checks.push({
      id: 'hybrid-gpu',
      status: hp ? 'ok' : 'warn',
      title: 'Placa de vídeo usada pelo jogo',
      detail: hp
        ? 'O Windows está configurado para rodar o larp.exe na GPU de alto desempenho.'
        : 'Este PC tem mais de uma placa de vídeo. Sem a preferência de alto desempenho, o jogo pode rodar na integrada e fechar com -1073740791 (WaterTarget).',
      actions: [{ id: 'gpu-high-performance', label: 'Usar a GPU de alto desempenho', description: 'Grava a preferência do Windows para o larp.exe.', done: hp }],
    });
  }

  const ttdb = ttdbStatus(ctx.gameExePath);
  if (ttdb.file) {
    checks.push({
      id: 'ttdb',
      status: ttdb.ok ? 'ok' : 'problem',
      title: 'Banco de texturas do jogo',
      detail: ttdb.ok
        ? 'data\\ttdb\\graphics\\ttdb_graphics.ttpf presente e com o tamanho certo.'
        : ttdb.size === null
          ? 'Falta data\\ttdb\\graphics\\ttdb_graphics.ttpf na pasta do jogo: o jogo fecha depois da tela de título (-2147483645). Refaça a cópia do jogo.'
          : `ttdb_graphics.ttpf tem ${ttdb.size} bytes; o esperado é ${TTDB_SIZE}. A cópia do jogo parece incompleta.`,
      actions: ttdb.ok ? [] : [{ id: 'open-game-folder', label: 'Abrir a pasta do jogo', description: 'Para conferir os arquivos.' }],
    });
  }
  return checks;
}

export async function runZipLogs(larpExe: string, larpDir: string): Promise<string | null> {
  const before = Date.now() - 2000;
  await execFileAsync(larpExe, ['zip-logs'], { windowsHide: true, timeout: 120000, cwd: larpDir });
  for (const dir of [larpPaths(larpDir).logsDir, larpDir]) {
    try {
      const zips = fs
        .readdirSync(dir)
        .filter(f => /^larp-logs-.*\.zip$/i.test(f))
        .map(f => path.join(dir, f))
        .filter(f => fs.statSync(f).mtimeMs >= before)
        .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
      if (zips[0]) return zips[0];
    } catch {
      /* pasta ausente */
    }
  }
  return null;
}
