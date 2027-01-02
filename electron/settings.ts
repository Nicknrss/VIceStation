/**
 * Configurações persistentes do VIceStation, guardadas pelo main process em
 * %APPDATA%/vice-station/settings.json.
 *
 * - Escrita atômica (arquivo temporário + rename) para não corromper o JSON se o app fechar no meio.
 * - Um arquivo corrompido é preservado como settings.corrupt-<data>.json e substituído pelos padrões.
 * - Toda entrada é normalizada: valores inválidos voltam ao padrão em vez de quebrar a interface.
 */
import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { INPUT_MODES, LOCALES, PALETTES, type InputMode, PORTS, type LarpPort, type Palette, type GpuDetails, type LegacyLocalData, type Locale, type Settings, type SettingsPatch, type SystemInfo, type ThemeMode } from '../shared/types';
import { hasRenderModes, RENDER_MODES, type RenderMode } from '../shared/render-mode';
import { normalizeViceMenuPad, VICEMENU_DEFAULT_PAD, VICEMENU_OLD_DEFAULT_PAD } from '../shared/vicemenu';
import { matchLocale } from '../shared/locale';
import { setMainLocale } from './i18n';
import { log } from './logger';

const DEFAULTS: Settings = {
  schemaVersion: 1,
  language: 'pt-BR',
  languageChosen: false,
  themeMode: 'system',
  palette: 'graphite',
  gameExePath: null,
  larpDir: null,
  profile: null,
  includePrereleases: false,
  autoCheckAppUpdates: true,
  autoUpdateLarp: true,
  askBeforeUpdate: true,
  hideUpdateNotices: false,
  hidePortNotices: false,
  navPlace: 'top',
  navMini: null,
  navAutoHide: true,
  larpBuildVendor: null,
  larpPort: null,
  portPromptSeen: false,
  vodkaRdnaPromptSeen: false,
  clancyPromptSeen: false,
  bogdyPromptSeen: false,
  lmbPromptSeen: false,
  suspectPromptSeen: false,
  tequilaPromptSeen: false,
  mandyPromptSeen: false,
  darnerPromptSeen: false,
  starPrompt: null,
  newsSeen: null,
  lastVersion: null,
  updatedFrom: null,
  guideSeen: false,
  achMovedSeen: false,
  editionsAsked: false,
  portNews: null,
  portCarrySaves: true,
  portParents: [],
  inputMode: 'auto',
  portModes: {},
  skipIntro: true,
  editionUltimate: false,
  editionVintage: false,
  achievementOverlay: true,
  larpHoldVersion: null,
  installParentDir: null,
  backupDir: null,
  autoBackupBeforeLaunch: true,
  autoBackupKeep: 10,
  minimizeOnLaunch: true,
  gameOnAppMonitor: true,
  gameMonitor: null,
  mapMonitor: null,
  viceMenu: true,
  exitRow: true,
  viceMenuPad: VICEMENU_DEFAULT_PAD,
  viceMenuPadV2: true,
  compatLaunch: false,
  discordPresence: true,
  gamepadNav: true,
  bigPicture: false,
  bigPictureIntro: true,
  navSounds: true,
  soundVolume: 50,
  autoTune: false,
  prepareShaders: true,
  tuneHidden: false,
  preferDedicatedGpu: true,
  systemInfo: null,
  onboarding: { completed: false, completedAt: null, appVersion: null },
  legacyImported: false,
};

let cache: Settings | null = null;

function file(): string {
  return path.join(app.getPath('userData'), 'settings.json');
}

const isLocale = (v: unknown): v is Locale => typeof v === 'string' && (LOCALES as readonly string[]).includes(v);
const isTheme = (v: unknown): v is ThemeMode => v === 'system' || v === 'light' || v === 'dark';
const isAbsPath = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && path.isAbsolute(v);

const VENDORS: GpuDetails['vendor'][] = ['NVIDIA', 'AMD', 'Intel', 'Outro'];

function guessVendor(name: string): GpuDetails['vendor'] {
  const n = name.toUpperCase();
  if (/NVIDIA|GEFORCE|RTX|GTX|QUADRO/.test(n)) return 'NVIDIA';
  if (/AMD|RADEON/.test(n)) return 'AMD';
  if (/INTEL/.test(n)) return 'Intel';
  return 'Outro';
}

const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : d);
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/**
 * Converte qualquer formato salvo (inclusive o da 0.2.6, que não tinha gpuDetails completos, cpuName etc.)
 * para o formato atual, preenchendo o que faltar. Devolve null se não houver o mínimo (os e gpu).
 */
function normalizeSystemInfo(v: unknown): SystemInfo | null {
  if (!v || typeof v !== 'object') return null;
  const r = v as Record<string, unknown>;
  if (typeof r.os !== 'string' || typeof r.gpu !== 'string') return null;
  const rawGpus = Array.isArray(r.gpuDetails) ? r.gpuDetails : [];
  const gpuDetails: GpuDetails[] = rawGpus
    .filter((g): g is Record<string, unknown> => !!g && typeof g === 'object')
    .map(g => {
      const name = str(g.name, 'GPU');
      const vendor = VENDORS.includes(g.vendor as GpuDetails['vendor']) ? (g.vendor as GpuDetails['vendor']) : guessVendor(name);
      const vramSource = g.vramSource === 'registry' || g.vramSource === 'wmi' ? g.vramSource : num(g.vramGB) != null ? 'wmi' : null;
      return { name, vendor, vramGB: num(g.vramGB), vramSource, driver: typeof g.driver === 'string' ? g.driver : null, deviceId: typeof g.deviceId === 'string' ? g.deviceId : null };
    });
  const ram = str(r.ram, '?');
  return {
    os: r.os,
    osName: str(r.osName, r.os),
    osVersion: str(r.osVersion),
    osBuild: str(r.osBuild),
    arch: str(r.arch, '?'),
    cpu: str(r.cpu, '?'),
    cpuName: str(r.cpuName, str(r.cpu, '?').split(' · ')[0]),
    physicalCores: num(r.physicalCores),
    logicalCores: num(r.logicalCores) ?? 0,
    ram,
    ramGB: num(r.ramGB) ?? (Number.parseInt(ram, 10) || 0),
    gpu: r.gpu,
    gpuDetails,
    detectedAt: str(r.detectedAt, new Date(0).toISOString()),
  };
}

function normalizePortNews(v: unknown): Settings['portNews'] {
  const n = v as { port?: unknown; version?: unknown } | null;
  const port = PORTS.find(p => p === n?.port);
  return port && typeof n?.version === 'string' ? { port, version: n.version.slice(0, 80) } : null;
}

/** Nativo ou Legacy por port; o que não for um dos dois é ignorado. */
function normalizeModes(raw: unknown): Settings['portModes'] {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return Object.fromEntries(PORTS.filter(p => hasRenderModes(p) && RENDER_MODES.includes(r[p] as RenderMode)).map(p => [p, r[p]])) as Settings['portModes'];
}

function normalize(raw: unknown): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const ob = (r.onboarding && typeof r.onboarding === 'object' ? r.onboarding : {}) as Record<string, unknown>;
  return {
    schemaVersion: 1,
    language: isLocale(r.language) ? r.language : DEFAULTS.language,
    languageChosen: r.languageChosen === true,
    themeMode: isTheme(r.themeMode) ? r.themeMode : DEFAULTS.themeMode,
    palette: PALETTES.includes(r.palette as Palette) ? (r.palette as Palette) : DEFAULTS.palette,
    gameExePath: isAbsPath(r.gameExePath) ? r.gameExePath : null,
    larpDir: isAbsPath(r.larpDir) ? r.larpDir : null,
    profile: r.profile === 'series-x' || r.profile === 'series-s' ? r.profile : null,
    includePrereleases: r.includePrereleases === true,
    autoCheckAppUpdates: r.autoCheckAppUpdates !== false,
    autoUpdateLarp: r.autoUpdateLarp !== false,
    askBeforeUpdate: r.askBeforeUpdate !== false,
    hideUpdateNotices: r.hideUpdateNotices === true,
    hidePortNotices: r.hidePortNotices === true,
    navPlace: r.navPlace === 'side' ? 'side' : 'top',
    navMini: typeof r.navMini === 'boolean' ? r.navMini : null,
    navAutoHide: r.navAutoHide !== false,
    larpHoldVersion: typeof r.larpHoldVersion === 'string' && r.larpHoldVersion ? r.larpHoldVersion : null,
    larpBuildVendor: r.larpBuildVendor === 'AMD' || r.larpBuildVendor === 'NVIDIA' || r.larpBuildVendor === 'Intel' ? r.larpBuildVendor : null,
    larpPort: PORTS.includes(r.larpPort as LarpPort) ? (r.larpPort as LarpPort) : null,
    portPromptSeen: r.portPromptSeen === true,
    vodkaRdnaPromptSeen: r.vodkaRdnaPromptSeen === true,
    clancyPromptSeen: r.clancyPromptSeen === true,
    bogdyPromptSeen: r.bogdyPromptSeen === true,
    lmbPromptSeen: r.lmbPromptSeen === true,
    suspectPromptSeen: r.suspectPromptSeen === true,
    tequilaPromptSeen: r.tequilaPromptSeen === true,
    mandyPromptSeen: r.mandyPromptSeen === true,
    darnerPromptSeen: r.darnerPromptSeen === true,
    starPrompt: r.starPrompt === 'done' || (typeof r.starPrompt === 'string' && Number.isFinite(Date.parse(r.starPrompt))) ? r.starPrompt : null,
    newsSeen: typeof r.newsSeen === 'string' ? r.newsSeen : null,
    lastVersion: typeof r.lastVersion === 'string' ? r.lastVersion : null,
    updatedFrom: typeof r.updatedFrom === 'string' ? r.updatedFrom : null,
    guideSeen: r.guideSeen === true,
    achMovedSeen: r.achMovedSeen === true,
    editionsAsked: r.editionsAsked === true,
    portNews: normalizePortNews(r.portNews),
    portCarrySaves: r.portCarrySaves !== false,
    portParents: Array.isArray(r.portParents) ? [...new Set(r.portParents.filter(isAbsPath))].slice(-12) : [],
    inputMode: INPUT_MODES.includes(r.inputMode as InputMode) ? (r.inputMode as InputMode) : 'auto',
    portModes: normalizeModes(r.portModes),
    skipIntro: r.skipIntro !== false,
    editionUltimate: r.editionUltimate === true,
    editionVintage: r.editionVintage === true,
    achievementOverlay: r.achievementOverlay !== false,
    installParentDir: isAbsPath(r.installParentDir) ? r.installParentDir : null,
    backupDir: isAbsPath(r.backupDir) ? r.backupDir : null,
    autoBackupBeforeLaunch: r.autoBackupBeforeLaunch !== false,
    minimizeOnLaunch: r.minimizeOnLaunch !== false,
    gameOnAppMonitor: r.gameOnAppMonitor !== false,
    gameMonitor: Number.isInteger(r.gameMonitor) ? (r.gameMonitor as number) : null,
    mapMonitor: Number.isInteger(r.mapMonitor) ? (r.mapMonitor as number) : null,
    // Até a 3.5.1 havia também o menu clássico (Z-ROX): quem jogava com ele passa para o VIceMenu.
    viceMenu: r.viceMenu !== false || r.modMenuAutoStart === true,
    // Novo na 4.0.1. Quem joga com o VIceMenu desligado, às vezes porque o jogo fechava, não ganha outro plugin sem pedir.
    exitRow: typeof r.exitRow === 'boolean' ? r.exitRow : r.viceMenu !== false,
    // Até a 3.4.0 o padrão era RB + ←: quem estava nele passa para o novo (RB + ↓), uma vez só.
    viceMenuPad:
      r.viceMenuPadV2 !== true && normalizeViceMenuPad(r.viceMenuPad) === VICEMENU_OLD_DEFAULT_PAD
        ? VICEMENU_DEFAULT_PAD
        : (normalizeViceMenuPad(r.viceMenuPad) ?? VICEMENU_DEFAULT_PAD),
    viceMenuPadV2: true,
    compatLaunch: r.compatLaunch === true,
    discordPresence: r.discordPresence !== false,
    gamepadNav: r.gamepadNav !== false,
    bigPicture: r.bigPicture === true,
    bigPictureIntro: r.bigPictureIntro !== false && !process.env.VICE_STATION_TEST_NO_INTRO,
    navSounds: r.navSounds !== false,
    soundVolume: Number.isInteger(r.soundVolume) && (r.soundVolume as number) >= 0 && (r.soundVolume as number) <= 100 ? (r.soundVolume as number) : 50,
    autoTune: r.autoTune === true,
    prepareShaders: r.prepareShaders !== false,
    tuneHidden: r.tuneHidden === true,
    preferDedicatedGpu: r.preferDedicatedGpu !== false,
    autoBackupKeep: Number.isInteger(r.autoBackupKeep) && (r.autoBackupKeep as number) >= 1 && (r.autoBackupKeep as number) <= 100 ? (r.autoBackupKeep as number) : 10,
    systemInfo: normalizeSystemInfo(r.systemInfo),
    onboarding: {
      completed: ob.completed === true,
      completedAt: typeof ob.completedAt === 'string' ? ob.completedAt : null,
      appVersion: typeof ob.appVersion === 'string' ? ob.appVersion : null,
    },
    legacyImported: r.legacyImported === true,
  };
}

function writeAtomic(settings: Settings): void {
  const target = file();
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const tmp = `${target}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(settings, null, 2), 'utf8');
  fs.renameSync(tmp, target);
}

export function loadSettings(): Settings {
  if (cache) return cache;
  const target = file();
  if (!fs.existsSync(target)) {
    cache = { ...DEFAULTS, onboarding: { ...DEFAULTS.onboarding } };
    return cache;
  }
  try {
    cache = normalize(JSON.parse(fs.readFileSync(target, 'utf8')));
  } catch (error) {
    const backup = target.replace(/\.json$/, `.corrupt-${Date.now()}.json`);
    try {
      fs.renameSync(target, backup);
    } catch {
      /* se não der para mover, o arquivo será sobrescrito na próxima gravação */
    }
    log('error', 'settings.json inválido; usando padrões. Cópia preservada em', backup, error);
    cache = { ...DEFAULTS, onboarding: { ...DEFAULTS.onboarding } };
  }
  setMainLocale(cache.languageChosen ? cache.language : matchLocale(app.getLocale()));
  return cache;
}

export function updateSettings(patch: SettingsPatch): Settings {
  const current = loadSettings();
  const merged = normalize({
    ...current,
    ...patch,
    onboarding: { ...current.onboarding, ...(patch.onboarding ?? {}) },
  });
  writeAtomic(merged);
  cache = merged;
  // As mensagens do processo principal seguem o idioma escolhido.
  setMainLocale(merged.languageChosen ? merged.language : matchLocale(app.getLocale()));
  return merged;
}

/**
 * Importa uma única vez os dados que a 0.2.6 guardava no localStorage, para que quem atualizar
 * não precise refazer o onboarding nem perca o caminho do jogo.
 * Valores já presentes no settings.json têm prioridade sobre os antigos.
 */
export function importLegacy(data: LegacyLocalData): Settings {
  const current = loadSettings();
  if (current.legacyImported) return current;
  const patch: SettingsPatch = { legacyImported: true };
  if (!current.languageChosen && isLocale(data.language)) {
    patch.language = data.language;
    patch.languageChosen = true;
  }
  if (!current.gameExePath && isAbsPath(data.gameExe)) patch.gameExePath = data.gameExe;
  if (current.themeMode === 'system' && isTheme(data.themeMode)) patch.themeMode = data.themeMode;
  if (!current.systemInfo && data.systemInfo) {
    try {
      const parsed = normalizeSystemInfo(JSON.parse(data.systemInfo));
      if (parsed) patch.systemInfo = parsed;
    } catch {
      /* dado antigo ilegível: será detectado novamente */
    }
  }
  if (!current.onboarding.completed && data.setupComplete === 'true') {
    patch.onboarding = { completed: true, completedAt: new Date().toISOString(), appVersion: 'legacy-localStorage' };
  }
  const imported = Object.keys(patch).filter(k => k !== 'legacyImported');
  log('info', 'Importação do localStorage (≤ 0.2.6):', imported.length ? imported.join(', ') : 'nenhum dado antigo encontrado');
  return updateSettings(patch);
}

/** Apenas para testes: descarta o cache em memória. */
export function resetCache(): void {
  cache = null;
}
