import type { Locale } from '../../shared/types';
import { en } from './en';
import { es } from './es';
import { fr } from './fr';
import { de } from './de';
import { it } from './it';
import { ja } from './ja';
import { zhCN } from './zh-CN';
import { ko } from './ko';
import { ru } from './ru';
import { pl } from './pl';
import { tr } from './tr';
import { nl } from './nl';
import { ar } from './ar';

/** Tabelas por idioma; o pt-BR é a própria chave. */
export const MAIN_STRINGS: Partial<Record<Locale, Record<string, string>>> = {
  'en': en,
  'es': es,
  'fr': fr,
  'de': de,
  'it': it,
  'ja': ja,
  'zh-CN': zhCN,
  'ko': ko,
  'ru': ru,
  'pl': pl,
  'tr': tr,
  'nl': nl,
  'ar': ar,
};
