/** Dicionários do catálogo do LARP City por idioma. Inglês = texto original do LARP (null aqui). */
import type { Locale } from '../../shared/types';
import type { LarpDict } from './larpTypes.ts';
import { larpptBR } from './locales/larp-pt-BR.ts';
import { larpes } from './locales/larp-es.ts';
import { larpfr } from './locales/larp-fr.ts';
import { larpde } from './locales/larp-de.ts';
import { larpit } from './locales/larp-it.ts';
import { larpja } from './locales/larp-ja.ts';
import { larpzhCN } from './locales/larp-zh-CN.ts';
import { larpko } from './locales/larp-ko.ts';
import { larpru } from './locales/larp-ru.ts';
import { larppl } from './locales/larp-pl.ts';
import { larptr } from './locales/larp-tr.ts';
import { larpnl } from './locales/larp-nl.ts';
import { larpar } from './locales/larp-ar.ts';

export const LARP_DICTS: Record<Locale, LarpDict | null> = {
  'pt-BR': larpptBR,
  en: null,
  es: larpes,
  fr: larpfr,
  de: larpde,
  it: larpit,
  ja: larpja,
  'zh-CN': larpzhCN,
  ko: larpko,
  ru: larpru,
  pl: larppl,
  tr: larptr,
  nl: larpnl,
  ar: larpar,
};

export function larpDict(locale: Locale): LarpDict | null {
  return LARP_DICTS[locale] ?? null;
}

/** Títulos e nomes de teclas em inglês (os nomes e descrições vêm do catálogo original). */
export const LARP_EN: Pick<LarpDict, 'groups' | 'actionGroups' | 'keys'> = {
  groups: { upscaling: 'Upscaler and frame generation', image: 'Image and textures', effects: 'Effects and color', interface: 'Interface and camera', advanced: 'Memory and driver', other: 'Other' },
  actionGroups: { movement: 'Movement', actions: 'Actions', menus: 'Menus and D-pad', vehicles: 'Vehicles', aircraft: 'Aircraft' },
  keys: { left: 'Left button', right: 'Right button', middle: 'Middle button', mouse4: 'Mouse 4 (side)', mouse5: 'Mouse 5 (side)', space: 'Space', none: 'None' },
};
