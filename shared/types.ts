/**
 * Tipos compartilhados entre o main process (electron/) e o renderer (src/).
 * Este arquivo contém apenas tipos e constantes puras: nada aqui pode depender de Node ou do DOM.
 */

import type { HostConfig, HostState, JoinResult, ServersInfo } from './servers';
import type { ModsInfo } from './mods';
import type { CodexInfo } from './codex';
import type { DisplayInfo } from './displays';
import type { PerformanceInfo } from './fps-estimate';
import type { RenderMode, RenderModeChange, RenderModeState } from './render-mode';
import type { ViceMenuState } from './vicemenu';

export const APP_VERSION = '4.1.1';

/** Repositório do VIceStation (atualizações do app). Manter igual a build.publish em package.json. */
export const APP_REPO = { owner: 'Nicknrss', repo: 'VIceStation' } as const;
/** Repositório oficial do LARP City (builds do port). */
export const LARP_REPO = { owner: 'larpcity', repo: 'larp' } as const;
/** Site oficial das releases do LARP City desde dez/2026 (Forgejo); o github.com fica como reserva. */
export const LARP_FORGE = 'https://git.larpcity.xyz';
/**
 * Vodka Continued: continuação do VODKA (abandonado pelo autor em dez/2026), para NVIDIA RTX e AMD Radeon RX 6000 ou
 * mais nova, num pacote só (vodka-continued-win64.zip). Site principal: git.gtahub.st; reserva: codefloe.com, os dois
 * citados no README do projeto. O domínio vodkacontinued com .com é falso e distribui malware: nunca usar.
 * Os ids internos continuam 'vodka' (NVIDIA) e 'vodka-rdna' (AMD): saves, escolhas e instalações do VODKA seguem valendo.
 */
export const VODKA_FORGE = 'https://git.gtahub.st';
export const VODKA_MIRROR_FORGE = 'https://codefloe.com';
export const VODKA_REPO = { owner: 'ClemEsBot1', repo: 'vodka-continued' } as const;
/** Clancy: compatibilidade derivada do LARP, um pacote só para AMD, NVIDIA e Intel Arc (github.com/ka1qux/clancy-larp). */
export const CLANCY_REPO = { owner: 'ka1qux', repo: 'clancy-larp' } as const;

/**
 * VIctory Bogdy: derivado do LARP, um pacote só, feito e testado em AMD. Site oficial desde 27/12/2026:
 * victorybogdy.xyz/git/victory-bogdy/victory-bogdy (Forgejo numa subpasta). O endereço anterior, git.victorybogdy.com,
 * responde 503; o git.gtahub.st/ByBogdy (onde parou na v2.5.0) fica como reserva.
 */
export const BOGDY_FORGE = 'https://victorybogdy.xyz/git';
/** Endereço do site oficial até 27/12/2026, fora do ar: releases salvas de lá não são mais oferecidas. */
export const BOGDY_OLD_FORGE = 'https://git.victorybogdy.com';
export const BOGDY_REPO = { owner: 'victory-bogdy', repo: 'victory-bogdy' } as const;
export const BOGDY_MIRROR_FORGE = 'https://git.gtahub.st';
export const BOGDY_MIRROR_REPO = { owner: 'ByBogdy', repo: 'victory-bogdy' } as const;

/**
 * larp-more-better (LMB): derivado do LARP, um pacote só para AMD, NVIDIA e Intel Arc. Publica no Forgejo
 * git.gtahub.st e no espelho do github.com, com os mesmos arquivos.
 */
export const LMB_REPO = { owner: 'larp-more-better', repo: 'larp-more-better' } as const;
export const LMB_FORGE = 'https://git.gtahub.st';

/**
 * Suspect: um launcher e dois motores, "Suspect Native" (qualquer placa) e "Suspect Classic" (só NVIDIA), publicados na
 * mesma página do github.com. O VIceStation instala cada motor na sua pasta e abre direto, sem o launcher.
 */
export const SUSPECT_REPO = { owner: 'DKSus17', repo: 'Suspect' } as const;

/** Tequila: derivado do VODKA para NVIDIA RTX (AMD e Intel Arc em suporte inicial), com o motor nativo no mesmo pacote. */
export const TEQUILA_REPO = { owner: 'recompdev', repo: 'tequila' } as const;

/** Mandy: derivado do LARP, um pacote para qualquer placa, com o motor de sempre ("Stable") e o Nativo. */
export const MANDY_REPO = { owner: 'MandyFR', repo: 'mandy' } as const;
/** Darner: um .exe só, com o motor nativo. Publica só no Forgejo git.gtahub.st. */
export const DARNER_REPO = { owner: 'TrustNo1', repo: 'Darner' } as const;
export const DARNER_FORGE = 'https://git.gtahub.st';

/** O CNF não publica releases em lugar nenhum: só entra por "Importar build". */
export type LarpPort = 'larpcity' | 'vodka' | 'vodka-rdna' | 'clancy' | 'bogdy' | 'lmb' | 'suspect' | 'tequila' | 'mandy' | 'darner' | 'cnf';
export const PORTS: LarpPort[] = ['larpcity', 'vodka', 'vodka-rdna', 'clancy', 'bogdy', 'lmb', 'suspect', 'tequila', 'mandy', 'darner', 'cnf'];
/** Ports com um pacote só para qualquer placa: o BUILD.txt não tem fabricante. */
export const UNIVERSAL_PORTS: LarpPort[] = ['clancy', 'bogdy', 'lmb', 'suspect', 'tequila', 'mandy', 'darner', 'cnf'];
/** Sem página de releases: não há o que procurar nem baixar, só importar. */
export const isImportOnly = (port: LarpPort | null | undefined): port is 'cnf' => port === 'cnf';
/** Ajustes e controles só pelo menu do próprio jogo (F11): o VIceStation não mexe neles. */
export const isSelfManaged = (port: LarpPort | null | undefined): port is 'cnf' => port === 'cnf';
export const isUniversalPort = (port: LarpPort | null | undefined): boolean => !!port && UNIVERSAL_PORTS.includes(port);
export const PORT_NAMES: Record<LarpPort, string> = { larpcity: 'LARP City', vodka: 'Vodka Continued Nvidia', 'vodka-rdna': 'Vodka Continued AMD', clancy: 'Clancy', bogdy: 'VIctory Bogdy', lmb: 'LARP More Better', suspect: 'Suspect', tequila: 'Tequila', mandy: 'Mandy', darner: 'Darner', cnf: 'CNF' };
/** Subpastas de backup de saves com o nome que o port tinha até a 3.6.1: continuam lidas. */
export const PORT_OLD_NAMES: Partial<Record<LarpPort, string>> = { vodka: 'Vodka Nvidia', 'vodka-rdna': 'Vodka AMD' };
/** Pasta, ao lado da do jogo, onde ficam as cópias das versões anteriores de cada port. */
export const PORT_BACKUP_DIRS: Record<LarpPort, string> = { larpcity: 'Larp backups', vodka: 'VODKA backups', 'vodka-rdna': 'Vodka AMD backups', clancy: 'Clancy backups', bogdy: 'VIctory Bogdy backups', lmb: 'LARP More Better backups', suspect: 'Suspect backups', tequila: 'Tequila backups', mandy: 'Mandy backups', darner: 'Darner backups', cnf: 'CNF backups' };
/**
 * Nome da build exata para mostrar ao usuário e gravar nos logs: o LARP City leva o fabricante da build
 * ("LARP City AMD"); os outros ports têm um pacote por fabricante ou um só, e o nome já diz qual é.
 */
export function portBuildName(port: LarpPort | null | undefined, vendor?: string | null): string {
  const p = port ?? 'larpcity';
  if (p !== 'larpcity' || !vendor) return PORT_NAMES[p];
  return `LARP City ${vendor === 'Intel' ? 'Intel Arc' : vendor}`;
}
/** Página de releases de cada port (o que a tela abre no navegador). */
export const PORT_RELEASES: Record<Exclude<LarpPort, 'cnf'>, string> = {
  larpcity: `${LARP_FORGE}/${LARP_REPO.owner}/${LARP_REPO.repo}/releases`,
  vodka: `${VODKA_FORGE}/${VODKA_REPO.owner}/${VODKA_REPO.repo}/releases`,
  'vodka-rdna': `${VODKA_FORGE}/${VODKA_REPO.owner}/${VODKA_REPO.repo}/releases`,
  clancy: `https://github.com/${CLANCY_REPO.owner}/${CLANCY_REPO.repo}/releases`,
  bogdy: `${BOGDY_FORGE}/${BOGDY_REPO.owner}/${BOGDY_REPO.repo}/releases`,
  lmb: `https://github.com/${LMB_REPO.owner}/${LMB_REPO.repo}/releases`,
  suspect: `https://github.com/${SUSPECT_REPO.owner}/${SUSPECT_REPO.repo}/releases`,
  tequila: `https://github.com/${TEQUILA_REPO.owner}/${TEQUILA_REPO.repo}/releases`,
  mandy: `https://github.com/${MANDY_REPO.owner}/${MANDY_REPO.repo}/releases`,
  darner: `${DARNER_FORGE}/${DARNER_REPO.owner}/${DARNER_REPO.repo}/releases`,
};
export const GAME_EXE = 'Game_Scarlett_Master.exe';

export const LOCALES = ['pt-BR', 'en', 'es', 'fr', 'de', 'it', 'ja', 'zh-CN', 'ko', 'ru', 'pl', 'tr', 'nl', 'ar'] as const;
export type Locale = (typeof LOCALES)[number];

export type ThemeMode = 'system' | 'light' | 'dark';
/** Paleta de cores do VIceStation, combinada com o modo claro/escuro. */
export type Palette = 'graphite' | 'vice-city' | 'sunset' | 'leonida' | 'xbox' | 'gold';
export const PALETTES: Palette[] = ['graphite', 'vice-city', 'sunset', 'leonida', 'xbox', 'gold'];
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
  palette: Palette;
  gameExePath: string | null;
  /** Pasta da instalação do LARP City (a que contém BUILD.txt e bin\larp.exe). */
  larpDir: string | null;
  /** Perfil de console emulado: Series X (series-x.cmd) ou Series S (series-s.cmd, -SeriesS). */
  profile: Profile | null;
  /** Oferecer builds de teste (pré-lançamento) do LARP City. */
  includePrereleases: boolean;
  /** Procurar atualizações do VIceStation ao abrir o app. */
  autoCheckAppUpdates: boolean;
  /** Baixar e instalar sozinho as versões novas do LARP City, na pasta da instalação atual. */
  autoUpdateLarp: boolean;
  /** Antes de instalar uma versão nova (do LARP ou do VIceStation), perguntar. Padrão: sim. */
  askBeforeUpdate: boolean;
  /** "Nunca mais mostrar" no aviso de atualização do jogo: nem a janela nem a notificação do Windows. A versão nova segue em Atualizações. */
  hideUpdateNotices: boolean;
  /** "Nunca mais mostrar" no aviso de um port que também roda nesta placa. */
  hidePortNotices: boolean;
  /** Onde fica o menu de navegação: em cima (padrão) ou na lateral. */
  navPlace: 'top' | 'side';
  /** Menu na lateral minimizado (só ícones); null = conforme a largura da janela. */
  navMini: boolean | null;
  /** Menu em cima: some ao rolar para baixo e volta ao subir ou ao levar o mouse ao topo. */
  navAutoHide: boolean;
  /**
   * PC com vídeo integrado e placa dedicada de fabricantes diferentes: a build do LARP que o usuário escolheu
   * em Atualizações. null = a recomendada (a da placa dedicada).
   */
  larpBuildVendor: LarpVariant | null;
  /**
   * Port escolhido (Atualizações / assistente). Só placas NVIDIA RTX podem usar o VODKA; nas outras vale
   * sempre o LARP City. null = ainda não escolhido (vale o da instalação atual, ou o LARP City).
   */
  larpPort: LarpPort | null;
  /** O aviso de que a placa RTX também roda o VODKA já foi mostrado na inicialização. */
  portPromptSeen: boolean;
  /** O aviso de que a placa AMD também roda o VODKA RDNA já foi mostrado na inicialização. */
  vodkaRdnaPromptSeen: boolean;
  /** O aviso de que o Clancy (um pacote para qualquer placa DX12 Ultimate) também roda no PC já foi mostrado. */
  clancyPromptSeen: boolean;
  /** O aviso de que o VIctory Bogdy também roda no PC já foi mostrado. */
  bogdyPromptSeen: boolean;
  /** O aviso de que o LARP More Better também roda no PC já foi mostrado. */
  lmbPromptSeen: boolean;
  /** Os avisos de que o Suspect, o Tequila, o Mandy e o Darner também rodam no PC já foram mostrados. */
  suspectPromptSeen: boolean;
  tequilaPromptSeen: boolean;
  mandyPromptSeen: boolean;
  darnerPromptSeen: boolean;
  /** Convite para a estrela no GitHub: null = ainda não respondido, data ISO = perguntar de novo depois dela, 'done' = encerrado. */
  starPrompt: string | null;
  /** Última versão do VIceStation cujas novidades o usuário já viu. */
  newsSeen: string | null;
  /** A última versão do VIceStation que abriu aqui, e a de antes dela: "O que há de novo" mostra tudo desde então. */
  lastVersion: string | null;
  updatedFrom: string | null;
  /** O guia da primeira vez já foi visto (ou pulado). */
  guideSeen: boolean;
  /** Já viu onde as conquistas ficam desde que saíram da aba própria. */
  achMovedSeen: boolean;
  /** Respondeu na Visão geral que não tem as edições pagas (ou não quer o aviso). */
  editionsAsked: boolean;
  /** Port recém-atualizado, com as novidades ainda por mostrar. */
  portNews: { port: LarpPort; version: string } | null;
  /** Pastas que guardam ports, além da do port em uso: uma build pode ser importada para outro disco. */
  portParents: string[];
  /** Controle ou mouse, em todos os ports (electron/input-mode.ts). */
  inputMode: InputMode;
  /** Levar o save mais novo ao trocar entre ports instalados. */
  portCarrySaves: boolean;
  /** Nativo ou Legacy, por port, quando o usuário escolheu. Sem escolha, vale o da pasta instalada ou o padrão do port. */
  portModes: Partial<Record<LarpPort, RenderMode>>;
  /**
   * Pular a intro (vídeos de abertura da Rockstar) ao jogar: -skipToIIS para o jogo. É o padrão dos dois ports
   * (launch.ps1 sem -Intro; launcher do VODKA). Desligado, o LARP City recebe -Intro e o VODKA não passa -skipToIIS.
   */
  skipIntro: boolean;
  /**
   * Habilitar o pacote Ultimate Edition Upgrade (Xbox) nesta instalação: o LARP roda offline e não
   * consegue confirmar a compra, então o VIceStation grava o Store ID em durables.txt/user.env para
   * o módulo de desbloqueio tratar como comprado. Só para quem comprou o pacote no Xbox. Desligado
   * por padrão; cada pacote liga sozinho (editionVintage é o Vintage Vice City Pack).
   */
  editionUltimate: boolean;
  /** Habilitar o Vintage Vice City Pack (Xbox); ver editionUltimate. */
  editionVintage: boolean;
  /**
   * Aviso de conquista sobre o jogo (overlay transparente no canto da tela) quando uma é
   * detectada com o jogo aberto ou o VIceStation minimizado. Com a janela visível, quem avisa
   * é o toast interno. Padrão: ligado.
   */
  achievementOverlay: boolean;
  /**
   * Versão anterior do LARP que o usuário escolheu instalar em Atualizações (tag). Enquanto a instalada for
   * essa, não há aviso nem atualização automática; "Voltar a receber atualizações" limpa. null = normal.
   */
  larpHoldVersion: string | null;
  /** Última pasta escolhida para instalar o LARP City. */
  installParentDir: string | null;
  /** Pasta dos backups de saves; null = %APPDATA%\vice-station\backups. */
  backupDir: string | null;
  /** Fazer backup automático dos saves antes de iniciar o jogo (só se mudaram desde o último). */
  autoBackupBeforeLaunch: boolean;
  /** Quantos backups automáticos manter (os manuais nunca são apagados automaticamente). */
  autoBackupKeep: number;
  /** Minimizar o VIceStation ao iniciar o jogo e restaurar quando ele fechar. */
  minimizeOnLaunch: boolean;
  /** Abrir o jogo no monitor em que o VIceStation está (move a janela do larp.exe quando ela aparece). */
  gameOnAppMonitor: boolean;
  /**
   * Monitor em que o jogo abre (id do monitor no Electron). null = o do VIceStation (se gameOnAppMonitor) ou
   * onde o Windows abrir. Um monitor que não existe mais vale como null.
   */
  gameMonitor: number | null;
  /** Monitor em que a janela do mapa interativo abre ao jogar. null = não abrir o mapa ao jogar. */
  mapMonitor: number | null;
  /** VIceMenu (plugin em todos os ports): entra sozinho no jogo. */
  viceMenu: boolean;
  /** "Sair do jogo" no menu de pausa (electron/exit-row.ts). */
  exitRow: boolean;
  /** Botões do controle que abrem o VIceMenu, os mesmos em todos os ports (ex.: RB+Down). */
  viceMenuPad: string;
  /** O atalho já passou pela troca do padrão RB + ← para RB + ↓ (3.5.0). Feita uma vez só: depois, RB + ← é escolha. */
  viceMenuPadV2: boolean;
  /**
   * Abertura compatível: o jogo abre como o launcher do próprio port abriria, sem os extras do VIceStation
   * (VIceMenu, variáveis dos Ajustes do jogo, ajustes Radeon do VIctory Bogdy, aviso de conquistas e
   * janela movida para outro monitor). Para quem o jogo fecha só quando aberto pelo VIceStation.
   */
  compatLaunch: boolean;
  /** Mostrar no Discord que está jogando (Rich Presence), com tempo de jogo e conquistas. */
  discordPresence: boolean;
  /** Navegar pelo VIceStation com o controle. */
  gamepadNav: boolean;
  /** Modo Big Picture: tela cheia, interface maior, feita para o controle. */
  bigPicture: boolean;
  /** Animação e som ao entrar no Big Picture. */
  bigPictureIntro: boolean;
  /** Sons curtos ao navegar com o controle no Big Picture. */
  navSounds: boolean;
  /** Volume dos sons do VIceStation (navegação e conquistas), 0 a 100. */
  soundVolume: number;
  /** PC com integrada e dedicada: gravar a preferência do Windows para o jogo usar a dedicada ao jogar. */
  preferDedicatedGpu: boolean;
  /** Ajustar a configuração sozinho ao fechar o jogo, pelo FPS medido. Desligado por padrão. */
  autoTune: boolean;
  /** Preparar os shaders antes de abrir o jogo, nos ports que deixam. Padrão: sim. */
  prepareShaders: boolean;
  /** "Não mostrar" no cartão "Deixar pronto para este PC" da Visão geral. */
  tuneHidden: boolean;
  systemInfo: SystemInfo | null;
  onboarding: {
    completed: boolean;
    completedAt: string | null;
    /** Versão do VIceStation em que o onboarding foi concluído. Apenas informativo: não bloqueia a abertura. */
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
  /** Só nos testes: não abrir sozinho o aviso de novidades. */
  quietNews?: boolean;
}

/** Um port instalado na mesma pasta-mãe do que está em uso. */
export interface InstalledPort {
  dir: string;
  port: LarpPort;
  name: string;
  /** Nos ports com uma pasta por motor. */
  mode: RenderMode | null;
  version: string | null;
  current: boolean;
  /** Versão mais nova do mesmo port e motor, quando há uma. */
  update: string | null;
  /** Quando o save desta pasta mudou pela última vez (ms). */
  savesAt: number | null;
}

export interface ExeResult {
  ok: boolean;
  path?: string;
  size?: number;
  message: string;
}

/** Resultado da importação de configurações (formato do F10 → Export settings). */
export interface ImportReport {
  applied: number;
  /** Chaves puladas: machine (específica da máquina), path (caminho) ou value (valor inválido). */
  skipped: { key: string; why: 'machine' | 'path' | 'value' }[];
  /** Chaves que esta versão do LARP não conhece. */
  ignored: string[];
}

export interface ImportSavesResult {
  parts: string[];
  safetyBackup: string | null;
  warning: 'no-storage' | null;
}

export type RecommendationReason =
  | 'upscalerNvidia'
  | 'upscalerAmd'
  | 'upscalerOther'
  | 'resolution'
  | 'upscalerMode'
  | 'texturesFull'
  | 'texturesLow'
  | 'reflex'
  | 'pipelinesOn'
  | 'pipelinesOff'
  | 'seriesS'
  | 'seriesX'
  | 'streamBudget'
  | 'advTextures'
  | 'advRt'
  | 'advVehicles'
  | 'advWater'
  | 'advTier'
  | 'advHeavy'
  | 'advRtLocalBug'
  | 'fg60'
  | 'fps60native'
  | 'fgGenerator';

export interface Recommendation {
  /** settings: settings.ini; options: options.ini; profile: perfil do VIceStation (series-x/series-s). */
  target: 'settings' | 'options' | 'profile';
  key: string;
  value: string;
  current: string;
  done: boolean;
  reason: RecommendationReason;
  vars: Record<string, string | number>;
  /** Ajuste da parte avançada do LARP (seção "untested" do catálogo): vem desmarcado. */
  advanced?: boolean;
}

export interface RecommendationInput {
  gpuName: string | null;
  gpuVendor: 'NVIDIA' | 'AMD' | 'Intel' | null;
  vramGB: number | null;
  ramGB: number | null;
  display: { width: number; height: number } | null;
  settings: Record<string, string>;
  options: Partial<Record<LarpOptionKey, string>>;
  profile: Profile | null;
  /** Desempenho da última sessão, se o play.log tiver as linhas de FPS. */
  perf?: PerfSample | null;
  /** Port instalado: no VODKA a geração de quadros DLSS vale em toda RTX (MFG-Unlocker). */
  port?: LarpPort | 'bogdy-deluxe' | 'bogdy-nvidia' | 'suspect-native';
}

/** Desempenho medido na última sessão (mediana das linhas de FPS do play.log). */
export interface PerfSample {
  fps: number;
  /** Quanto a placa ficou ocupada, em %. */
  busy: number;
  samples: number;
  at: string | null;
}

/** Um ajuste automático feito ao fechar o jogo. */
export interface AutoTuneEntry {
  at: string;
  fps: number | null;
  busy: number | null;
  tier: GpuTier | null;
  shift: 'down' | 'up' | null;
  changes: { target: Recommendation['target']; key: string; from: string; to: string }[];
  /** Pasta da cópia feita antes (para desfazer). */
  backup: string;
  undone: boolean;
}

export interface AutoTuneState {
  last: AutoTuneEntry | null;
  /** Última mudança de nível feita sozinha: depois de descer, não sobe sozinho. */
  lastShift: 'down' | 'up' | null;
}

/** Força da placa para o LARP: define o nível geral dos ajustes. */
export type GpuTier = 'weak' | 'medium' | 'strong';

export interface RecommendationsInfo {
  input: RecommendationInput;
  items: Recommendation[];
  tier: GpuTier | null;
  /** Por que o nível mudou em relação ao da placa, pela medição: 'down', 'up' ou null. */
  tierShift: 'down' | 'up' | null;
  /** Dá para voltar aos ajustes de antes da última vez que o recomendado foi aplicado. */
  canUndo?: boolean;
}

export interface IpcResult<T = undefined> {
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
  vendor: LarpVariant | null;
  kind: 'FULL' | 'UPDATE' | null;
  branch: string | null;
  commit: string | null;
  /** SHA-256 do larp.exe (ou do vodka.exe) declarado no BUILD.txt (maiúsculas). */
  larpExeSha256: string | null;
  /** De qual port é a pasta. O VODKA não traz BUILD.txt: o VIceStation grava um ao instalar. */
  port: LarpPort;
  /** O motor da pasta, nos ports com uma pasta por motor. */
  mode?: RenderMode;
}

/** Variante de build do LARP para Windows: NVIDIA (sem sufixo), AMD (-amd) e Intel Arc (-arc). */
export type LarpVariant = 'NVIDIA' | 'AMD' | 'Intel';

export interface LarpReleaseAsset {
  name: string;
  size: number;
  url: string;
  /** SHA-256 publicado pelo GitHub (campo digest), em minúsculas. */
  sha256: string | null;
  variant: LarpVariant;
  kind: 'FULL' | 'UPDATE';
  port: LarpPort;
  /** Pacote publicado em partes (.zip.001, .002…): baixadas em ordem e juntadas; o sha256 e o size são do zip inteiro. */
  parts?: { url: string; size: number }[];
  /** Pacote único para qualquer placa (Clancy): vale para AMD, NVIDIA e Intel Arc. */
  universal?: boolean;
}

export interface LarpRelease {
  tag: string;
  name: string;
  prerelease: boolean;
  publishedAt: string;
  body: string;
  htmlUrl: string;
  assets: LarpReleaseAsset[];
  port: LarpPort;
  /** O motor deste pacote, nos ports com um pacote por motor (Suspect e LARP More Better). */
  mode?: RenderMode;
}

export interface LarpReleasesResult {
  releases: LarpRelease[];
  fetchedAt: string | null;
  /** true quando a consulta falhou e os dados vieram do cache local. */
  fromCache: boolean;
  error?: string;
  /** Falha ao consultar as releases do VODKA (as do LARP City podem ter vindo normalmente). */
  vodkaError?: string;
  /** Falha ao consultar as releases do VODKA RDNA. */
  vodkaRdnaError?: string;
  /** Falha ao consultar as releases do Clancy. */
  clancyError?: string;
  /** Falha ao consultar as releases do VIctory Bogdy. */
  bogdyError?: string;
  /** Falha ao consultar as releases do LARP More Better. */
  lmbError?: string;
  suspectError?: string;
  tequilaError?: string;
  mandyError?: string;
  darnerError?: string;
}

/** auto: com um controle ligado, some o ponteiro do mouse · pad: com um controle ligado, só ele · port: como cada port vier. */
export const INPUT_MODES = ['auto', 'pad', 'port'] as const;
export type InputMode = (typeof INPUT_MODES)[number];

/** O que há no arquivo ou na pasta que o usuário escolheu importar, antes de copiar qualquer coisa. */
export interface ImportPreview {
  /** Só o nome do arquivo ou da pasta. */
  source: string;
  kind: 'archive' | 'folder';
  port: LarpPort;
  /** "LARP City AMD", "CNF"… */
  name: string;
  version: string | null;
  mode: RenderMode | null;
  /** Tamanho depois de extraído (ou o da pasta). */
  bytes: number | null;
  /** A pasta em que vai ficar. */
  dir: string;
  freeBytes: number | null;
  /** Já há este port nessa pasta: a versão atual vira uma cópia. null = pasta nova. */
  replaces: string | null;
  /** A pasta já está ao lado dos outros ports: é usada onde está, sem copiar. */
  inPlace: boolean;
  warnings: string[];
}

export interface InstallDirChoice {
  dir: string;
  freeBytes: number | null;
}

/** Onde a instalação vai ficar de verdade: a pasta do port, nunca dentro da de outro. */
export interface InstallTarget {
  dir: string;
  freeBytes: number | null;
  /** Já há uma instalação deste port nela: a versão nova entra no lugar. */
  exists: boolean;
}

export interface InstallTargetRequest {
  port: LarpPort;
  variant: LarpVariant;
  universal: boolean;
  mode: RenderMode | null;
  parentDir: string;
  updateDir?: string;
  replaceCurrent?: boolean;
}

export interface InstallRequest {
  tag: string;
  assetName: string;
  /**
   * Port da release escolhida. Necessário quando dois ports publicam a mesma tag e o mesmo pacote: o Vodka Continued
   * Nvidia e o AMD instalam o mesmo vodka-continued-win64.zip.
   */
  port?: LarpPort;
  parentDir: string;
  /** Atualizar este port já instalado, na pasta dele. O port em uso continua o mesmo. */
  updateDir?: string;
  /** Instalação anterior de onde copiar saves (data\), controls.ini, game-dir.txt e as opções. */
  migrateFrom: string | null;
  /** Atualizar dentro da pasta da instalação atual (settings.larpDir), em vez de parentDir. */
  replaceCurrent?: boolean;
  /** Troca de port: mandar o atual para a Lixeira depois de instalar o novo (com backup dos saves). */
  removeOld?: boolean;
}

/** Atualização automática do LARP City, feita pelo VIceStation em segundo plano. */
/** Cópia leve de uma versão anterior do LARP (bin\ e arquivos da raiz), em "<pasta-mãe>\Larp backups". */
export interface LarpBackup {
  id: string;
  version: string | null;
  vendor: LarpVariant | null;
  /** Port da instalação de onde veio a cópia (LARP City ou VODKA): as cópias dos dois ports não se misturam. */
  port: LarpPort;
  createdAt: string;
  expiresAt: string;
  sizeBytes: number;
  path: string;
  expired: boolean;
  /** Tem data\ (saves): nunca é apagada sozinha. */
  hasSaves: boolean;
}

export interface LarpAutoUpdateState {
  /** available: há versão nova, mas a atualização automática está desligada (só avisa). */
  /** held: o usuário instalou uma versão anterior e as atualizações ficam paradas nela até ele liberar. */
  status: 'idle' | 'checking' | 'up-to-date' | 'available' | 'held' | 'waiting-game' | 'installing' | 'done' | 'error';
  /** Versão sendo instalada ou instalada. */
  version: string | null;
  /** O que está sendo instalado: atualização (padrão) ou reinstalação limpa pelo Diagnóstico. */
  kind?: 'update' | 'reinstall';
  message: string | null;
  at: string | null;
}

export type InstallPhase = 'preparing' | 'downloading' | 'verifying' | 'extracting' | 'copying' | 'validating' | 'migrating' | 'runtimes' | 'finishing' | 'done' | 'error' | 'cancelled';

export interface InstallProgress {
  phase: InstallPhase;
  received?: number;
  total?: number;
  message?: string;
}

export interface InstallResult {
  ok: boolean;
  message: string;
  larpDir?: string;
}

export interface AppUpdateState {
  status: 'idle' | 'unsupported' | 'checking' | 'available' | 'not-available' | 'downloading' | 'downloaded' | 'restarting' | 'error';
  currentVersion: string;
  /** Baixada e esperando o jogo fechar para reiniciar e instalar. */
  waitingGame?: boolean;
  version?: string;
  releaseNotes?: string;
  releaseDate?: string;
  percent?: number;
  error?: string;
  checkedAt?: string;
}

/** Um save do jogo (container do XGameSave do LARP): data\7952987A\saves\<usuário>\<config>\<pasta>\v<N>. */
export interface SaveContainer {
  /** Nome exato do container, lido do manifest. */
  name: string;
  /** Nome de exibição gravado pelo jogo (pode ser vazio). */
  display: string;
  /** Pasta do container, relativa a saves\. */
  relPath: string;
  version: number;
  blobs: number;
  bytes: number;
  modifiedAt: string;
}

export interface SavesInfo {
  larpDir: string;
  /** <larp>\data\7952987A */
  titleDir: string;
  exists: boolean;
  containers: SaveContainer[];
  savesBytes: number;
  /** Armazenamento local persistente do jogo (storage\), que precisa ir junto dos saves. */
  storageBytes: number;
  hasStorage: boolean;
  hasSettingsIni: boolean;
  totalBytes: number;
  lastModifiedAt: string | null;
}

export type BackupReason = 'manual' | 'before-launch' | 'before-restore';

export interface BackupEntry {
  id: string;
  file: string;
  createdAt: string;
  reason: BackupReason;
  /** Port da instalação de origem (backups antigos não têm: valem para qualquer port). */
  port?: LarpPort;
  note: string;
  larpDir: string;
  larpVersion: string | null;
  containers: number;
  /** Tamanho dos dados copiados (antes de compactar). */
  dataBytes: number;
  /** Tamanho do arquivo .zip. */
  zipBytes: number;
  sha256: string;
  /** false se o .zip sumiu ou não confere com o SHA-256 registrado. */
  ok: boolean;
}

export interface BackupsInfo {
  dir: string;
  isDefaultDir: boolean;
  freeBytes: number | null;
  backups: BackupEntry[];
}

export interface GameSettingsInfo {
  /** Port da instalação: cada um oferece as suas opções (shared/larp/port-settings.ts). */
  port: LarpPort | 'bogdy-deluxe' | 'bogdy-nvidia' | 'suspect-native';
  /** data\7952987A\settings.ini */
  file: string;
  exists: boolean;
  /** Valores do arquivo por chave (chaves antigas já convertidas para as atuais). */
  values: Record<string, string>;
  /** Chaves do arquivo que o catálogo do VIceStation não conhece (são mantidas como estão). */
  unknownKeys: string[];
  catalogVersion: string;
  larpVersion: string | null;
  /** Ajustes que o launch.ps1 define por variável de ambiente, com a origem. */
  overriddenBy: Record<string, string>;
}

/** Pacotes de edição do jogo (Xbox) que o VIceStation pode habilitar nesta instalação. */
export type EditionPack = 'ultimate' | 'vintage';

/** Escolha do usuário para os pacotes de edição (o que as chaves ligam/desligam). */
export interface EditionsChoice {
  ultimate: boolean;
  vintage: boolean;
}

/** Estado dos pacotes de edição na pasta do port instalado, como o VIceStation lê do disco. */
export interface EditionsState {
  /** Pasta resolvida do port (a que contém BUILD.txt/vodka.exe); null sem LARP configurado. */
  dir: string | null;
  /** Escolha atual (a dos toggles), igual à gravada nas configurações. */
  choice: EditionsChoice;
  /** Store IDs que o durables.txt deixa ativos agora (inclui outros IDs manuais, se houver). */
  activeIds: string[];
  /** Outros Store IDs ativos no durables.txt que não são Ultimate/Vintage (preservados pelo VIceStation). */
  extraIds: string[];
  /** O par de DLLs do desbloqueio Otter está na pasta (xinput1_4.dll + mods\xstore-durables.dll)? */
  unlockerInstalled: boolean;
  /** Só o xinput1_4.dll ao lado do executável. */
  hasProxyDll: boolean;
  /** Só o mods\xstore-durables.dll. */
  hasDurablesDll: boolean;
  /** O durables.txt existe na pasta de mods. */
  hasDurablesTxt: boolean;
}

/** Resultado de gravar a escolha / instalar ou remover o desbloqueio: estado novo + configurações. */
export interface EditionsResult {
  state: EditionsState;
  settings: Settings;
}

export type DiagnosisActionId =
  | 'series-s'
  | 'stream-budget-default'
  | 'upscaler-mode-default'
  | 'stream-budget-2500'
  | 'stream-budget-2000'
  | 'reset-resolution'
  | 'clear-cache'
  | 'gpu-high-performance'
  | 'nv-profile'
  | 'zip-logs'
  | 'enable-test-builds'
  | 'open-updates'
  | 'open-logs'
  | 'open-game-folder'
  | 'rt-local-low'
  | 'rt-off'
  | 'safe-graphics'
  | 'reinstall-larp'
  | 'disable-vicemenu'
  | 'pagefile-system-managed'
  | 'hags-on'
  | 'open-driver-page'
  | 'remove-foreign-shaders'
  | 'disable-mfg-unlocker'
  | 'power-balanced'
  | 'game-mode-on'
  | 'open-display-settings';

export interface DiagnosisAction {
  id: DiagnosisActionId;
  label: string;
  description: string;
  /** Texto de confirmação, quando a ação altera algo relevante. */
  confirm?: string;
  /** Já está aplicado (o botão aparece como concluído). */
  done?: boolean;
}

/** "O que está acontecendo?": um sintoma e as correções para ele, da mais leve à mais pesada. */
export interface SymptomHelp {
  id: 'closes' | 'wont-open' | 'slow' | 'picture';
  title: string;
  actions: DiagnosisAction[];
}

export type ControlsProfile = 'classic' | 'modern' | 'custom';

/**
 * Opções de abertura do launcher do VODKA (launcher-config.json › launch + paths extras):
 * as que só ele lê de lá e passa por ambiente/argumentos. O VIceStation as assume (mesma tela
 * dos ajustes do jogo) e as aplica ao abrir o jogo direto, como o launcher faria.
 */
export interface VodkaLaunchOptions {
  console: string;
  resolution: string;
  skipIntro: boolean;
  streamBudget: number | null;
  cardBudget: number | null;
  keptMipsMb: number | null;
  ultimateEdition: boolean;
  viceCityPack: boolean;
  dlssPreset: string;
  /** Modelo do DLSS Ray Reconstruction (LARP_RR_PRESET): auto, F, E, D ou default. */
  rrPreset: string;
  dlssInt8: string;
  rt: string;
  /** normal ou native (renderer nativo experimental, native\\vodka-native.exe). */
  renderer: string;
  resizableBar: boolean;
  noLetterbox: boolean;
  steadierSound: boolean;
  /** last (último monitor usado), primary ou o id de um monitor (LARP_DISPLAY). */
  gameDisplay: string;
  /** Variáveis LARP_* extras do jogador: "LARP_NOME=valor; LARP_OUTRA=valor". */
  customEnv: string;
  /** A pasta é do Vodka Continued (vodka-continued.exe); false numa instalação antiga do VODKA. */
  continued: boolean;
  mipBias: number | null;
  /** 0 = automático; 5 a 8 = escolhido (o launcher do VODKA corrige outros valores para essa faixa). */
  subrenderWorkers: number;
  /** LARP_RAIN_FIX (ligado por padrão desde o VODKA 0.9). */
  rainFix: boolean;
  lazyPipelines: boolean;
  prepareMode: string;
  perfOverlay: boolean;
  hidePipelineBanner: boolean;
  autoMinimize: boolean;
  gameLanguage: string;
  ultrawide: boolean;
  disableNativeMods: boolean;
  allowTearing: boolean;
  vsync: boolean;
  asyncCompute: boolean;
  /** Path tracing do Vodka Continued 1.1.4 (só no Legacy e em NVIDIA RTX). */
  pathTracing: boolean;
  weatherFix: boolean;
  gpuCrashDiagnostics: boolean;
  dsInput: string;
  dsTriggers: boolean;
  dsTriggerStrength: string;
  dsLightbar: string;
  dsHaptics: boolean;
  dstorageCacheGb: number | null;
  useMfgUnlocker: boolean;
  mfgUnlocker: string;
  /** Pasta extra de mods (paths.modsDir → LARP_MODS_DIR); vazia = só a pasta mods do port. */
  modsDir: string;
  /** Pasta shader-replace alternativa (paths.shaderReplace); vazia = a do port. */
  shaderReplace: string;
}

export interface ControlsInfo {
  /** Port da instalação: define onde as opções vivem (controls.ini no LARP City, bindings.ini no VODKA). */
  port: LarpPort;
  controlsFile: string;
  controlsExists: boolean;
  menuFile: string;
  profile: ControlsProfile;
  /** Tecla(s) efetiva(s) de cada ação (controls.ini no LARP City; bindings.ini no VODKA: "F, E" ou "none"). */
  bindings: Record<string, string>;
  /** sensitivity, invert_y, wheel_invert, vehicle_auto_center, keyboard_driving. */
  options: Record<string, string>;
  /** controls, prompts e opções do DualSense do menu_style.ini (com o padrão quando ausentes). */
  menu: Record<string, string>;
  /** O jogo vai abrir pela cópia launch-vicestation.ps1 para a escolha de ícones valer. */
  launchOverride: boolean;
  /** Vodka Continued: ações e opções novas do bindings.ini (nitro, rolagem e tiro da aeronave, aceleração gradual...). */
  extended?: boolean;
}

export interface ControlsPatch {
  profile?: 'classic' | 'modern';
  menu?: Record<string, string>;
  options?: Record<string, string>;
  bindings?: Record<string, string>;
}

export interface TroubleshootCheck {
  id: 'nv-heap' | 'vram' | 'hybrid-gpu' | 'ttdb' | 'rt-local-shadows' | 'gpu-support' | 'pagefile' | 'driver' | 'hags' | 'gamefiles' | 'foreign-shaders' | 'remappers' | 'overlays' | 'memory-disk' | 'power-plan' | 'refresh-rate' | 'game-disk' | 'game-mode' | 'battery' | 'ram-speed';
  status: 'ok' | 'warn' | 'problem' | 'info';
  title: string;
  detail: string;
  actions: DiagnosisAction[];
}

/** Um grupo de linhas do log do LARP/VODKA com a mesma explicação (catálogo do Diagnóstico). */
export interface LogFinding {
  id: string;
  /** crash: pode fechar o jogo · problem: algo não funciona ou fica pior · info: pode ignorar. */
  severity: 'crash' | 'problem' | 'info';
  title: string;
  text: string;
  count: number;
  /** Quantas dessas linhas eram ERROR (o resto, WARN). */
  errors: number;
  /** Até 3 linhas originais, como exemplo. */
  samples: string[];
}

export interface LogReport {
  files: string[];
  /** Quando o log foi escrito pela última vez. */
  at: string | null;
  lines: number;
  findings: LogFinding[];
}

export interface Diagnosis {
  /** Identificador do problema conhecido ou "unknown". */
  id: string;
  code: number | null;
  codeHex: string | null;
  at: string | null;
  durationSec: number | null;
  title: string;
  cause: string;
  steps: string[];
  actions: DiagnosisAction[];
  /** O que foi encontrado nos logs e arquivos e embasou o diagnóstico. */
  evidence: string[];
}

export type LarpOptionKey = 'frame_rate' | 'stream_budget' | 'fsr_fg_version';

export interface LarpInfo {
  dir: string;
  /** true quando a pasta tem tudo o que o VIceStation precisa para iniciar o jogo. */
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
  /** Componentes de terceiros que o port precisa ao lado dele (VODKA e Clancy): o VIceStation baixa e confere cada um. */
  components?: PortComponent[];
}

export interface PortComponent {
  /** D3D12, FSR, DLSS, Streamline, MFG, SDL3, Shaders. */
  id: string;
  ok: boolean;
  /** Sem ele o jogo abre do mesmo jeito (ex.: FSR e DLSS no Clancy). */
  optional: boolean;
}

/** Escolhas de abertura do VIctory Bogdy que não são ajustes do jogo (vicestation-bogdy.json na pasta do port). */
export interface BogdyLaunchOptions {
  /** --stream-budget em MB; null = o VIceStation escolhe pela placa. */
  streamBudget: number | null;
  /** Carregar a pasta mods\\ (o menu do port vem nela). */
  mods: boolean;
  /** Ajustes do motor que o pacote liga em Radeon. Sem efeito nas outras placas. */
  amdTuning: boolean;
  /** Pares BOGDY_NOME=valor ou VICTORY_NOME=valor, separados por ponto e vírgula. */
  extra: string;
}

/**
 * Opções de abertura do Clancy que o Clancy Launcher guarda no launcher.ini (mesmas chaves e padrões).
 * O VIceStation as assume, grava no mesmo arquivo e aplica ao abrir o clancy.exe, como o launcher faria.
 */
export interface ClancyLaunchOptions {
  windowMode: 'borderless' | 'fullscreen';
  /** CLANCY_DISPLAY_SIZE=host: o jogo no tamanho do monitor. */
  screenSize: boolean;
  weatherFix: boolean;
  /** Micromapas de opacidade no ray tracing (CLANCY_RT_OMM=0 quando desligado). */
  rtOmm: boolean;
  /** Prioridade acima do normal (CLANCY_PRIORITY) e tarefa Games do Windows (CLANCY_MMCSS). */
  priority: boolean;
  mmcss: boolean;
  /** Mods das pastas mods (desligado = CLANCY_NO_MODS=1). */
  mods: boolean;
  evenPacing: boolean;
  pipelinesAll: boolean;
  metrics: boolean;
  audioLock: 'auto' | 'on' | 'off';
  /** 2000 a 16000 MB; null = automático. */
  streamBudget: number | null;
  fsrVersion: 'newest' | '3.1';
  /** Variáveis CLANCY_* extras: "CLANCY_X=1; CLANCY_Y=2". */
  extra: string;
}

/** Como o jogo terminou: parado pelo VIceStation, fechado pelo usuário (janela/quit) ou erro. */
export type ExitKind = 'stopped' | 'user' | 'crash';

/** Preparo de um motor nativo antes de o jogo abrir. `done` de 0 a 1; null enquanto não há contagem. */
export interface GamePreparing {
  step: number;
  steps: number;
  done: number | null;
  /** O jogo abre sozinho no fim; sem isto, é só o preparo. */
  play?: boolean;
  /** Dá para pular e jogar agora. */
  canSkip?: boolean;
  /** Vodka Continued nativo: o jogo precisa abrir uma vez para listar os shaders, e quem manda é o jogador. */
  ask?: boolean;
  startedAt?: string;
}

/** before: o VIceStation prepara com o jogo fechado · opening: o port prepara ao abrir, com o andamento aqui · ingame: dentro do jogo. */
export interface ShaderStatus {
  how: 'before' | 'opening' | 'ingame';
  ready: boolean;
  port: LarpPort;
}

export interface GameStatus {
  running: boolean;
  /** 'vice-station' quando foi iniciado por nós; 'external' quando já estava aberto por fora. */
  source: 'vice-station' | 'external' | null;
  pid: number | null;
  startedAt: string | null;
  /** Última execução encerrada (iniciada pelo VIceStation). */
  lastExit: { code: number | null; at: string; durationSec: number; stoppedByUser?: boolean; exitKind?: ExitKind; compat?: boolean; /** Abertura só para preparar os shaders. */ prepOnly?: boolean; prepared?: boolean } | null;
  preparing?: GamePreparing | null;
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
  stopGame(): Promise<LaunchResult>;
  launchGame(opts?: { ignoreVendorMismatch?: boolean; compat?: boolean }): Promise<LaunchResult>;
  getGameStatus(): Promise<GameStatus>;
  /** Pula o preparo do motor nativo em andamento. */
  /** 'skip': para o preparo e abre o jogo; 'cancel': para e não abre. */
  stopPreparing(how: 'skip' | 'cancel'): Promise<boolean>;
  /** Prepara os shaders agora, sem abrir o jogo. */
  prepareNow(): Promise<LaunchResult>;
  getShaderStatus(): Promise<ShaderStatus | null>;
  /** Mostra um aviso de conquista de teste depois de alguns segundos. */
  testOverlay(): Promise<'shown' | 'exclusive' | 'failed'>;
  onGameStatus(cb: (status: GameStatus) => void): () => void;
  readPlayLog(lines: number): Promise<string>;
  openPath(target: 'larp' | 'game' | 'logs-larp'): Promise<void>;
  listLarpReleases(force?: boolean): Promise<LarpReleasesResult>;
  /** A última lista salva (sem rede), ou null. */
  cachedLarpReleases(): Promise<LarpReleasesResult | null>;
  chooseInstallDir(): Promise<InstallDirChoice | null>;
  installLarp(request: InstallRequest): Promise<InstallResult>;
  cancelInstall(): Promise<void>;
  onInstallProgress(cb: (p: InstallProgress) => void): () => void;
  getAppUpdateState(): Promise<AppUpdateState>;
  checkAppUpdate(): Promise<AppUpdateState>;
  downloadAppUpdate(): Promise<AppUpdateState>;
  installAppUpdate(): Promise<void>;
  /** Baixa e, ao terminar, reinicia o app para instalar (com o jogo aberto, espera ele fechar). */
  updateAndRestart(): Promise<AppUpdateState>;
  onAppUpdate(cb: (s: AppUpdateState) => void): () => void;
  openExternal(url: string): Promise<void>;
  listSaves(): Promise<SavesInfo | null>;
  listBackups(): Promise<BackupsInfo>;
  createBackup(note: string): Promise<IpcResult<BackupEntry>>;
  restoreBackup(id: string): Promise<IpcResult<{ safetyBackup: BackupEntry | null }>>;
  deleteBackup(id: string): Promise<IpcResult>;
  chooseBackupDir(): Promise<IpcResult<BackupsInfo> | null>;
  openBackupDir(): Promise<void>;
  openSavesDir(): Promise<void>;
  getControls(): Promise<ControlsInfo | null>;
  /** settings.ini, controls.ini ou menu_style.ini mudou (o F10 grava na hora). */
  onLarpFilesChanged(cb: (files: string[]) => void): () => void;
  /** Pasta onde o LARP é instalado/atualizado (a escolhida ou a da instalação atual). */
  getInstallDir(): Promise<InstallDirChoice | null>;
  getInstallTarget(request: InstallTargetRequest): Promise<InstallTarget | null>;
  getLarpAutoUpdate(): Promise<LarpAutoUpdateState>;
  onLarpAutoUpdate(cb: (s: LarpAutoUpdateState) => void): () => void;
  /** O usuário aceitou a versão nova do LARP: instala agora (ou quando o jogo fechar). */
  larpUpdateNow(): Promise<LarpAutoUpdateState>;
  /** Volta a receber atualizações do LARP depois de instalar uma versão anterior. */
  releaseLarpHold(): Promise<Settings>;
  listLarpBackups(): Promise<LarpBackup[]>;
  restoreLarpBackup(id: string): Promise<IpcResult<string>>;
  deleteLarpBackup(id: string): Promise<IpcResult<null>>;
  /** null em data quando o usuário cancela o diálogo. */
  exportSettings(): Promise<IpcResult<string | null>>;
  importSettings(): Promise<IpcResult<ImportReport | null>>;
  exportSaves(): Promise<IpcResult<string | null>>;
  importSaves(kind: 'zip' | 'folder'): Promise<IpcResult<ImportSavesResult | null>>;
  createSavesFolder(): Promise<IpcResult<string>>;
  getRecommendations(): Promise<IpcResult<RecommendationsInfo>>;
  applyRecommendations(keys: string[]): Promise<IpcResult<RecommendationsInfo>>;
  undoRecommendations(): Promise<IpcResult<RecommendationsInfo>>;
  getAutoTune(): Promise<AutoTuneState>;
  /** Volta a configuração de antes do último ajuste automático e desliga o ajuste automático. */
  undoAutoTune(): Promise<IpcResult<AutoTuneState>>;
  onAutoTuneApplied(cb: (entry: AutoTuneEntry) => void): () => void;
  getAchievements(): Promise<AchievementsState>;
  getPlayStats(): Promise<PlayStats>;
  /** Capa do jogo lida da pasta do jogo instalado (data URLs), ou null sem imagem. */
  getGameArt(): Promise<GameArt>;
  /** Diz qual conquista é um nº do jogo pendente; dali em diante ela desbloqueia sozinha. newly: desbloqueadas agora (a Mítica pode vir junto, por último). */
  assignAchievement(xboxId: string, id: string): Promise<IpcResult<{ state: AchievementsState; newly: string[] }>>;
  dismissAchievement(xboxId: string): Promise<IpcResult<AchievementsState>>;
  /** Lê o play.log agora (o resultado com novidade chega por onAchievementsDetected). */
  scanAchievements(): Promise<AchievementsState>;
  onAchievementsDetected(cb: (r: { state: AchievementsState; newly: string[]; pendingAdded: string[] }) => void): () => void;
  // ---------- VIce Codex ----------
  getCodex(): Promise<CodexInfo>;
  /** Procura no GitHub uma versão nova do Codex. */
  /** now: consulta o GitHub na hora, em vez de valer a consulta dos últimos minutos. */
  checkCodex(now?: boolean): Promise<CodexInfo>;
  /** Baixa e confere a versão nova; a aba recarrega sozinha. */
  installCodex(): Promise<IpcResult<string>>;
  /** Abre (ou leva) a janela do Codex para um monitor; null = o monitor do VIceStation. */
  openCodexWindow(displayId: number | null, route: string): Promise<void>;
  onCodexChanged(cb: (info: CodexInfo) => void): () => void;
  listDisplays(): Promise<DisplayInfo[]>;
  onDisplaysChanged(cb: () => void): () => void;
  // ---------- VIceMenu ----------
  /** Console que o port usa ao jogar com este perfil. */
  getConsole(profile: Profile): Promise<Profile>;
  getViceMenu(): Promise<ViceMenuState>;
  checkViceMenu(force: boolean): Promise<{ ok: boolean; data?: ViceMenuState; error?: string }>;
  updateViceMenu(): Promise<{ ok: boolean; data?: ViceMenuState; error?: string }>;
  onViceMenu(cb: (s: ViceMenuState) => void): () => void;
  /** Troca o atalho do controle em todos os ports (com o jogo aberto, vale na hora). */
  setViceMenuPad(pad: string): Promise<IpcResult<ViceMenuState>>;
  viceMenuOpenFolder(): Promise<void>;
  setControls(patch: ControlsPatch): Promise<IpcResult<ControlsInfo>>;
  getGameSettings(): Promise<GameSettingsInfo | null>;
  setGameSettings(patch: Record<string, string>): Promise<IpcResult<GameSettingsInfo>>;
  resetGameSettings(): Promise<IpcResult<GameSettingsInfo>>;
  getVodkaLaunch(): Promise<IpcResult<VodkaLaunchOptions | null>>;
  setVodkaLaunch(patch: Partial<VodkaLaunchOptions>): Promise<IpcResult<VodkaLaunchOptions>>;
  getClancyLaunch(): Promise<IpcResult<ClancyLaunchOptions | null>>;
  setClancyLaunch(patch: Partial<ClancyLaunchOptions>): Promise<IpcResult<ClancyLaunchOptions>>;
  /** Opções de abertura do VIctory Bogdy, do LARP More Better, do Suspect e do Tequila; null nos outros ports. */
  getBogdyLaunch(): Promise<IpcResult<BogdyLaunchOptions | null>>;
  setBogdyLaunch(patch: Partial<BogdyLaunchOptions>): Promise<IpcResult<BogdyLaunchOptions>>;
  /** Nativo × Legacy da instalação atual; null nos ports sem a escolha. */
  getRenderMode(): Promise<RenderModeState | null>;
  listInstalledPorts(): Promise<InstalledPort[]>;
  /** Escolhe um .zip/.7z/.rar ou uma pasta e diz que port é. null em data quando o usuário desiste. */
  pickBuild(kind: 'archive' | 'folder'): Promise<IpcResult<ImportPreview | null>>;
  /** Importa a build que o pickBuild acabou de mostrar. O andamento vem por onInstallProgress. */
  importBuild(): Promise<InstallResult>;
  /** Escolhe em que pasta a build vai ficar. null = desistiu. */
  pickBuildDir(): Promise<IpcResult<ImportPreview | null>>;
  useInstalledPort(dir: string): Promise<IpcResult<{ savesCopied: boolean; modsNote?: string }>>;
  removeInstalledPort(dir: string): Promise<IpcResult<null>>;
  getMods(force?: boolean): Promise<IpcResult<ModsInfo>>;
  installMod(id: string): Promise<IpcResult<ModsInfo>>;
  getServers(): Promise<IpcResult<ServersInfo>>;
  joinServer(id: string): Promise<IpcResult<JoinResult>>;
  openServerPage(id: string): Promise<void>;
  getHost(): Promise<HostState>;
  startHost(config: HostConfig): Promise<IpcResult<HostState>>;
  stopHost(): Promise<IpcResult<HostState>>;
  openHostFolder(): Promise<void>;
  setVise(on: boolean): Promise<IpcResult<ModsInfo>>;
  removeMod(id: string): Promise<IpcResult<ModsInfo>>;
  /** null abre a janela de escolha; o resultado vem nulo quando o jogador desiste. */
  importMods(files: File[] | null, replace?: string): Promise<IpcResult<ModsInfo | null>>;
  /** Quantos mods do port em uso têm versão nova. */
  countModUpdates(): Promise<number>;
  /** Abre a janela da VIceTubeRadio. */
  openRadio(): Promise<IpcResult<null>>;
  openModPage(id: string): Promise<void>;
  setRenderMode(mode: RenderMode): Promise<IpcResult<RenderModeChange>>;
  /** O motor que uma instalação nova do port vai baixar. */
  chooseRenderMode(port: LarpPort, mode: RenderMode): Promise<Settings>;
  /** FPS esperado (e medido) e espaço em disco de cada port que roda neste PC, por motor. */
  getPerformance(): Promise<PerformanceInfo>;
  /** Baixa e confere os componentes que faltam ao port instalado (VODKA, Vodka AMD, Clancy). */
  installPortComponents(): Promise<IpcResult<LarpInfo>>;
  getEditions(): Promise<IpcResult<EditionsState>>;
  setEditions(patch: Partial<EditionsChoice>): Promise<IpcResult<EditionsResult>>;
  installEditionUnlocker(): Promise<IpcResult<EditionsResult>>;
  removeEditionUnlocker(): Promise<IpcResult<EditionsResult>>;
  diagnoseLastExit(): Promise<Diagnosis | null>;
  troubleshootChecks(): Promise<TroubleshootCheck[]>;
  /** Sintomas que o usuário escolhe no Diagnóstico, com as correções para o port instalado. */
  symptomHelp(): Promise<SymptomHelp[]>;
  scanGameLog(): Promise<LogReport | null>;
  runDiagnosisAction(id: DiagnosisActionId): Promise<IpcResult<string>>;
  readLogTail(lines: number): Promise<string>;
  /** O que vai junto de um relato de problema, já sem dados pessoais. */
  getReport(): Promise<import('./report').ReportInfo>;
  /** Abre no navegador o formulário do GitHub já preenchido. */
  openReport(what: string, withLog: boolean): Promise<void>;
  openLogFolder(): Promise<void>;
  showInFolder(file: string): Promise<void>;
  log(level: 'info' | 'warn' | 'error', message: string): void;
}

/** Conquistas locais (achievements.json na pasta de dados do app; nada sai do PC). */
export type UnlockSource = 'manual' | 'auto' | 'inferred';
export interface AchievementUnlock {
  at: string;
  source: UnlockSource;
}
export interface AchievementsState {
  unlocked: Record<string, AchievementUnlock>;
  /** O arquivo estava ilegível; uma cópia foi guardada ao lado como achievements.json.corrupt-<data>. */
  corrupt: boolean;
  /** Conquistas que o jogo reportou com um nº ainda sem correspondência na lista. */
  pending: AchievementPending[];
  /** nº do jogo (Xbox) → id da conquista na lista. */
  xboxIds: Record<string, string>;
}
/** Tempo de jogo das sessões abertas pelo VIceStation. */
export interface PlayStats {
  totalSec: number;
  sessions: number;
  lastPlayedAt: string | null;
  lastDurationSec: number | null;
  /** Segundos jogados por dia (AAAA-MM-DD, hora local), nos últimos 60 dias. */
  daily?: Record<string, number>;
}

export interface AchievementPending {
  xboxId: string;
  at: string;
}

/** Imagens do próprio jogo instalado: a arte larga (SplashScreenImage) e a capa quadrada (Logo). */
export interface GameArt {
  wide: string | null;
  square: string | null;
}
