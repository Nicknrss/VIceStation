/**
 * Diagnóstico de quando o jogo fecha com erro, a partir do guia de erros comuns do LARP City
 * (crashes.txt do usuário, baseado no README/troubleshooting oficial):
 *
 *   -2005270523  0x887A0005  GPU "Device Removed" (após o carregamento / placas de 8–12 GB)
 *   -1073741819  0xC0000005  falha no amdxc64.dll ao compilar shaders (AMD RX 9060 XT / 9070 / 9070 XT)
 *   -1073740791  0xC0000409  "WaterTarget: no host copy": GPU errada ou sem VRAM
 *   -2147483645  0x80000003  +0x3e42541 → ttdb_graphics.ttpf ausente; +0x247af2d → resolução personalizada
 *   play.log "no replacement shaders" → larp.exe fora do pacote completo
 *   play.log "unsupported GPU" / "skipping adapter without enhanced barriers" / "no mesh shaders", ou saída 78
 *     → placa sem os recursos que o LARP exige (GTX 10/16, RX 400/500, Vega, RX 5000, muitas integradas)
 *   0x80000003 +0x2279daa → stream_budget abaixo do automático; +0x2219650 → Series S com DLAA nativo
 *   play.log "bound game_scarlett_master.exe: … N missing" (N > 0) → falta um DLL do próprio jogo na pasta dele
 *     (log real: amd_fidelityfx_loader_xbox.dll ausente, 0x80000003 dois segundos depois de abrir)
 *
 * O diagnóstico só lê arquivos. As correções são ações separadas, sempre pedidas pelo usuário.
 */
import { gpuSupport, isHybrid, primaryGpu } from '../shared/gpu';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import type { Diagnosis, DiagnosisAction, GpuDetails, LarpPort, LarpVariant, Profile, TroubleshootCheck } from '../shared/types';
import type { SettingsPort } from '../shared/larp/port-settings';
import { applied, rtLevel, rtTurnsOff, safePatch } from '../shared/raytracing';
import { readBogdyLaunch } from './bogdy';
import { readLmbLaunch } from './lmb';
import { readClancyLaunch } from './clancy';
import { readSuspectLaunch } from './suspect';
import { readTequilaLaunch } from './tequila';
import { readMandyLaunch } from './mandy';
import { parseSettings, readGameSettings, settingsFile, settingsPortOf } from './game-settings';
import { continuedBindingFile, readLaunchOptions } from './vodka-bindings';
import { BOGDY_EXE, BOGDY_NVIDIA_EXE, DELUXE_EXE, larpPaths, OLD_VODKA_EXE, parseOptions, MANDY_EXE, TEQUILA_EXE, VODKA_EXE } from './larp';
import { titleDir } from './saves';

import { mainLocale, T } from './i18n';
const execFileAsync = promisify(execFile);

export const CODES = {
  deviceRemoved: -2005270523,
  accessViolation: -1073741819,
  stackOverrun: -1073740791,
  breakpoint: -2147483645,
  /** Parada do próprio LARP: a placa não tem ray tracing em DirectX (guia, "exit code 78"). */
  noDxr: 78,
} as const;

function head(file: string, bytes = 192 * 1024): string {
  try {
    const fd = fs.openSync(file, 'r');
    try {
      const buf = Buffer.alloc(Math.min(bytes, fs.fstatSync(fd).size));
      fs.readSync(fd, buf, 0, buf.length, 0);
      return buf.toString('utf8');
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    return '';
  }
}

export const TTDB_SIZE = 34_411_776;

export interface LastSession {
  code: number | null;
  at: string;
  durationSec: number;
  larpDir: string;
  /** O usuário fechou o jogo (janela/quit): sair assim não é erro, mesmo com código de teardown. */
  userClosed?: boolean;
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
  /** Port da instalação (define perfil NVIDIA, pacote de logs e regras próprias). */
  port?: LarpPort;
  /** O VIceMenu (plugin) entrou no jogo nessa sessão, e se ele segue ligado. */
  viceMenuInGame?: boolean;
  viceMenu?: boolean;
}

export const isVodkaExe = (exe: string) => [VODKA_EXE, OLD_VODKA_EXE].includes(path.basename(exe).toLowerCase());
const isBogdyExe = (exe: string) => [BOGDY_EXE, BOGDY_NVIDIA_EXE, DELUXE_EXE].includes(path.basename(exe).toLowerCase());
/** Ports cujo "nvprofile" grava sempre 2 GB e responde só pelo código de saída. */
const isBogdyNvidiaExe = (exe?: string) => !!exe && path.basename(exe).toLowerCase() === BOGDY_NVIDIA_EXE;
const fixedHeapExe = (exe: string) => isVodkaExe(exe) || (isBogdyExe(exe) && !isBogdyNvidiaExe(exe)) || path.basename(exe).toLowerCase() === TEQUILA_EXE;
const isClancyExe = (exe: string) => path.basename(exe).toLowerCase() === 'clancy.exe';
/** O "vodka.exe nvprofile" grava sempre 2 GB (2048 MiB), sem escolha de tamanho. */
export const VODKA_HEAP_MB = 2048;

/** O stream_budget que vale na abertura: options.ini, launcher.ini (Clancy) ou vicestation-bogdy.json. */
function budgetOf(larpDir: string, options: Record<string, string>): string | undefined {
  const port = larpPaths(larpDir).port;
  if (port === 'clancy') return String(readClancyLaunch(larpDir).streamBudget ?? 'default');
  if (port === 'bogdy') return String(readBogdyLaunch(larpDir).streamBudget ?? 'default');
  if (port === 'lmb') return String(readLmbLaunch(larpDir).streamBudget ?? 'default');
  if (port === 'suspect') return String(readSuspectLaunch(larpDir).streamBudget ?? 'default');
  if (port === 'tequila') return String(readTequilaLaunch(larpDir).streamBudget ?? 'default');
  if (port === 'mandy') return String(readMandyLaunch(larpDir).streamBudget ?? 'default');
  if (port === 'darner' || port === 'cnf') return 'default';
  return options.stream_budget;
}
/** Ports que pedem sempre 2 GB de shader heap. A edição NVIDIA do VIctory Bogdy pede 1 GB nas placas menores, como o LARP. */
const wantsBigHeap = (port: LarpPort | undefined, exe?: string) => port === 'vodka' || (port === 'bogdy' && !isBogdyNvidiaExe(exe)) || port === 'lmb' || port === 'suspect' || port === 'tequila' || port === 'darner';

/** Nome do programa do Suspect, do Vodka ou do VIctory Bogdy da pasta, para mostrar o comando que vai rodar de verdade. */
const portExe = (dir: string) => (['suspect', 'vodka', 'bogdy', 'mandy', 'darner'].includes(larpPaths(dir).port) ? path.basename(larpPaths(dir).larpExe) : undefined);

/** Ação de corrigir o shader heap, com o comando certo para cada port. */
function nvProfileAction(port: LarpPort | undefined, mb: number, done: boolean, exeName: string = VODKA_EXE): DiagnosisAction {
  if (port === 'vodka') {
    return {
      id: 'nv-profile',
      label: `Corrigir: shader heap ${VODKA_HEAP_MB} MiB`,
      // Numa instalação do VODKA antigo o texto mostra o comando que vai rodar de verdade.
      description: T('Abre o PowerShell como administrador e roda vodka-continued.exe nvprofile (o Windows pede confirmação).').replaceAll(VODKA_EXE, exeName),
      confirm: T('O VIceStation vai abrir o PowerShell como administrador e executar:\n\nvodka-continued.exe nvprofile\n\nIsso grava o shader heap de 2 GB no perfil do driver NVIDIA para o vodka-continued.exe. Continuar?').replaceAll(VODKA_EXE, exeName),
      done,
    };
  }
  // A edição NVIDIA nativa tem o comando no formato do LARP, com o tamanho.
  const own = port === 'bogdy' && isBogdyNvidiaExe(exeName);
  const named = (text: string) => (own ? text.replaceAll('larp.exe', BOGDY_NVIDIA_EXE).replaceAll('"Larp (', '"Bogdy (') : port === 'mandy' ? text.replaceAll('larp.exe', MANDY_EXE).replaceAll('"Larp (', '"Leonida (') : text);
  if (port === 'bogdy' && !own) {
    return {
      id: 'nv-profile',
      label: `Corrigir: shader heap ${VODKA_HEAP_MB} MiB`,
      description: T('Abre o PowerShell como administrador e roda victory-amd.exe nvprofile (o Windows pede confirmação).'),
      confirm: T('O VIceStation vai abrir o PowerShell como administrador e executar:\n\nvictory-amd.exe nvprofile\n\nIsso grava o shader heap de 2 GB no perfil do driver NVIDIA para o victory-amd.exe. Continuar?'),
      done,
    };
  }
  if (port === 'suspect' || port === 'tequila' || port === 'darner') {
    const command = port === 'tequila' ? `${TEQUILA_EXE} nvprofile` : `${exeName} nv-profile --mb ${VODKA_HEAP_MB}`;
    return {
      id: 'nv-profile',
      label: `Corrigir: shader heap ${VODKA_HEAP_MB} MiB`,
      description: T('Abre o PowerShell como administrador e roda {v0} (o Windows pede confirmação).', { v0: command }),
      confirm: T('O VIceStation vai abrir o PowerShell como administrador e executar:\n\n{v0}\n\nIsso grava o shader heap de 2 GB no perfil do driver NVIDIA para o jogo. Continuar?', { v0: command }),
      done,
    };
  }
  if (port === 'clancy') {
    return {
      id: 'nv-profile',
      label: `Corrigir: shader heap ${mb} MiB`,
      description: T('Abre o PowerShell como administrador e roda clancy.exe nv-profile (o Windows pede confirmação).'),
      confirm: T('O VIceStation vai abrir o PowerShell como administrador e executar:\n\nclancy.exe nv-profile --mb {v0}\n\nIsso cria ou atualiza o perfil "Clancy (shader heap)" no driver NVIDIA. Continuar?', { v0: mb }),
      done,
    };
  }
  return {
    id: 'nv-profile',
    label: `Corrigir: shader heap ${mb} MiB`,
    description: named(T('Abre o PowerShell como administrador e roda larp.exe nv-profile (o Windows pede confirmação).')),
    confirm: named(T('O VIceStation vai abrir o PowerShell como administrador e executar:\n\nlarp.exe nv-profile --mb {v0}\n\nIsso cria ou atualiza o perfil "Larp (shader heap)" no driver NVIDIA. Continuar?', { v0: mb })),
    done,
  };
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

/** Diagnóstico da última sessão. */
// ---------- Correções que aparecem em mais de um lugar ----------
export const seriesSAction = (profile: Profile | null): DiagnosisAction => ({
    id: 'series-s',
    label: T('Usar o perfil Series S'),
    description: T('Mais leve: o {port} recomenda para placas de 6 a 12 GB de VRAM.'),
    done: profile === 'series-s',
  });
export const zipLogsAction = (): DiagnosisAction => ({
    id: 'zip-logs',
    label: T('Gerar pacote de logs (larp zip-logs)'),
    description: T('Ferramenta do próprio {port}: junta os logs num .zip para relatar o problema. Confira o conteúdo antes de compartilhar.'),
  });
/** 0x80000003: a correção mais segura é reinstalar o LARP do zero, ficando só com os saves (decisão do projeto). */
export const reinstallAction = (): DiagnosisAction => ({
    id: 'reinstall-larp',
    label: T('Reinstalar o {port} do zero (ficam só os saves)'),
    description: T('Baixa a build FULL de novo na mesma pasta e traz só os saves. Opções, controles, ajustes do F10 e o cache de shaders voltam ao padrão; a versão atual vira uma cópia em "Larp backups".'),
    confirm: T('O VIceStation vai reinstalar o {port} do zero, na mesma pasta:\n\n• ficam só os saves (data\\7952987A\\saves e storage);\n• options.ini, controles, ajustes do F10 e o cache de shaders voltam ao padrão (o primeiro início monta o cache de novo e pode demorar);\n• a versão atual vira uma cópia em "Larp backups", e o resto da pasta data\\ antiga fica em "(vX anterior)".\n\nFeche o jogo antes. Continuar?'),
  });
export const clearCacheAction = (): DiagnosisAction => ({
    id: 'clear-cache',
    label: T('Limpar o cache de shaders'),
    description: T('Apaga a pasta cache\\ do {port} (não toca em saves nem configurações).'),
    confirm: T('Apagar a pasta cache\\ desta instalação do {port}?\n\nSaves e configurações não são afetados. Na próxima abertura o jogo monta o cache de shaders de novo, o que pode levar de 30 a 60 minutos.'),
  });
export const viceMenuOffAction = (on: boolean): DiagnosisAction => ({ id: 'disable-vicemenu', label: T('Desligar o VIceMenu'), description: T('O jogo passa a abrir sem o menu. Dá para ligar de novo na aba VIceMenu.'), done: !on });
/** Ray tracing no nível mais leve do port (só o VIctory Bogdy o desliga de verdade). */
export const rtOffAction = (port: SettingsPort = 'larpcity', values: Record<string, string>): DiagnosisAction => ({
  id: 'rt-off',
  label: rtTurnsOff(port) ? T('Desligar o ray tracing') : T('Pôr o ray tracing no mínimo'),
  description: T('O ray tracing pesa muito na placa e pode causar fechamentos. O VIceStation muda isso no {port} sem abrir o launcher dele. Para voltar, use Ajustes rápidos em Meu jogo.'),
  done: rtLevel(port, values) === 'off',
});
export const safeAction = (port: SettingsPort = 'larpcity', values: Record<string, string>): DiagnosisAction => ({
  id: 'safe-graphics',
  label: T('Modo estável'),
  description: T('Deixa o ray tracing no nível mais leve e desliga a geração de quadros. Serve para saber se o problema está nos gráficos.'),
  done: applied(values, safePatch(port)),
});

export function diagnose(ctx: DiagnoseContext): Diagnosis | null {
  const found = diagnoseRules(ctx);
  // O VIceMenu fica sempre ligado: só é suspeito quando nenhuma causa conhecida explica o fechamento.
  if (found?.id !== 'unknown' || !ctx.viceMenuInGame) return found;
  return {
    ...found,
    steps: [T('O VIceMenu estava no jogo. Para saber se foi ele, desligue-o e jogue uma sessão sem o menu.'), ...found.steps],
    actions: [
      viceMenuOffAction(ctx.viceMenu !== false),
      ...found.actions,
    ],
  };
}

function diagnoseRules(ctx: DiagnoseContext): Diagnosis | null {
  const { session } = ctx;
  // Fechado pelo usuário (janela/quit): não é erro, nem quando o teardown devolve código de erro.
  if (session.userClosed) return null;
  const code = signedCode(session.code);
  if (code === 0 || code === null) return null;
  const larpDir = session.larpDir;
  // As linhas da placa de vídeo ficam no começo do play.log; os erros, no fim.
  const playLog = `${head(larpPaths(larpDir).playLog)}\n${tail(larpPaths(larpDir).playLog)}`.replace(/\x1b\[[0-9;]*m/g, '');
  const crashes = sessionCrashes(larpDir, session);
  const logs = `${playLog}\n${crashes}`;
  let options: Record<string, string> = {};
  let gameSettings: Record<string, string> = {};
  try {
    options = parseOptions(fs.readFileSync(larpPaths(larpDir).options, 'utf8'));
  } catch {
    /* sem options.ini */
  }
  const streamBudget = budgetOf(larpDir, options);
  try {
    gameSettings = parseSettings(fs.readFileSync(settingsFile(larpDir), 'utf8'), settingsPortOf(larpDir));
  } catch {
    /* sem settings.ini */
  }

  const base = { code, codeHex: hex(code), at: session.at, durationSec: session.durationSec };
  const evidence: string[] = [T('Código de saída {v0} ({v1}) após {v2} s.', { v0: code, v1: hex(code), v2: session.durationSec })];
  const midVram = ctx.vramGB === null || ctx.vramGB <= 12;
  const seriesS = seriesSAction(ctx.profile);
  const zipLogs = zipLogsAction();
  const reinstall = reinstallAction();
  const rtPort = (ctx.port === 'bogdy' || ctx.port === 'suspect') && larpDir ? settingsPortOf(larpDir) : ctx.port;
  const rtOff = rtOffAction(rtPort, gameSettings);
  const safe = safeAction(rtPort, gameSettings);
  const budget = (mb: '2500' | '2000'): DiagnosisAction => ({
    id: mb === '2500' ? 'stream-budget-2500' : 'stream-budget-2000',
    label: T('Limitar a memória de texturas a {v0} MB', { v0: mb }),
    description: T('Limita a memória de texturas e geometria em streaming a {v0} MB (options.ini).', { v0: mb }),
    done: streamBudget === mb,
  });

  const reinstallStep = T('Para este código, a correção mais segura é reinstalar o {port} do zero mantendo só os saves: isso desfaz qualquer arquivo ou ajuste que tenha ficado em mau estado.');

  const find = (re: RegExp, label: string) => {
    const m = re.exec(logs);
    if (m) evidence.push(`${label}: "${m[0].trim().slice(0, 160)}"`);
    return !!m;
  };

  // As regras abaixo são dos ports derivados do LARP City: as correções delas não existem no CNF.
  if (ctx.port === 'cnf') {
    return {
      ...base,
      id: 'unknown',
      title: T('O jogo fechou com o código {v0} ({v1})', { v0: code ?? '?', v1: hex(code) }),
      cause: T('Este erro não está no guia de erros comuns. O play.log e o crashes.log costumam ter os detalhes.'),
      steps: [T('Mantenha o driver de vídeo atualizado.'), T('Veja o play.log em Meu jogo.')],
      actions: [zipLogs, { id: 'open-logs', label: T('Abrir a pasta de logs do {port}'), description: T('play.log e pacotes gerados.') }],
      evidence,
    };
  }

  // Pacote incompleto (qualquer código)
  if (find(/no replacement shaders[^\n]*/i, 'play.log')) {
    return {
      ...base,
      id: 'no-replacement-shaders',
      title: T('O {port} foi iniciado fora do pacote completo'),
      cause: T('O larp.exe não encontrou as pastas shader-replace\\, dlss\\ e fsr\\ ao lado dele: a instalação do {port} está incompleta.'),
      steps: [T('Reinstale a build FULL pela página Atualizações (o VIceStation baixa e valida o pacote completo).'), T('Inicie sempre pelo VIceStation, series-x.cmd ou series-s.cmd, nunca abrindo o larp.exe direto.')],
      actions: [{ id: 'open-updates', label: T('Abrir Atualizações'), description: T('Reinstalar a build FULL.') }],
      evidence,
    };
  }

  // Placa sem os recursos que o LARP exige. Vem antes do resto: sem placa, o jogo fecha com erros que
  // parecem outros (a RX 580 do log real termina em "WaterTarget", que não é a causa).
  const noMesh = find(/(unsupported GPU|host GPU has no mesh shaders)[^\n]*/i, 'play.log');
  const noBarriers = !noMesh && find(/skipping adapter without enhanced barriers[^\n]*/i, 'play.log');
  if (noMesh || noBarriers || code === CODES.noDxr) {
    const adapter = /adapter=(.+?) vendor=/.exec(playLog)?.[1] ?? /\bgpu\s+(.+?) \(vendor/.exec(playLog)?.[1] ?? ctx.gpuName;
    const family = gpuSupport(adapter ? { name: adapter } : null).family;
    const gpu = adapter ?? T('a placa de vídeo');
    if (family) evidence.push(T('{v0}: família {v1}.', { v0: gpu, v1: family }));
    return {
      ...base,
      id: 'unsupported-gpu',
      title: T('A placa de vídeo não é compatível com o {port}'),
      cause: noMesh
        ? T('O {port} informou que a {v0} não tem mesh shaders e shader model 6.6 (SV_Barycentrics), recursos do DirectX 12 Ultimate que o jogo exige. Não é defeito nem configuração: o recurso não existe nessa placa.', { v0: gpu })
        : noBarriers
          ? T('O {port} recusou a {v0} porque ela não tem "enhanced barriers" do DirectX 12, que ele exige. Sem uma placa compatível, o jogo fecha logo no início; os erros que aparecem depois (como WaterTarget) são consequência disso.', { v0: gpu })
          : T('O {port} parou porque a {v0} não tem ray tracing em DirectX (DXR), que ele exige.', { v0: gpu }),
      steps: [
        T('Não há ajuste que resolva: o {port} não suporta NVIDIA GTX 10 e GTX 16, AMD RX 400/500 (Polaris), RX Vega, RX 5000 (RDNA 1) e a maioria das placas integradas.'),
        T('O jogo precisa de uma placa com DirectX 12 Ultimate, como NVIDIA RTX 20 ou mais nova, AMD RX 6000 ou mais nova, ou Intel Arc.'),
        T('Se a sua placa for uma dessas e o erro aparecer mesmo assim, atualize o driver de vídeo.'),
      ],
      actions: [zipLogs, { id: 'open-logs', label: T('Abrir a pasta de logs do {port}'), description: T('play.log e pacotes gerados.') }],
      evidence,
    };
  }

  // Pasta do jogo sem um DLL que o próprio game_scarlett_master.exe importa (nos logs que funcionam, "0 missing"
  // e o DLL aparece em "bound"). O jogo cai logo no início, em geral com 0x80000003; reinstalar o LARP não resolve.
  const exeMissing = /^bound\s+game_scarlett_master\.exe:[^\n]*?(\d+) missing/im.exec(playLog);
  if (exeMissing && Number(exeMissing[1]) > 0) {
    const imports = [...playLog.matchAll(/^\s+missing\s+([^\s!]+\.dll)!(\S+)/gim)];
    const dlls = [...new Set(imports.map(m => m[1]))];
    evidence.push(`play.log: ${exeMissing[0].trim()}`);
    for (const m of imports.slice(0, 6)) evidence.push(`play.log: missing ${m[1]}!${m[2]}`);
    const list = dlls.length ? dlls.join(', ') : T('um ou mais DLLs');
    return {
      ...base,
      id: 'game-files-incomplete',
      title: T('Falta um arquivo do jogo na pasta dele'),
      cause: T('O game_scarlett_master.exe precisa de {v0}, que não está na pasta do jogo. Sem ele, o jogo fecha logo ao abrir. O arquivo é do jogo, não do {port}: reinstalar o {port} não resolve.', { v0: list }),
      steps: [
        T('Confira se {v0} está na pasta do jogo, ao lado do game_scarlett_master.exe.', { v0: list }),
        T('Se faltar, refaça a cópia do jogo a partir da sua mídia original.'),
        T('Antivírus às vezes apagam DLLs: veja também em Segurança do Windows → Proteção contra vírus e ameaças → Histórico de proteção.'),
      ],
      actions: [
        { id: 'open-game-folder', label: T('Abrir a pasta do jogo'), description: T('Para conferir os arquivos.') },
        { id: 'open-logs', label: T('Abrir a pasta de logs do {port}'), description: T('play.log e pacotes gerados.') },
      ],
      evidence,
    };
  }

  // 0x887A0005 é o do guia; o crashes.log real também traz 0x887A0006 (hung) e 0x887A0001 (chamada inválida).
  const dxgiCode = code !== null && code >= -2005270527 && code <= -2005270518;
  if (code === CODES.deviceRemoved || dxgiCode || find(/887A000[0-9A-F]|device[ _]removed|host GPU failure/i, 'log')) {
    const actions: DiagnosisAction[] = [];
    const steps: string[] = [];
    if (ctx.gpuVendor === 'NVIDIA' || ctx.buildVendor === 'NVIDIA') {
      const ownExe = larpDir ? portExe(larpDir) : undefined;
      const ownBogdy = isBogdyNvidiaExe(ownExe);
      const mb = wantsBigHeap(ctx.port, ownExe) ? VODKA_HEAP_MB : recommendedHeapMb(ctx.vramGB);
      if (ctx.port === 'vodka') steps.push(T('NVIDIA: grave o shader heap de 2 GB no perfil do driver com "vodka-continued.exe nvprofile". O VIceStation faz isso num PowerShell de administrador.'));
      else if (ctx.port === 'bogdy' && !ownBogdy) steps.push(T('NVIDIA: grave o shader heap de 2 GB no perfil do driver com "victory-amd.exe nvprofile". O VIceStation faz isso num PowerShell de administrador.'));
      else if (ctx.port === 'suspect' || ctx.port === 'tequila' || ctx.port === 'darner') steps.push(T('NVIDIA: grave o shader heap de 2 GB no perfil do driver. O VIceStation faz isso num PowerShell de administrador.'));
      else steps.push(T('NVIDIA: aumente o shader heap do driver para {v0} MiB com "larp.exe nv-profile --mb {v1}" ({v2}). O VIceStation faz isso num PowerShell de administrador.', { v0: mb, v1: mb, v2: mb === 1024 ? T('placas de até 10 GB') : T('placas acima de 10 GB') }).replaceAll('larp.exe', ownBogdy ? BOGDY_NVIDIA_EXE : ctx.port === 'mandy' ? MANDY_EXE : 'larp.exe'));
      actions.push(nvProfileAction(ctx.port, mb, ctx.nvHeapMb === mb, ownExe));
    }
    if (midVram) {
      steps.push(T('Em placas de 8 a 12 GB: use o perfil Series S e stream_budget = 2500 no options.ini.'));
      actions.push(seriesS, budget('2500'));
    }
    actions.push(rtOff, safe);
    steps.push(T('Mantenha o driver de vídeo atualizado.'));
    return {
      ...base,
      id: 'device-removed',
      title: T('A placa de vídeo parou de responder (Device Removed)'),
      cause: T('O driver reiniciou a GPU durante o jogo (DXGI_ERROR_DEVICE_REMOVED). Acontece principalmente depois da tela de carregamento, em placas de 8 a 12 GB.'),
      steps,
      actions: [...actions, zipLogs],
      evidence,
    };
  }

  if (code === CODES.stackOverrun && find(/WaterTarget[^\n]*/i, 'play.log')) {
    return {
      ...base,
      id: 'water-target',
      title: T('Placa de vídeo errada ou sem memória de vídeo (WaterTarget)'),
      cause: T('O jogo ficou sem memória de vídeo ou rodou na GPU errada (comum em notebooks com placa integrada).'),
      steps: [T('Marque o larp.exe como "Alto desempenho" nas Configurações gráficas do Windows.'), T('Use o perfil Series S e stream_budget = 2000 no options.ini.')],
      actions: [
        {
          id: 'gpu-high-performance',
          label: T('Usar a GPU de alto desempenho para o larp.exe'),
          description: T('Grava a preferência do Windows (Configurações › Sistema › Tela › Elementos gráficos) para o larp.exe desta instalação.'),
          done: ctx.gpuHighPerformance,
        },
        seriesS,
        budget('2000'),
        rtOff,
        zipLogs,
      ],
      evidence,
    };
  }

  if (code === CODES.accessViolation) {
    const amdxc = find(/amdxc64[^\n]*/i, 'log');
    const rx9000 = !!ctx.gpuName && /RX\s*90[67]0/i.test(ctx.gpuName);
    if (amdxc || (ctx.gpuVendor === 'AMD' && rx9000)) {
      if (!amdxc && ctx.gpuName) evidence.push(T('Placa {v0}, da série citada no guia.', { v0: ctx.gpuName }));
      return {
        ...base,
        id: 'amd-shader-compiler',
        title: amdxc ? T('Falha no compilador de shaders da AMD (amdxc64.dll)') : T('Provável falha no compilador de shaders da AMD'),
        cause: T('O compilador de shaders do driver AMD falhou durante a compilação (comum nas RX 9060 XT, 9070 e 9070 XT).'),
        steps: [
          T('Atualize para a build Windows AMD mais recente, inclusive a de teste (AMD Radeon [Test]).'),
          T('Limpe a pasta cache do {port} antes de abrir de novo. O cache de shaders será montado outra vez (30 a 60 minutos na primeira abertura).'),
        ],
        actions: [
          { id: 'enable-test-builds', label: T('Ver builds AMD de teste'), description: T('Ativa as builds de teste e abre Atualizações.') },
          clearCacheAction(),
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
      evidence.push(ttdb.size === null ? T('Arquivo não encontrado: {v0}', { v0: ttdb.file }) : `${ttdb.file}: ${ttdb.size} bytes (esperado ${TTDB_SIZE}).`);
      return {
        ...base,
        id: 'ttdb-missing',
        title: T('Arquivo de texturas do jogo ausente ou incompleto'),
        cause: T('Falta o banco de texturas data\\ttdb\\graphics\\ttdb_graphics.ttpf na pasta do jogo. Cópias incompletas às vezes não têm a subpasta graphics\\.'),
        steps: [T('Confira se existe data\\ttdb\\graphics\\ttdb_graphics.ttpf na pasta do jogo, com {v0} bytes.', { v0: TTDB_SIZE.toLocaleString(mainLocale()) }), T('Se faltar, refaça a cópia do jogo a partir da sua mídia original.')],
        actions: [{ id: 'open-game-folder', label: T('Abrir a pasta do jogo'), description: T('Para conferir os arquivos.') }],
        evidence,
      };
    }
    if (/\+0x2279daa/i.test(crashes)) {
      evidence.push('crashes.log: +0x2279daa');
      if (streamBudget) evidence.push(`stream_budget = ${streamBudget}`);
      return {
        ...base,
        id: 'stream-budget-low',
        title: T('O jogo travou esperando o streaming de texturas'),
        cause: T('A verificação de travamento do próprio jogo disparou porque o espaço de streaming ficou pequeno demais. Um stream_budget manual abaixo do automático causa isso.'),
        steps: [reinstallStep, T('Volte o stream_budget para default no options.ini.'), T('Para economizar VRAM, baixe a qualidade das texturas no menu F10, em vez de baixar o stream_budget.')],
        actions: [
          reinstall,
          { id: 'stream-budget-default', label: T('Memória de texturas no automático'), description: T('Volta o stream_budget ao valor que o {port} escolhe para a sua placa.'), done: !streamBudget || streamBudget === 'default' },
          zipLogs,
        ],
        evidence,
      };
    }
    if (/\+0x2219650/i.test(crashes)) {
      evidence.push('crashes.log: +0x2219650');
      return {
        ...base,
        id: 'series-s-native',
        title: T('Perfil Series S não aceita DLAA em 1920x1080 nativo'),
        cause: T('O modo nativo do upscaler (DLAA) em 1920x1080 não é suportado no perfil Series S.'),
        steps: [reinstallStep, T('Volte o modo do upscaler para o padrão do jogo, ou use o perfil Series X.')],
        actions: [
          reinstall,
          { id: 'upscaler-mode-default', label: T('Modo do upscaler: padrão'), description: T('Grava upscaler_mode = default no settings.ini.'), done: gameSettings.upscaler_mode !== 'native' },
          zipLogs,
        ],
        evidence,
      };
    }
    if (/\+0x247af2d/i.test(crashes)) {
      evidence.push('crashes.log: +0x247af2d');
      return {
        ...base,
        id: 'custom-resolution',
        title: T('Resolução personalizada não suportada nesta build'),
        cause: T('A build do {port} não aceitou a resolução definida no settings.ini ao iniciar (corrigido nas versões mais novas).'),
        steps: [reinstallStep, T('Volte a resolução para o padrão do jogo (remove o efeito da linha resolution do settings.ini).'), T('Ou atualize o {port}.')],
        actions: [
          reinstall,
          { id: 'reset-resolution', label: T('Voltar a resolução para o padrão'), description: T('Grava resolution = default no settings.ini.'), done: !gameSettings.resolution || gameSettings.resolution === 'default' },
          { id: 'open-updates', label: T('Abrir Atualizações'), description: T('Ver se há versão mais nova.') },
        ],
        evidence,
      };
    }
  }

  // Memória virtual/commit esgotados (VODKA): o erro 1455 do Windows e o 0x8007000E de alocação.
  const cppException = code === -520026781; // 0xE06D7363
  const commitFailure =
    /os error 1455|paging file is too small|windows commit limit reached|llvm error: out of memory/i.test(logs) ||
    (cppException && /8007000e|bad_alloc|out of memory/i.test(logs));
  if (commitFailure) {
    evidence.push(T('O log mostra erro 1455/memória virtual esgotada.'));
    return {
      ...base,
      id: 'pagefile-commit',
      title: T('Acabou a memória virtual do Windows (pagefile)'),
      cause: T('O limite de commit do Windows esgotou (erro 1455 / 0x8007000E): o jogo e o compilador de shaders precisam de um pagefile gerenciado com folga.'),
      steps: [
        T('Coloque o pagefile no automático do Windows (ação abaixo) e reinicie o Windows.'),
        T('Mantenha ~20 GB livres no disco do Windows e feche apps pesados antes de jogar.'),
      ],
      actions: [
        {
          id: 'pagefile-system-managed',
          label: T('Colocar o pagefile no automático'),
          description: T('Pede administrador e vale depois de reiniciar o Windows.'),
        },
        zipLogs,
        { id: 'open-logs', label: T('Abrir a pasta de logs do {port}'), description: T('play.log e pacotes gerados.') },
      ],
      evidence,
    };
  }

  // Exceção vinda do DLSS/Frame Generation (VODKA): o MFG Unlocker é o suspeito usual.
  if ((ctx.port === 'vodka' || ctx.port === 'vodka-rdna') && /unhandled exception/i.test(logs) && /(mfgunlocker|nvngx|sl\.(interposer|dlss|onnx))/i.test(logs)) {
    evidence.push(T('A exceção do log aponta DLSS/MFG (Streamline/MFG Unlocker/NVNGX).'));
    return {
      ...base,
      id: 'dlss-mfg-crash',
      title: T('O fechamento veio do DLSS/geração de quadros'),
      cause: T('A exceção que fechou o jogo saiu do caminho do DLSS/Streamline (MFG Unlocker ou NVNGX). Desligar o MFG Unlocker ou a geração de quadros costuma resolver.'),
      steps: [
        T('Desligue o MFG Unlocker (ação abaixo) ou a geração de quadros nos ajustes do jogo e teste.'),
        T('Atualize o driver NVIDIA se o fechamento persistir.'),
      ],
      actions: [
        {
          id: 'disable-mfg-unlocker',
          label: T('Desligar o MFG Unlocker'),
          description: T('Grava useMfgUnlocker = false no launcher-config do Vodka Continued (o menu de configurações dele).'),
        },
        zipLogs,
        { id: 'open-logs', label: T('Abrir a pasta de logs do {port}'), description: T('play.log e pacotes gerados.') },
      ],
      evidence,
    };
  }

  // Parada do jogo (int3) num ponto que o guia não lista: com stream_budget manual, vale testar o automático,
  // porque o guia liga budgets baixos a paradas do próprio jogo. É uma sugestão, não a causa confirmada.
  const isBreakpoint = code === CODES.breakpoint;
  const manualBudget = isBreakpoint && /^\d+$/.test(streamBudget ?? '');
  if (manualBudget) evidence.push(`stream_budget = ${streamBudget}`);
  return {
    ...base,
    id: 'unknown',
    title: T('O jogo fechou com o código {v0} ({v1})', { v0: code, v1: hex(code) }),
    cause: T('Este erro não está no guia de erros comuns. O play.log e o crashes.log costumam ter os detalhes.'),
    steps: [
      ...(isBreakpoint ? [reinstallStep] : []),
      ...(manualBudget ? [T('O options.ini tem stream_budget = {v0}. O guia do {port} liga valores manuais abaixo do automático a paradas do próprio jogo: vale testar com default.', { v0: streamBudget ?? '' })] : []),
      T('Veja o play.log em Meu jogo.'),
      T('Gere o pacote de logs e relate em git.larpcity.xyz/larpcity/larp/issues, conferindo antes se não há dados pessoais.'),
    ],
    actions: [
      ...(isBreakpoint ? [reinstall] : []),
      ...(manualBudget ? [{ id: 'stream-budget-default' as const, label: T('Memória de texturas no automático'), description: T('Volta o stream_budget ao valor que o {port} escolhe para a sua placa.') }] : []),
      ...(isBreakpoint ? [] : [rtOff, safe]),
      zipLogs,
      ...(isBreakpoint ? [rtOff, safe] : []),
      { id: 'open-logs', label: T('Abrir a pasta de logs do {port}'), description: T('play.log e pacotes gerados.') },
    ],
    evidence,
  };
}

/** Preferência de GPU do Windows para um executável (HKCU, por usuário). */
const GPU_PREF_KEY = process.env.VICE_STATION_TEST_GPU_PREF_KEY ?? 'HKCU\\Software\\Microsoft\\DirectX\\UserGpuPreferences';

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
  // VODKA: "vodka.exe nvprofile" não tem leitura; grava o que puder sem administrador e responde pelo código:
  // 0 gravado, 3 nada a fazer (já está), 2 precisa de administrador (ainda não está), 1 falhou.
  if (fixedHeapExe(larpExe)) {
    const exe = path.basename(larpExe).toLowerCase();
    try {
      await execFileAsync(larpExe, ['nvprofile'], { windowsHide: true, timeout: 30000, cwd: path.dirname(larpExe) });
      return { available: true, mb: VODKA_HEAP_MB, text: `${exe}: shader heap ${VODKA_HEAP_MB} MiB` };
    } catch (error) {
      const code = (error as { code?: unknown }).code;
      if (code === 3) return { available: true, mb: VODKA_HEAP_MB, text: `${exe}: shader heap ${VODKA_HEAP_MB} MiB` };
      if (code === 2) return { available: true, mb: null, text: `${exe} nvprofile: administrator rights needed` };
      return { available: false, mb: null, text: `${exe} nvprofile: ${typeof code === 'number' ? code : '?'}` };
    }
  }
  try {
    const { stdout } = await execFileAsync(larpExe, ['nv-profile'], { windowsHide: true, timeout: 30000, cwd: path.dirname(larpExe) });
    return { available: true, ...parseNvHeap(stdout) };
  } catch (error) {
    const out = `${(error as { stdout?: string }).stdout ?? ''}${(error as { stderr?: string }).stderr ?? ''}`.trim();
    return { available: false, mb: null, text: out.split(/\r?\n/)[0] ?? '' };
  }
}

export function parseNvHeap(stdout: string): { mb: number | null; text: string } {
  const line = stdout.split(/\r?\n/).find(l => /^(larp|clancy|suspect[\w-]*|victory-suspect|victory-nvidia)\.exe:/i.test(l.trim())) ?? stdout.trim().split(/\r?\n/)[0] ?? '';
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
  const vodka = fixedHeapExe(larpExe);
  const exeName = path.basename(larpExe).toLowerCase();
  if (vodka) mb = VODKA_HEAP_MB;
  const command = vodka ? `${exeName} nvprofile` : `${exeName} nv-profile --mb ${mb}`;
  const inner = [
    `$host.UI.RawUI.WindowTitle = 'VIceStation - shader heap NVIDIA'`,
    `Write-Host 'VIceStation: configurando o shader heap do driver NVIDIA para ${mb} MiB' -ForegroundColor Cyan`,
    `Write-Host ('> ${command}')`,
    `Set-Location -LiteralPath ${q(path.dirname(larpExe))}`,
    vodka ? `& ${q(larpExe)} nvprofile` : `& ${q(larpExe)} nv-profile --mb ${mb}`,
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
    if (e.code === 1223 || /cancel/i.test(e.stderr ?? '')) throw new Error(T('A execução como administrador foi cancelada no aviso do Windows.'));
    if (vodka) throw new Error(T('{v0} nvprofile falhou (código {v1}).', { v0: exeName, v1: e.code ?? '?' }));
    throw new Error(T('larp.exe nv-profile --mb {v0} falhou (código {v1}).', { v0: mb, v1: e.code ?? '?' }).replaceAll('larp.exe', exeName));
  }
  const after = await nvHeapStatus(larpExe);
  if (after.mb !== mb) throw new Error(T('O comando terminou, mas o driver informa: {v0}.', { v0: after.text || 'sem resposta' }));
  return after.text;
}

export interface CheckContext {
  larpDir: string;
  gpus: GpuDetails[];
  profile: Profile | null;
  gameExePath: string | null;
  /** RAM do PC (GB), para a conta do pagefile mínimo; null = não medida. */
  ramGB?: number | null;
}

/** Lê um valor do registro via PowerShell (Get-ItemPropertyValue); null quando não lê. */
async function psRegistryValue(key: string, name: string): Promise<string | null> {
  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', `(Get-ItemPropertyValue -Path '${key}' -Name '${name}' -ErrorAction Stop)`],
      { windowsHide: true, timeout: 15000 },
    );
    return stdout.trim();
  } catch {
    return null;
  }
}

export type PagefileState = { kind: 'managed' } | { kind: 'custom'; mb: number } | { kind: 'none' };

/** Parse do PagingFiles como o PC Setup do VODKA: entrada sem tamanhos fixos = gerido pelo sistema. */
export function parsePagingFiles(raw: string | null): PagefileState | null {
  if (raw === null) return null;
  const limits = new Map<string, number>();
  for (const entry of raw.split(/\r?\n|\u0000|\\0/).map(s => s.trim()).filter(Boolean)) {
    const clean = entry.replace(/^\\\?\?\\/, '');
    if (clean.startsWith('?')) return { kind: 'managed' };
    const parts = clean.trim().split(/\s+/);
    const maximum = Number(parts.at(-1));
    if (!Number.isFinite(maximum)) return { kind: 'managed' };
    let initial = 0;
    let filePath = parts.slice(0, -1).join(' ');
    if (parts.length >= 3 && Number.isFinite(Number(parts.at(-2)))) {
      initial = Number(parts.at(-2));
      filePath = parts.slice(0, -2).join(' ');
    }
    if (initial === 0 && maximum === 0) return { kind: 'managed' };
    const key = filePath.toLowerCase();
    limits.set(key, Math.max(limits.get(key) ?? 0, maximum));
  }
  if (!limits.size) return { kind: 'none' };
  return { kind: 'custom', mb: [...limits.values()].reduce((a, b) => a + b, 0) };
}

async function pagefileStatus(): Promise<{ state: PagefileState | null; drives: string[] }> {
  const raw = await psRegistryValue('HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Memory Management', 'PagingFiles');
  const state = parsePagingFiles(raw);
  const drives: string[] = [];
  if (raw) {
    for (const entry of raw.split(/\r?\n|\u0000|\\0/)) {
      const m = /([a-zA-Z]):\\/.exec(entry.replace(/^\\\?\?\\/, ''));
      if (m) {
        const d = `${m[1].toUpperCase()}:`;
        if (!drives.includes(d)) drives.push(d);
      }
    }
  }
  if (!drives.length) drives.push(`${(process.env.SystemDrive ?? 'C:').replace(/:$/, '')}:`);
  return { state, drives };
}

async function hagsStatus(): Promise<number | null> {
  const raw = await psRegistryValue('HKLM:\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers', 'HwSchMode');
  if (raw === null || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

async function runningProcessNames(): Promise<Set<string>> {
  try {
    const { stdout } = await execFileAsync('tasklist.exe', ['/FO', 'CSV', '/NH'], { windowsHide: true, timeout: 15000, maxBuffer: 8 * 1024 * 1024 });
    const names = new Set<string>();
    for (const line of stdout.split(/\r?\n/)) {
      const first = line.split('","')[0]?.replace(/^"/, '').toLowerCase();
      if (first) names.add(first);
    }
    return names;
  } catch {
    return new Set();
  }
}

/** Programas que remapeiam o controle (podem trocar botões ou duplicá-los) — PC Setup do VODKA. */
const REMAPPERS: [string, string][] = [
  ['ds4windows.exe', 'DS4Windows'],
  ['dsx.exe', 'DSX'],
  ['rewasd.exe', 'reWASD'],
  ['rewasdengine.exe', 'reWASD'],
  ['x360ce.exe', 'x360ce'],
  ['joytokey.exe', 'JoyToKey'],
  ['antimicrox.exe', 'AntiMicroX'],
];
const OVERLAY_APPS: [string, string][] = [
  ['rtss.exe', 'RivaTuner Statistics Server'],
  ['msiafterburner.exe', 'MSI Afterburner'],
];

const LEGIT_SHADER_RE = /^[0-9a-f]{16}\.(compute|pixel|vertex|mesh)\.(dxil|views|interface|cbvs|srvs|tsrvs|tuavs)$/i;

/** Auditoria da pasta shader-replace de um port VODKA: arquivos de outros pacotes (Victory etc.). */
export function auditForeignShaders(dir: string): { exists: boolean; marker: boolean; foreign: string[]; legit: number; sourceTree: boolean } {
  let names: string[];
  try {
    names = fs.readdirSync(dir).filter(f => fs.statSync(path.join(dir, f)).isFile());
  } catch {
    return { exists: false, marker: false, foreign: [], legit: 0, sourceTree: false };
  }
  const sourceTree = names.some(f => /\.hlsl$/i.test(f));
  let legit = 0;
  const foreign: string[] = [];
  for (const name of names) {
    if (sourceTree) {
      legit++;
      continue;
    }
    if (name.toLowerCase() === '.shader-pack-version') {
      foreign.push(name);
      continue;
    }
    if (LEGIT_SHADER_RE.test(name)) legit++;
    else if (/\.dxil$/i.test(name)) foreign.push(name);
  }
  return { exists: true, marker: names.some(f => f.toLowerCase() === '.shader-pack-version'), foreign, legit, sourceTree };
}

/** Pasta shader-replace efetiva de um port VODKA (a do launcher-config quando existe, senão a do port). */
export function foreignShaderDir(larpDir: string): string {
  const launch = readLaunchOptions(larpDir);
  return launch.shaderReplace && fs.existsSync(launch.shaderReplace) ? launch.shaderReplace : path.join(larpDir, 'shader-replace');
}

/** Remove só os arquivos estrangeiros da pasta shader-replace. Devolve quantos saíram. */
export function removeForeignShaders(larpDir: string): number {
  const dir = foreignShaderDir(larpDir);
  const audit = auditForeignShaders(dir);
  let removed = 0;
  for (const name of audit.foreign) {
    try {
      fs.unlinkSync(path.join(dir, name));
      removed++;
    } catch {
      /* arquivo travado: segue */
    }
  }
  return removed;
}

/** PowerShell elevado (UAC) como o nv-profile: roda as linhas, mostra o resultado e fecha sozinho. */
async function runElevated(lines: string[], failMessage: (code: unknown) => string): Promise<void> {
  const inner = [...lines, '$code = $LASTEXITCODE', `if ($code -eq 0) { Write-Host 'Pronto. Esta janela fecha em 6 segundos.' -ForegroundColor Green } else { Write-Host "Falhou (codigo $code). Esta janela fecha em 15 segundos." -ForegroundColor Red; Start-Sleep -Seconds 9 }`, 'Start-Sleep -Seconds 6', 'exit $code'].join('; ');
  const encoded = Buffer.from(inner, 'utf16le').toString('base64');
  const outer = `try { $p = Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass','-EncodedCommand','${encoded}') -Verb RunAs -Wait -PassThru -ErrorAction Stop; exit $p.ExitCode } catch { Write-Error $_.Exception.Message; exit 1223 }`;
  try {
    await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', outer], { windowsHide: true, timeout: 5 * 60000 });
  } catch (error) {
    const e = error as { code?: unknown; stderr?: string; message?: string };
    if (e.code === 1223 || /cancel/i.test(e.stderr ?? '')) throw new Error(T('A execução como administrador foi cancelada no aviso do Windows.'));
    throw new Error(failMessage(e.code ?? '?'));
  }
}

/** Coloca o pagefile em gerenciamento automático do Windows (precisa de reiniciar para valer). */
export async function runPagefileManaged(): Promise<void> {
  await runElevated([
    `$host.UI.RawUI.WindowTitle = 'VIceStation - pagefile'`,
    `Write-Host 'VIceStation: pagefile gerenciado pelo Windows (AutomaticManagedPagefile).' -ForegroundColor Green`,
    `Get-CimInstance Win32_ComputerSystem | Set-CimInstance -Property @{AutomaticManagedPagefile=$true}`,
    `$code = 0`,
  ], code => T('Não foi possível colocar o pagefile no automático (código {v0}).', { v0: String(code) }));
  const after = await pagefileStatus();
  if (after.state?.kind !== 'managed') throw new Error(T('O comando terminou, mas o pagefile não está no automático. Reinicie o Windows e confira em Diagnóstico.'));
}

/** Liga o agendamento de GPU acelerado por hardware (HAGS) — necessário para gerar quadros DLSS. */
export async function runHagsOn(): Promise<void> {
  await runElevated([
    `$host.UI.RawUI.WindowTitle = 'VIceStation - HAGS'`,
    `Write-Host 'VIceStation: HAGS (agendamento de GPU) ligado.' -ForegroundColor Green`,
    `New-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers' -Name HwSchMode -Value 2 -PropertyType DWord -Force | Out-Null`,
    `$code = 0`,
  ], code => T('Não foi possível ligar o HAGS (código {v0}).', { v0: String(code) }));
  if ((await hagsStatus()) !== 2) throw new Error(T('O comando terminou, mas o HAGS não ligou. Reinicie o Windows e confira em Diagnóstico.'));
}

function freeSpaceGB(target: string): number | null {
  try {
    const st = fs.statfsSync(target);
    return (Number(st.bavail) * Number(st.bsize)) / 1024 ** 3;
  } catch {
    return null;
  }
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
  const main = primaryGpu(ctx.gpus);
  const vram = main?.vramGB ?? null;

  // A placa tem o que o LARP exige? Só afirma pelo nome o que é certo (família sem DirectX 12 Ultimate).
  const support = gpuSupport(main);
  if (main && support.status !== 'unknown') {
    checks.push({
      id: 'gpu-support',
      status: support.status === 'ok' ? 'ok' : 'problem',
      title: T('Placa de vídeo ({v0})', { v0: main.name }),
      detail:
        support.status === 'ok'
          ? T('Placa com DirectX 12 Ultimate, que o {port} exige (mesh shaders, shader model 6.6 e ray tracing).')
          : T('A {v0} é da família {v1}, que não tem os recursos do DirectX 12 Ultimate que o {port} exige (mesh shaders, shader model 6.6, ray tracing, enhanced barriers). O jogo fecha logo ao abrir, e nenhum ajuste resolve. É preciso uma placa como NVIDIA RTX 20 ou mais nova, AMD RX 6000 ou mais nova, ou Intel Arc.', { v0: main.name, v1: support.family }),
      actions: [],
    });
  }

  if (nvidia && larpPaths(ctx.larpDir).port !== 'cnf') {
    const port: LarpPort = isVodkaExe(exe) ? 'vodka' : isClancyExe(exe) ? 'clancy' : isBogdyExe(exe) ? 'bogdy' : larpPaths(ctx.larpDir).port;
    const want = wantsBigHeap(port, exe) ? VODKA_HEAP_MB : recommendedHeapMb(nvidia.vramGB);
    const st = await nvHeapStatus(exe);
    const action = nvProfileAction(port, want, st.mb === want, port === 'vodka' || port === 'suspect' || port === 'bogdy' ? path.basename(exe) : undefined);
    checks.push({
      id: 'nv-heap',
      status: !st.available ? 'info' : st.mb === want ? 'ok' : st.mb === null ? 'problem' : 'warn',
      title: T('Shader heap do driver NVIDIA'),
      detail: !st.available
        ? T('Não foi possível consultar o driver ({v0}).', { v0: st.text || T('larp.exe nv-profile não respondeu') })
        : st.mb === want
          ? T('{v0} MiB, o recomendado para {v1}{v2}.', { v0: st.mb, v1: nvidia.name, v2: nvidia.vramGB ? ` (${nvidia.vramGB} GB)` : '' })
          : st.mb === null
            ? T('Ainda no padrão do driver (512 MiB). É a causa do fechamento com o código -2005270523 (0x887A0005, Device Removed) depois da tela de carregamento. Recomendado: {v0} MiB{v1}.', {
                v0: want,
                v1: nvidia.vramGB ? T(' para {v0} GB de VRAM', { v0: nvidia.vramGB }) : '',
              })
            : T('{v0} MiB; o recomendado para {v1} GB de VRAM é {v2} MiB.', { v0: st.mb, v1: nvidia.vramGB ?? '?', v2: want }),
      actions: st.available ? [action] : [],
    });
  }

  if (vram !== null && vram <= 12) {
    const budget = Number(budgetOf(ctx.larpDir, options));
    const budgetOk = Number.isFinite(budget) && budget > 0 && budget <= 2500;
    const seriesS = ctx.profile === 'series-s';
    checks.push({
      id: 'vram',
      status: seriesS && budgetOk ? 'ok' : 'warn',
      title: T('Memória de vídeo ({v0} GB)', { v0: vram }),
      detail:
        seriesS && budgetOk
          ? T('Perfil Series S e stream_budget = {v0}, como o guia recomenda para placas de 8 a 12 GB.', { v0: budget })
          : T('Em placas de 8 a 12 GB o guia recomenda o perfil Series S e stream_budget = 2500 no options.ini, para evitar falta de VRAM e o Device Removed.'),
      actions: [
        { id: 'series-s', label: T('Usar o perfil Series S'), description: T('Perfil mais leve.'), done: seriesS },
        { id: 'stream-budget-2500', label: T('Limitar a memória de texturas a {v0} MB', { v0: 2500 }), description: T('Limita o streaming de texturas a 2500 MB.'), done: budgetOk },
      ],
    });
  }

  if (isHybrid(ctx.gpus)) {
    const hp = await gpuHighPerformance(exe);
    const dedicated = primaryGpu(ctx.gpus)?.name ?? '';
    checks.push({
      id: 'hybrid-gpu',
      status: hp ? 'ok' : 'warn',
      title: T('Placa de vídeo usada pelo jogo'),
      detail: hp
        ? T('O Windows está configurado para rodar o jogo na placa dedicada ({v0}).', { v0: dedicated })
        : T('Este PC tem placa integrada e dedicada ({v0}). Sem a preferência de alto desempenho, o jogo pode rodar na integrada, ficar lento ou fechar com -1073740791 (WaterTarget). O VIceStation grava essa preferência sozinho ao jogar, se a opção estiver ligada em Configurações.', { v0: dedicated }),
      actions: [{ id: 'gpu-high-performance', label: T('Usar a GPU de alto desempenho'), description: T('Grava a preferência do Windows para o larp.exe.'), done: hp }],
    });
  }

  // Sombras com ray tracing das luzes locais acima de Baixo: blocos quadrados (larpcity/larp#2806).
  let picture: Record<string, string> = {};
  try {
    picture = parseSettings(fs.readFileSync(settingsFile(ctx.larpDir), 'utf8'), settingsPortOf(ctx.larpDir));
  } catch {
    /* sem settings.ini: o jogo usa o próprio valor, Baixo no Series X */
  }
  const rtLocal = picture.rt_local_shadows ?? 'default';
  const rtLocalOk = rtLocal === 'default' || rtLocal === 'low';
  checks.push({
    id: 'rt-local-shadows',
    status: rtLocalOk ? 'ok' : 'problem',
    title: T('Sombras com ray tracing das luzes locais'),
    detail: rtLocalOk
      ? T('Em Baixo ou no padrão do jogo: sem os blocos quadrados nas sombras.')
      : T('Está em {v0}. Acima de Baixo, o {port} desenha blocos quadrados nas sombras perto de lâmpadas, em lugares fechados e à noite (larpcity/larp#2806). Volte para Baixo e reinicie o jogo.', { v0: rtLocal }),
    actions: rtLocalOk ? [] : [{ id: 'rt-local-low', label: T('Usar Baixo em rt_local_shadows'), description: T('Grava rt_local_shadows = low no settings.ini. Vale depois de reiniciar o jogo.') }],
  });

  const ttdb = ttdbStatus(ctx.gameExePath);
  if (ttdb.file) {
    checks.push({
      id: 'ttdb',
      status: ttdb.ok ? 'ok' : 'problem',
      title: T('Banco de texturas do jogo'),
      detail: ttdb.ok
        ? T('data\\ttdb\\graphics\\ttdb_graphics.ttpf presente e com o tamanho certo.')
        : ttdb.size === null
          ? T('Falta data\\ttdb\\graphics\\ttdb_graphics.ttpf na pasta do jogo: o jogo fecha depois da tela de título (-2147483645). Refaça a cópia do jogo.')
          : T('ttdb_graphics.ttpf tem {v0} bytes; o esperado é {v1}. A cópia do jogo parece incompleta.', { v0: ttdb.size, v1: TTDB_SIZE }),
      actions: ttdb.ok ? [] : [{ id: 'open-game-folder', label: T('Abrir a pasta do jogo'), description: T('Para conferir os arquivos.') }],
    });
  }

  // ---- Verificações do PC Setup do VODKA (pagefile, driver, HAGS, arquivos, shaders, apps) ----
  const port = larpPaths(ctx.larpDir).port;
  const pagefileAction: DiagnosisAction = {
    id: 'pagefile-system-managed',
    label: T('Colocar o pagefile no automático'),
    description: T('Pede administrador e vale depois de reiniciar o Windows.'),
  };
  const pf = await pagefileStatus();
  if (pf.state) {
    const ramMb = (ctx.ramGB ?? 0) * 1024;
    const wantedMb = Math.max(36 * 1024 - ramMb, 16 * 1024);
    if (pf.state.kind === 'managed') {
      const free = pf.drives.map(d => freeSpaceGB(`${d}\\`)).find(v => v !== null) ?? null;
      checks.push({
        id: 'pagefile',
        status: free !== null && free < 20 ? 'warn' : 'ok',
        title: T('Arquivo de paginação (pagefile)'),
        detail: free !== null && free < 20
          ? T('Gerenciado pelo Windows, mas só {v0} GB livres no disco: o Windows precisa de ~20 GB livres para crescer o pagefile, senão o jogo pode fechar com o erro 1455.', { v0: Math.round(free) })
          : T('Gerenciado pelo Windows: ele cresce quando o jogo precisa de memória.'),
        actions: [],
      });
    } else if (pf.state.kind === 'custom') {
      const small = pf.state.mb < wantedMb;
      checks.push({
        id: 'pagefile',
        status: small ? 'problem' : 'ok',
        title: T('Arquivo de paginação (pagefile)'),
        detail: small
          ? T('Fixo e pequeno (até {v0} GB; limite de commit ~{v1} GB). O jogo e o compilador de shaders podem fechar com o erro 1455 / 0x8007000E quando a memória virtual acaba.', { v0: Math.round(pf.state.mb / 1024), v1: Math.round((ramMb + pf.state.mb) / 1024) })
          : T('Fixo em até {v0} GB, dentro do mínimo recomendado para este PC.', { v0: Math.round(pf.state.mb / 1024) }),
        actions: small ? [pagefileAction] : [],
      });
    } else {
      checks.push({
        id: 'pagefile',
        status: 'problem',
        title: T('Arquivo de paginação (pagefile)'),
        detail: T('Desligado. O jogo precisa de um: sem ele, fechamentos com o erro 1455 são prováveis.'),
        actions: [pagefileAction],
      });
    }
  }

  if (nvidia) {
    const m = /(\d+)\.(\d+)/.exec(nvidia.driver ?? '');
    if (m && Number(m[1]) >= 400) {
      const cur = `${Number(m[1])}.${Number(m[2])}`;
      // Dados do Vodka Continued 1.1.2: com a geração de quadros DLSS, o jogo fecha dentro do driver 621 muito mais que no 617.
      const crashy = Number(m[1]) >= 621 && port === 'vodka' && larpPaths(ctx.larpDir).continued && usesDlssFrames(ctx.larpDir);
      const outdated = Number(m[1]) * 1000 + Number(m[2]) < 572 * 1000 + 16;
      checks.push({
        id: 'driver',
        status: outdated || crashy ? 'warn' : 'ok',
        title: T('Driver NVIDIA ({v0})', { v0: cur }),
        detail: outdated
          ? T('Mais antigo que 572.16: atualize para o DLSS 4 / geração de quadros e menos resets do driver.')
          : crashy
          ? T('Os drivers 621 ou mais novos fecham o jogo bem mais vezes no Vodka Continued com a geração de quadros DLSS ligada. Se acontecer com você, desligue a geração de quadros ou instale o driver 617.42.')
          : T('Versão {v0}, dentro do recomendado (572.16 ou mais novo).', { v0: cur }),
        actions: outdated ? [{ id: 'open-driver-page', label: T('Baixar o driver mais novo'), description: T('Abre a página de drivers da NVIDIA.') }] : [],
      });
    }
  }

  const hags = await hagsStatus();
  if (hags !== null) {
    checks.push({
      id: 'hags',
      status: hags === 2 ? 'ok' : 'warn',
      title: T('Agendamento de GPU (HAGS)'),
      detail: hags === 2
        ? T('Ligado, como a geração de quadros DLSS exige.')
        : T('Desligado: a geração de quadros DLSS não roda sem ele.'),
      actions: hags === 2 ? [] : [{ id: 'hags-on', label: T('Ligar o HAGS'), description: T('Grava HwSchMode = 2 no registro (administrador) e vale depois de reiniciar o Windows.') }],
    });
  }

  if (ctx.gameExePath) {
    const gameDir = path.dirname(ctx.gameExePath);
    let headerOk = false;
    try {
      const fd = fs.openSync(ctx.gameExePath, 'r');
      try {
        const buf = Buffer.alloc(2);
        fs.readSync(fd, buf, 0, 2, 0);
        headerOk = buf[0] === 0x4d && buf[1] === 0x5a;
      } finally {
        fs.closeSync(fd);
      }
    } catch {
      headerOk = false;
    }
    const appdataOk = fs.existsSync(path.join(gameDir, 'appdata0.rpf'));
    if (!headerOk || !appdataOk) {
      checks.push({
        id: 'gamefiles',
        status: 'problem',
        title: T('Arquivos do jogo'),
        detail: !headerOk
          ? T('Não deu para ler um cabeçalho válido do executável do jogo. Confira a pasta do jogo e a cópia dos arquivos.')
          : T('Falta appdata0.rpf ao lado do executável do jogo. Refaça a cópia do jogo.'),
        actions: [{ id: 'open-game-folder', label: T('Abrir a pasta do jogo'), description: T('Para conferir os arquivos.') }],
      });
    }
  }

  if (port === 'vodka' || port === 'vodka-rdna') {
    const dir = foreignShaderDir(ctx.larpDir);
    const audit = auditForeignShaders(dir);
    if (!audit.exists) {
      checks.push({
        id: 'foreign-shaders',
        status: 'problem',
        title: T('Substituições de shaders'),
        detail: T('A pasta shader-replace não está ao lado do vodka-continued.exe. Extraia o vodka-continued-win64.zip inteiro numa pasta só.'),
        actions: [],
      });
    } else if (audit.foreign.length) {
      checks.push({
        id: 'foreign-shaders',
        status: 'problem',
        title: T('Substituições de shaders'),
        detail: audit.marker
          ? T('Encontrados {v0} arquivo(s) de outro pacote de shaders (Victory/ReVictory, pelo marcador .shader-pack-version): misturar pacotes causa pipelines faltando e mundo 3D preto.', { v0: audit.foreign.length })
          : T('Encontrados {v0} arquivo(s) .dxil que não são do pacote do Vodka Continued: misturar pacotes de outros forks causa pipelines faltando e mundo 3D preto.', { v0: audit.foreign.length }),
        actions: [{ id: 'remove-foreign-shaders', label: T('Remover os arquivos estrangeiros'), description: T('Apaga só os arquivos que não são do pacote do Vodka Continued na pasta shader-replace.') }],
      });
    } else if (audit.legit === 0 && !audit.sourceTree) {
      checks.push({
        id: 'foreign-shaders',
        status: 'problem',
        title: T('Substituições de shaders'),
        detail: T('A pasta shader-replace não tem nenhum arquivo de shader do Vodka Continued. Extraia shader-replace do vodka-continued-win64.zip de novo.'),
        actions: [],
      });
    }
  }

  const procs = await runningProcessNames();
  const remappers = REMAPPERS.filter(([exe]) => procs.has(exe)).map(([, name]) => name);
  if (remappers.length) {
    checks.push({
      id: 'remappers',
      status: 'warn',
      title: T('Remapeadores de controle'),
      detail: T('{v0} rodando: pode trocar gatilhos/botões ou enviar cada botão duas vezes. Feche-o ao jogar (o Vodka Continued lê os controles Xbox, PlayStation e a maioria dos outros direto).', { v0: remappers.join(', ') }),
      actions: [],
    });
  }
  const overlays = OVERLAY_APPS.filter(([exe]) => procs.has(exe)).map(([, name]) => name);
  if (overlays.length) {
    checks.push({
      id: 'overlays',
      status: 'warn',
      title: T('Overlays'),
      detail: T('{v0} rodando: o overlay dele pode travar a geração de quadros ou custar frames. Feche-o se houver problema.', { v0: overlays.join(', ') }),
      actions: [],
    });
  }

  const memoryNotes: string[] = [];
  let memoryStatus: TroubleshootCheck['status'] = 'ok';
  if (ctx.ramGB != null && ctx.ramGB > 0) {
    if (ctx.ramGB < 16) {
      memoryStatus = 'warn';
      memoryNotes.push(T('{v0} GB de RAM: 16 GB ou mais são necessários; mantenha o pagefile no automático e feche outros apps.', { v0: Math.round(ctx.ramGB) }));
    } else memoryNotes.push(T('{v0} GB de RAM.', { v0: Math.round(ctx.ramGB) }));
  }
  const freeCache = freeSpaceGB(ctx.larpDir);
  if (freeCache !== null) {
    if (freeCache < 20) {
      memoryStatus = 'warn';
      memoryNotes.push(T('Só {v0} GB livres no disco do cache de shaders: mantenha pelo menos 20 GB livres.', { v0: Math.round(freeCache) }));
    } else memoryNotes.push(T('{v0} GB livres no disco do cache de shaders.', { v0: Math.round(freeCache) }));
  }
  if (memoryNotes.length) {
    checks.push({
      id: 'memory-disk',
      status: memoryStatus,
      title: T('Memória e disco'),
      detail: memoryNotes.join(' '),
      actions: [],
    });
  }

  return checks;
}

/** Geração de quadros do DLSS ligada nos ajustes do jogo. */
function usesDlssFrames(dir: string): boolean {
  const v = readGameSettings(dir, null).values;
  return ['2x', '3x', '4x'].includes(v.frame_generation) && ['dlss', 'default'].includes(v.frame_generator || 'default');
}

export async function runZipLogs(larpExe: string, larpDir: string): Promise<string | null> {
  // O Vodka Continued, o Tequila, o Suspect e o motor nativo do LMB: o VIceStation monta o pacote (logs + configurações) com o tar.exe.
  const p = larpPaths(larpDir);
  if (isVodkaExe(larpExe) || p.port === 'suspect' || p.port === 'tequila' || p.port === 'mandy' || p.mode === 'native') {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const zip = path.join(p.logsDir, `${isVodkaExe(larpExe) ? 'vodka' : p.port}-logs-${stamp}.zip`);
    const candidates: string[] = [
      path.join('logs', 'play.log'),
      path.join('logs', 'play.log.err'),
      path.join('logs', 'crashes.log'),
      path.join(titleDir(larpDir), 'crashes.log'),
      'options.ini',
      'BUILD.txt',
      'launcher-config.json',
      'suspect.toml',
      'lmb.toml',
      path.join(titleDir(larpDir), 'settings.ini'),
      path.join(titleDir(larpDir), 'menu_style.ini'),
      'controls.ini',
    ];
    try {
      const gameDir = fs.readFileSync(p.gameDirTxt, 'utf8').replace(/^﻿/, '').split(/\r?\n/)[0].trim();
      if (gameDir) candidates.push(p.continued ? continuedBindingFile(larpDir, gameDir) : path.join(gameDir, 'bindings.ini'));
    } catch {
      /* sem pasta do jogo registrada */
    }
    const files = candidates.filter(f => {
      try {
        return fs.statSync(path.isAbsolute(f) ? f : path.join(larpDir, f)).isFile();
      } catch {
        return false;
      }
    });
    if (!files.length) return null;
    const relFiles = files
      .map(f => (path.isAbsolute(f) ? path.relative(larpDir, f) : f))
      .filter(f => f && !f.startsWith('..'));
    if (!relFiles.length) return null;
    try {
      fs.mkdirSync(p.logsDir, { recursive: true });
      const tar = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe');
      await execFileAsync(tar, ['-a', '-cf', zip, '-C', larpDir, ...relFiles], { windowsHide: true, timeout: 120000 });
      return fs.existsSync(zip) ? zip : null;
    } catch {
      return null;
    }
  }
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
