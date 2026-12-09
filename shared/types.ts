/**
 * Tipos compartilhados entre o main process (electron/) e o renderer (src/).
 * Este arquivo contém apenas tipos e constantes puras: nada aqui pode depender de Node ou do DOM.
 */

export const APP_VERSION = '0.2.8';
export const GAME_EXE = 'Game_Scarlett_Master.exe';

export const LOCALES = ['pt-BR', 'en', 'es', 'fr', 'de', 'it', 'ja', 'zh-CN', 'ko', 'ru', 'pl', 'tr', 'nl', 'ar'] as const;
export type Locale = (typeof LOCALES)[number];

export type ThemeMode = 'system' | 'light' | 'dark';
export type Profile = 'series-x' | 'series-s';
export type GpuVendor = 'NVIDIA' | 'AMD' | 'Intel' | 'Outro';
export type EffectiveTheme = 'light' | 'dark';

export interface GpuDetails {
  name: string;
  vendor: GpuVendor;
  vramGB: number | null;
  /** De onde veio o valor de VRAM: registro (qwMemorySize, exato) ou WMI (AdapterRAM, limitado a 4 GB). */
  vramSource: 'registry' | 'wmi' | null;
  driver: string | null;
  deviceId: string | null;
}

export interface SystemInfo {
  os: string;
  osName: string;
  osVersion: string;
  osBuild: string;
  arch: string;
  cpu: string;
  cpuName: string;
  physicalCores: number | null;
  logicalCores: number;
  ram: string;
  ramGB: number;
  gpu: string;
  gpuDetails: GpuDetails[];
  detectedAt: string;
}

export interface Settings {
  schemaVersion: 1;
  language: Locale;
  /** true quando o usuário escolheu o idioma explicitamente (senão seguimos o Windows). */
  languageChosen: boolean;
  themeMode: ThemeMode;
  gameExePath: string | null;
  /** Pasta da instalação do LARP City (a que contém BUILD.txt e bin\larp.exe). */
  larpDir: string | null;
  /** Perfil de console emulado: Series X (series-x.cmd) ou Series S (series-s.cmd, -SeriesS). */
  profile: Profile | null;
  systemInfo: SystemInfo | null;
  onboarding: {
    completed: boolean;
    completedAt: string | null;
    /** Versão do Vice Station em que o onboarding foi concluído. Apenas informativo: não bloqueia a abertura. */
    appVersion: string | null;
  };
  /** Indica que os dados antigos do localStorage (≤ 0.2.6) já foram importados. */
  legacyImported: boolean;
}

export type SettingsPatch = Partial<Omit<Settings, 'schemaVersion' | 'onboarding'>> & {
  onboarding?: Partial<Settings['onboarding']>;
};

/** Dados que a versão 0.2.6 guardava no localStorage do renderer. */
export interface LegacyLocalData {
  language?: string | null;
  gameExe?: string | null;
  systemInfo?: string | null;
  themeMode?: string | null;
  setupComplete?: string | null;
}

export interface AppInfo {
  version: string;
  platform: string;
  locale: string;
  /** Material do Windows aplicado à janela (Mica no Windows 11 22H2+). 'none' quando indisponível. */
  material: 'mica' | 'none';
  userDataPath: string;
  logFile: string;
}

export interface ExeResult {
  ok: boolean;
  path?: string;
  size?: number;
  message: string;
}

export interface IpcResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

/** API exposta ao renderer via contextBridge (window.viceStation). */
/** Dados lidos do BUILD.txt de uma pasta do LARP City. */
export interface LarpBuild {
  /** Primeira linha completa, ex.: "LarpCity v1.3.0-amd - Windows AMD (FULL)". */
  title: string;
  version: string | null;
  vendor: 'AMD' | 'NVIDIA' | null;
  kind: 'FULL' | 'UPDATE' | null;
  branch: string | null;
  commit: string | null;
  /** SHA-256 do larp.exe declarado no BUILD.txt (maiúsculas). */
  larpExeSha256: string | null;
}

export type LarpOptionKey = 'frame_rate' | 'stream_budget' | 'fsr_fg_version';

export interface LarpInfo {
  dir: string;
  /** true quando a pasta tem tudo o que o Vice Station precisa para iniciar o jogo. */
  ok: boolean;
  build: LarpBuild | null;
  /** Resultado da comparação do SHA-256 real do bin\larp.exe com o BUILD.txt. */
  integrity: 'ok' | 'mismatch' | 'unknown';
  actualSha256: string | null;
  files: { larpExe: boolean; launchPs1: boolean; configurePs1: boolean; optionsIni: boolean; seriesX: boolean; seriesS: boolean };
  /** Pasta do jogo registrada em game-dir.txt (configure.cmd). */
  gameDir: string | null;
  /** Opções conhecidas presentes no options.ini desta build. */
  options: Partial<Record<LarpOptionKey, string>>;
  /** Problemas que impedem o uso da pasta (mensagens prontas para o usuário). */
  problems: string[];
  /** Avisos que não impedem o uso. */
  warnings: string[];
  /** Caminho do logs\play.log, se existir. */
  playLog: string | null;
}

export interface GameStatus {
  running: boolean;
  /** 'vice-station' quando foi iniciado por nós; 'external' quando já estava aberto por fora. */
  source: 'vice-station' | 'external' | null;
  pid: number | null;
  startedAt: string | null;
  /** Última execução encerrada (iniciada pelo Vice Station). */
  lastExit: { code: number | null; at: string; durationSec: number } | null;
}

export interface LaunchResult {
  ok: boolean;
  message: string;
}

export interface ViceStationApi {
  getAppInfo(): Promise<AppInfo>;
  getSettings(): Promise<Settings>;
  updateSettings(patch: SettingsPatch): Promise<Settings>;
  importLegacy(data: LegacyLocalData): Promise<Settings>;
  completeOnboarding(): Promise<Settings>;
  resetOnboarding(): Promise<Settings>;
  getEffectiveTheme(): Promise<EffectiveTheme>;
  onThemeChanged(cb: (theme: EffectiveTheme) => void): () => void;
  chooseGameExe(): Promise<ExeResult | null>;
  inspectGameExe(file: string): Promise<ExeResult>;
  detectSystem(): Promise<IpcResult<SystemInfo>>;
  chooseLarpDir(): Promise<LarpInfo | null>;
  inspectLarp(dir: string): Promise<LarpInfo>;
  writeLarpOptions(options: Partial<Record<LarpOptionKey, string>>): Promise<LarpInfo>;
  configureGameDir(): Promise<LaunchResult>;
  launchGame(opts?: { ignoreVendorMismatch?: boolean }): Promise<LaunchResult>;
  getGameStatus(): Promise<GameStatus>;
  onGameStatus(cb: (status: GameStatus) => void): () => void;
  readPlayLog(lines: number): Promise<string>;
  openPath(target: 'larp' | 'game' | 'logs-larp'): Promise<void>;
  readLogTail(lines: number): Promise<string>;
  openLogFolder(): Promise<void>;
  showInFolder(file: string): Promise<void>;
  log(level: 'info' | 'warn' | 'error', message: string): void;
}
