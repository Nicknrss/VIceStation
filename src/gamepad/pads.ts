/**
 * Qual controle está ligado, pelo nome que o Chromium dá ("Xbox 360 Controller (XInput STANDARD GAMEPAD)",
 * "DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)"…), e o nome de cada botão nele.
 * "Wireless Controller" sozinho é o DualShock 4, mas o "Xbox Wireless Controller" existe: o fabricante vem antes.
 */
export type PadKind = 'xbox' | 'playstation' | 'nintendo';
export type PadModel = 'xbox' | 'dualsense' | 'dualshock' | 'switch';

export function padModel(id: string): PadModel {
  if (/045e|xbox|xinput/i.test(id)) return 'xbox';
  if (/057e|nintendo|switch|joy-?con|^pro controller/i.test(id)) return 'switch';
  if (/dualsense|0ce6|0df2/i.test(id)) return 'dualsense';
  if (/054c|dualshock|wireless controller|playstation|\bps[345]\b/i.test(id)) return 'dualshock';
  return 'xbox';
}

const KIND: Record<PadModel, PadKind> = { xbox: 'xbox', dualsense: 'playstation', dualshock: 'playstation', switch: 'nintendo' };
export const padKind = (id: string): PadKind => KIND[padModel(id)];

export const PAD_NAMES: Record<PadModel, string> = { xbox: 'Xbox', dualsense: 'DualSense (PS5)', dualshock: 'DualShock (PS4)', switch: 'Nintendo Switch' };

/** Na ordem do "standard mapping" do W3C, que é por posição: 0 é sempre o botão de baixo (o B da Nintendo). */
const ARROWS = ['↑', '↓', '←', '→'];
export const PAD_BUTTONS: Record<PadModel, string[]> = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS', ...ARROWS, 'Xbox'],
  dualsense: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', ...ARROWS, 'PS'],
  dualshock: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3', ...ARROWS, 'PS'],
  switch: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'LS', 'RS', ...ARROWS, 'Home'],
};
