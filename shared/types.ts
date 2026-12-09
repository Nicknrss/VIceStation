/**
 * Tipos compartilhados entre o main process (electron/) e o renderer (src/).
 * Este arquivo contém apenas tipos e constantes puras: nada aqui pode depender de Node ou do DOM.
 */

export const APP_VERSION = '0.2.7';
export const GAME_EXE = 'Game_Scarlett_Master.exe';

export const LOCALES = ['pt-BR', 'en', 'es', 'fr', 'de', 'it', 'ja', 'zh-CN', 'ko', 'ru', 'pl', 'tr', 'nl', 'ar'] as const;
export type Locale = (typeof LOCALES)[number];

export type ThemeMode = 'system' | 'light' | 'dark';
export type EffectiveTheme = 'light' | 'dark';

export interface GpuDetails {
  name: string;
  vendor: 'NVIDIA' | 'AMD' | 'Intel' | 'Outro';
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
  readLogTail(lines: number): Promise<string>;
  openLogFolder(): Promise<void>;
  showInFolder(file: string): Promise<void>;
  log(level: 'info' | 'warn' | 'error', message: string): void;
}
