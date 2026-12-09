/**
 * Nomes e descrições traduzidos dos ajustes principais do LARP City (menu F10), a partir das
 * descrições oficiais em shared/larp/catalog.ts, incluindo as Opções avançadas. Em inglês vale o
 * texto original do LARP.
 */
import type { Locale } from '../../shared/types';
import { LARP_SETTINGS_BY_KEY } from '../../shared/larp/catalog';
import { larpDict, LARP_EN } from './larpDicts.ts';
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
const BRAND_CHOICES: Record<string, string> = { dlss: 'DLSS (NVIDIA)', fsr: 'FSR (AMD)', dittosr: 'DittoSR', ditto: 'DittoSR', boost: 'Boost', ultra: 'Ultra' };

const setting = (key: string, locale: Locale) => {
  const d = larpDict(locale);
  return d?.settings[key as SettingKey] ?? d?.advanced[key as AdvancedKey];
};

export function settingLabel(key: string, locale: Locale): string {
  return setting(key, locale)?.[0] || LARP_SETTINGS_BY_KEY[key]?.label || key;
}

export function settingAbout(key: string, locale: Locale): string {
  return setting(key, locale)?.[1] || LARP_SETTINGS_BY_KEY[key]?.about || '';
}

export function choiceLabel(key: string, choice: string, locale: Locale): string {
  if (key === 'language') return LANGUAGE_NAMES[choice] ?? choice;
  const d = larpDict(locale);
  if (d && choice in d.choices) return d.choices[choice as ChoiceKey];
  return BRAND_CHOICES[choice] ?? choice;
}
