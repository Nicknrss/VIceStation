/**
 * VIceMenu: o menu dentro do jogo, igual em todos os ports (assets/vicemenu). Tipos e regras do atalho do
 * controle, sem Node nem DOM, para o processo principal, a interface e os testes.
 */
import type { LarpPort } from './types';

/** Versão do pacote em assets/vicemenu (projeto próprio: github.com/Nicknrss/VIceMenu). */
export const VICEMENU_VERSION = '0.5.1';

/** Botões que o menu aceita no atalho, na ordem em que ele os escreve. */
export const VICEMENU_BUTTONS = ['LB', 'RB', 'LT', 'RT', 'LS', 'RS', 'View', 'Menu', 'A', 'B', 'X', 'Y', 'Up', 'Down', 'Left', 'Right'] as const;

/**
 * O atalho de fábrica: RB + direcional para baixo (pedido do usuário na 3.5.0: é dos poucos que não esbarram em
 * comandos do próprio jogo). Até a 3.4.0 era RB + ← (VICEMENU_OLD_DEFAULT_PAD).
 */
export const VICEMENU_DEFAULT_PAD = 'RB+Down';
export const VICEMENU_OLD_DEFAULT_PAD = 'RB+Left';

/** Atalho na forma em que o menu o grava (2 ou 3 botões, em ordem); null se não for válido. "auto" é o padrão. */
export function normalizeViceMenuPad(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  if (value.trim().toLowerCase() === 'auto') return VICEMENU_DEFAULT_PAD;
  const parts = value.split('+').map(s => s.trim().toLowerCase());
  const buttons = VICEMENU_BUTTONS.filter(b => parts.includes(b.toLowerCase()));
  return buttons.length === parts.length && buttons.length >= 2 && buttons.length <= 3 ? buttons.join('+') : null;
}

/**
 * Atalhos que os próprios ports já usam: View + Menu e LB + RB + View abrem o menu de ajustes do motor no LARP
 * City, no VODKA e no Clancy (crates/*-hle/src/modules/gameinput.rs). Com eles, os dois menus abririam juntos.
 */
export function viceMenuPadConflict(pad: string): boolean {
  return ['View+Menu', 'LB+RB+View'].includes(normalizeViceMenuPad(pad) ?? '');
}

/** Tecla que abre o menu no teclado: a primeira livre em cada port. */
export function viceMenuKey(port: LarpPort | null | undefined): string {
  return port === 'bogdy' ? 'F2' : 'F4';
}

/** Por que o menu não entra: mods desligados nos ajustes do port, arquivo removido (antivírus) ou erro ao gravar. */
export type ViceMenuProblem = 'mods-off' | 'missing' | 'error';

export interface ViceMenuState {
  enabled: boolean;
  port: LarpPort | null;
  /** Os arquivos do menu estão na pasta de mods do port. */
  installed: boolean;
  dir: string | null;
  pad: string;
  gameRunning: boolean;
  /** Situação no jogo aberto agora, lida do ViceHook.log. */
  inGame: 'off' | 'loading' | 'loaded' | 'failed';
  /** Versão que entra nos ports, e a mais nova do GitHub se houver outra. */
  version: string;
  update: string | null;
  problem: ViceMenuProblem | null;
  error?: string;
}
