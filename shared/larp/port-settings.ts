/**
 * Os ajustes do jogo que cada port de fato oferece no menu F10. Os ports derivam do LARP City, mas cada um
 * soma opções e valores: o XeSS, por exemplo, existe no Vodka Nvidia, no Vodka AMD e no VIctory Bogdy, e não
 * no LARP City nem no Clancy. Tudo que lê ou grava o settings.ini passa por aqui com o port instalado.
 */
import { LARP_RENAMED_KEYS, LARP_SETTINGS, LARP_SETTINGS_BY_KEY, LARP_SETTINGS_VERSION, type LarpSettingDef } from './catalog';
import { buildLmb, LMB_SETTINGS_VERSION, type LmbField } from './lmb-catalog';
import { DELUXE_SETTINGS, DELUXE_SETTINGS_VERSION } from './deluxe-catalog';
import { BOGDY_NVIDIA_SETTINGS, BOGDY_NVIDIA_SETTINGS_VERSION } from './bogdy-nvidia-catalog';
import { SUSPECT_NATIVE_SETTINGS, SUSPECT_NATIVE_VERSION } from './suspect-native-catalog';
import { PORT_CATALOGS } from './port-catalogs';

/**
 * Igual a LarpPort (shared/types.ts), repetido para este módulo não depender dele, mais os motores com ajustes próprios: o
 * nativo do VIctory Bogdy (edições AMD, "bogdy-deluxe", e NVIDIA) e o Suspect Nativo. "suspect" é o Suspect Classic, que guarda tudo num .toml igual ao do LMB.
 */
export type SettingsPort = 'larpcity' | 'lmb' | 'suspect' | 'suspect-native' | 'bogdy-deluxe' | 'bogdy-nvidia' | 'cnf' | keyof typeof PORT_CATALOGS;

/** O motor nativo do VIctory Bogdy, em qualquer das edições. */
export const isBogdyNative = (port: SettingsPort): boolean => port === 'bogdy-deluxe' || port === 'bogdy-nvidia';

/** Ajustes num .toml com o esquema do LARP More Better (lmb.toml, suspect.toml), e não no settings.ini. */
export const usesToml = (port: SettingsPort): boolean => port === 'lmb' || port === 'suspect';

/** A seção [layer] é lida pelo LARP City e pelo Clancy; os ports do VODKA e o VIctory Bogdy não a têm. */
const LAYER = LARP_SETTINGS.filter(s => s.section === 'layer');

const byPort = new Map<SettingsPort, LarpSettingDef[]>();
const byKey = new Map<SettingsPort, Record<string, LarpSettingDef>>();

let lmbBuilt: ReturnType<typeof buildLmb> | null = null;
const lmb = () => (lmbBuilt ??= buildLmb(anySetting, currentKey));
/** Onde o larp-more-better guarda cada opção no lmb.toml. */
export const lmbFields = (): ReadonlyMap<string, LmbField> => lmb().fields;

export function settingsFor(port: SettingsPort): LarpSettingDef[] {
  if (port === 'larpcity') return LARP_SETTINGS;
  // O CNF só se ajusta no menu dele (F11).
  if (port === 'cnf') return [];
  if (port === 'lmb' || port === 'suspect') return lmb().defs;
  if (port === 'suspect-native') return SUSPECT_NATIVE_SETTINGS;
  if (port === 'bogdy-deluxe') return DELUXE_SETTINGS;
  if (port === 'bogdy-nvidia') return BOGDY_NVIDIA_SETTINGS;
  let list = byPort.get(port);
  if (!list) {
    list = PORT_CATALOGS[port].items.map(i => (typeof i === 'string' ? LARP_SETTINGS_BY_KEY[i] : i));
    if (port === 'clancy') list = [...list, ...LAYER.filter(l => !list!.some(s => s.key === l.key))];
    byPort.set(port, list);
  }
  return list;
}

export function settingsByKeyFor(port: SettingsPort): Record<string, LarpSettingDef> {
  let map = byKey.get(port);
  if (!map) {
    map = Object.fromEntries(settingsFor(port).map(s => [s.key, s]));
    byKey.set(port, map);
  }
  return map;
}

export function catalogVersionFor(port: SettingsPort): string {
  return port === 'cnf' ? '' : port === 'larpcity' ? LARP_SETTINGS_VERSION : port === 'lmb' ? LMB_SETTINGS_VERSION : port === 'suspect' ? '3.1.0' : port === 'suspect-native' ? SUSPECT_NATIVE_VERSION : port === 'bogdy-deluxe' ? DELUXE_SETTINGS_VERSION : port === 'bogdy-nvidia' ? BOGDY_NVIDIA_SETTINGS_VERSION : PORT_CATALOGS[port].version;
}

const NONE = new Map<string, string>();
const OLD_TO_NEW = new Map(LARP_RENAMED_KEYS);
const NEW_TO_OLD = new Map(LARP_RENAMED_KEYS.map(([old, now]) => [now, old] as [string, string]));

const currentNames = (port: SettingsPort) => port === 'larpcity' || port === 'cnf' || port === 'lmb' || port === 'suspect' || port === 'suspect-native' || port === 'bogdy-deluxe' || port === 'bogdy-nvidia' || PORT_CATALOGS[port].currentNames;

/** Chaves antigas que o próprio port ainda lê como as atuais no settings.ini dele. */
export function renamedFor(port: SettingsPort): ReadonlyMap<string, string> {
  return currentNames(port) ? OLD_TO_NEW : NONE;
}

/** O nome que o port usa para uma opção escrita com o nome atual ou com o antigo do LARP. */
export function keyInPort(key: string, port: SettingsPort): string {
  return (currentNames(port) ? OLD_TO_NEW : NEW_TO_OLD).get(key) ?? key;
}

/** O nome atual do LARP para uma chave de qualquer port (serve para traduções e agrupamentos). */
export function currentKey(key: string): string {
  return OLD_TO_NEW.get(key) ?? key;
}

const QUALITY = 'low,medium,high,ultra';

/** Opções avançadas de qualidade (Baixo/Médio/Alto/Ultra) que o jogo de fato lê. */
export function qualityKeysFor(port: SettingsPort): string[] {
  return settingsFor(port)
    .filter(s => isAdvanced(s) && s.choices.join() === QUALITY && !/no reader/i.test(s.about))
    .map(s => s.key);
}

/** Vai para a aba de Opções avançadas: as "untested" do LARP, onde quer que o port as guarde. */
export function isAdvanced(def: LarpSettingDef): boolean {
  return def.section === 'untested' || LARP_SETTINGS_BY_KEY[currentKey(def.key)]?.section === 'untested';
}

/** Primeira definição conhecida de uma chave em qualquer port (texto original em inglês). */
export function anySetting(key: string): LarpSettingDef | undefined {
  if (LARP_SETTINGS_BY_KEY[key]) return LARP_SETTINGS_BY_KEY[key];
  for (const port of Object.keys(PORT_CATALOGS) as SettingsPort[]) {
    const def = settingsByKeyFor(port)[key];
    if (def) return def;
  }
  return lmbBuilt?.defs.find(d => d.key === key);
}
