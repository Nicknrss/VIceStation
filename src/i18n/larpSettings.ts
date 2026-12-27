/**
 * Nomes e descrições traduzidos dos ajustes principais do LARP City (menu F10), a partir das
 * descrições oficiais em shared/larp/catalog.ts, incluindo as Opções avançadas. Em inglês vale o
 * texto original do LARP.
 */
import type { Locale } from '../../shared/types';
import { anySetting, currentKey } from '../../shared/larp/port-settings';
import { larpDict, LARP_EN } from './larpDicts.ts';
import { PORT_SETTINGS_DICTS, type PortSettingKey } from './locales/port-settings.ts';
import { vcChoice, vcSetting } from './locales/vc-settings.ts';
import type { AdvancedKey, ChoiceKey, SettingGroupId, SettingKey } from './larpTypes.ts';

export const SETTING_GROUPS: { id: SettingGroupId; keys: string[] }[] = [
  { id: 'upscaling', keys: ['upscaler', 'upscaler_mode', 'upscaler_sharpening', 'frame_generation', 'frame_generator', 'reflex'] },
  { id: 'image', keys: ['resolution', 'frame_rate', 'scaling_mode', 'texture_detail', 'taa', 'sync_interval'] },
  { id: 'effects', keys: ['motion_blur', 'motion_blur_limit', 'motion_blur_scale', 'gamma', 'exposure'] },
  { id: 'interface', keys: ['language', 'hud_placement', 'hud_scale', 'first_person'] },
  { id: 'advanced', keys: ['nvapi_cvv', 'keep_graphics_pipelines'] },
];

export function settingGroupTitle(id: SettingGroupId, locale: Locale): string {
  return (larpDict(locale) ?? LARP_EN).groups[id];
}

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  de: 'Deutsch',
  fr: 'Français',
  pl: 'Polski',
  tr: 'Türkçe',
  'zh-CN': '简体中文',
  'zh-TW': '繁體中文',
  es: 'Español',
  'pt-BR': 'Português (Brasil)',
  ru: 'Русский',
  it: 'Italiano',
};

/** Nomes próprios: iguais em todos os idiomas. */
const BRAND_CHOICES: Record<string, string> = { dlss: 'DLSS (NVIDIA)', fsr: 'FSR (AMD)', xess: 'XeSS (Intel)', rcas: 'RCAS', cas: 'CAS', 'series-s-fsr': 'Series S + FSR', 'series-s': 'Series S', 'series-x': 'Series X', '1080p-to-1440p': '1080p → 1440p', '1080p-fsr': '1080p + FSR', 'native-1440p': '1440p', dittosr: 'DittoSR', ditto: 'DittoSR', boost: 'Boost', frame_warp: 'Reflex + Frame Warp', xbox: 'Xbox', playstation: 'PlayStation', steam: 'Steam', mvfg: 'MVFG', '16x': '16x', ultra: 'Ultra' };

/** A mesma opção com chave diferente em cada port. */
const SAME_AS: Record<string, PortSettingKey> = { dlss_rr: 'ray_reconstruction', reflex_warp: 'frame_warp', antilag2: 'anti_lag' };

const portDict = (locale: Locale) => (locale === 'en' ? null : PORT_SETTINGS_DICTS[locale]);

const setting = (key: string, locale: Locale): [string, string] | undefined => {
  const d = larpDict(locale);
  // Ports com os nomes antigos do LARP (tex_lod_scale_global…) usam a tradução da chave atual.
  const now = currentKey(key);
  const own = d?.settings[now as SettingKey] ?? d?.advanced[now as AdvancedKey];
  if (own) return own;
  const vc = vcSetting(key, locale);
  if (vc) return vc;
  const port = portDict(locale);
  if (!port) return undefined;
  const button = /^pad_(\w+)$/.exec(key)?.[1];
  if (button) {
    const name = button.length <= 2 && button !== 'up' ? button.toUpperCase() : button[0].toUpperCase() + button.slice(1);
    return [port.settings.pad[0].replace('{b}', port.choices[name] ?? name), port.settings.pad[1]];
  }
  return port.settings[(SAME_AS[key] ?? key) as PortSettingKey];
};

export function settingLabel(key: string, locale: Locale): string {
  return setting(key, locale)?.[0] || anySetting(key)?.label || key;
}

export function settingAbout(key: string, locale: Locale): string {
  return setting(key, locale)?.[1] || anySetting(key)?.about || '';
}

export function choiceLabel(key: string, choice: string, locale: Locale): string {
  if (key === 'language') return LANGUAGE_NAMES[choice] ?? choice;
  const vc = vcChoice(key, choice, locale);
  if (vc) return vc;
  const d = larpDict(locale);
  if (d && choice in d.choices) return d.choices[choice as ChoiceKey];
  return BRAND_CHOICES[choice] ?? portDict(locale)?.choices[choice] ?? choice;
}
