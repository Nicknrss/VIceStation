/**
 * Nativo × Legacy: vários ports trazem dois motores para o mesmo jogo.
 *
 *   legacy  o motor de sempre: roda o jogo do console por uma camada de compatibilidade
 *   native  um programa do Windows feito no próprio PC a partir dos arquivos do jogo; a primeira abertura prepara mais
 *
 * Onde cada port guarda a escolha:
 *   Vodka Continued e Tequila     os dois motores na mesma pasta; a escolha é uma opção do launcher-config.json
 *   Clancy (3.0 em diante)        também na mesma pasta; `engine` no launcher.ini
 *   Mandy                         também na mesma pasta; `engine` no vicestation-mandy.json
 *   Suspect, LARP More Better e VIctory Bogdy    um pacote por motor; cada um fica na sua pasta, lado a lado, e os saves acompanham
 *
 * Com um motor só: LARP City (Legacy), Darner e CNF (Nativo).
 *
 * Só funções puras: usado pelo processo principal e pela interface.
 */
import type { LarpPort } from './types';

export type RenderMode = 'native' | 'legacy';
export const RENDER_MODES: RenderMode[] = ['native', 'legacy'];

/** Os dois motores vêm na mesma pasta. */
const SAME_FOLDER: LarpPort[] = ['vodka', 'vodka-rdna', 'tequila', 'clancy', 'mandy'];
/** Um pacote (e uma pasta) por motor. */
const OWN_FOLDER: LarpPort[] = ['suspect', 'lmb', 'bogdy'];

export const hasRenderModes = (port: LarpPort | null | undefined): boolean => !!port && (SAME_FOLDER.includes(port) || OWN_FOLDER.includes(port));
export const modeHasOwnFolder = (port: LarpPort | null | undefined): boolean => !!port && OWN_FOLDER.includes(port);

/** Os motores que o port oferece: os dois, ou só um. É o que o cartão de cada port diz. */
export type PortEngines = 'both' | RenderMode;
export const portEngines = (port: LarpPort): PortEngines => (hasRenderModes(port) ? 'both' : port === 'darner' || port === 'cnf' ? 'native' : 'legacy');

export interface ModeCard {
  vendor?: string | null;
  name?: string | null;
  vramGB?: number | null;
}

/**
 * Por que este PC não roda o motor, ou null. Só o que o próprio port recusa ou declara:
 *   nvidia   Suspect Classic: só placas NVIDIA (GTX 16 e RTX)
 *   gpu      Vodka Continued nativo: recusa as Radeon RX 6000 e 7000. VIctory Bogdy nativo: só Radeon RX 6000 ou mais nova e
 *            NVIDIA GTX 16 e RTX; o Legacy dele pede DirectX 12 Ultimate completo, que as GTX 16 não têm
 *   windows  Vodka Continued nativo: pede o Windows 10 22H2 (build 19045) ou mais novo
 */
export type ModeBlock = 'nvidia' | 'gpu' | 'windows';
export function modeBlock(port: LarpPort, mode: RenderMode, card: ModeCard, windowsBuild: number | null): ModeBlock | null {
  if (port === 'suspect' && mode === 'legacy' && card.vendor && card.vendor !== 'NVIDIA') return 'nvidia';
  if ((port === 'vodka' || port === 'vodka-rdna') && mode === 'native') {
    if (/\bRX\s*[67]\d{3}/i.test(card.name ?? '')) return 'gpu';
    if (windowsBuild && windowsBuild < 19045) return 'windows';
  }
  if (port === 'bogdy') {
    if (mode === 'native' && card.name && !bogdyNativeVendor(card.name)) return 'gpu';
    if (mode === 'legacy' && /\bGTX\s*16\d{2}\b/i.test(card.name ?? '')) return 'gpu';
  }
  return null;
}

/**
 * A edição do motor nativo do VIctory Bogdy que serve à placa, ou null se nenhuma serve. O autor pede "RX 6000 o más nuevas"
 * na de AMD e GTX 16 ou RTX na de NVIDIA. Só vale o que o nome confirma.
 */
export function bogdyNativeVendor(name: string | null | undefined): 'AMD' | 'NVIDIA' | null {
  const n = name ?? '';
  if (/\bRX\s*(6\d{3}|7\d{3}|9\d{3})/i.test(n)) return 'AMD';
  return /\b(RTX|GTX\s*16\d{2})\b/i.test(n) ? 'NVIDIA' : null;
}

/**
 * O motor de uma versão do VIctory Bogdy, pela tag. Nativo: a V3.2 DELUXE, a V3.3 em diante e a edição NVIDIA da V1.1 em
 * diante. As outras (até a V3.2) são o motor de sempre.
 */
export function bogdyMode(version: string | null | undefined): RenderMode {
  const v = version ?? '';
  const m = /(\d+)\.(\d+)/.exec(v);
  if (/-deluxe\b/i.test(v)) return 'native';
  if (!m) return 'legacy';
  const [major, minor] = [Number(m[1]), Number(m[2])];
  if (/nvidia/i.test(v)) return major > 1 || minor >= 1 ? 'native' : 'legacy';
  return major > 3 || (major === 3 && minor >= 3) ? 'native' : 'legacy';
}

/**
 * O motor de uma instalação nova, enquanto o usuário não escolhe: o que o launcher de cada port usa.
 *   Suspect           NVIDIA → Legacy (Classic); AMD e Intel → Nativo, o único que roda nelas
 *   Vodka Continued   GeForce RTX e Radeon RX 9000 → Nativo; as outras → Legacy
 *   LARP More Better  Legacy: o Nativo pede um preparo longo e uns 65 GB
 *   Tequila           Legacy: o autor chama o Nativo de experimental
 *   Clancy            Nativo: o padrão do launcher dele; se a placa não servir, o jogo abre no Legacy
 *   Mandy             GeForce RTX e Radeon RX 6000 ou mais nova, com 8 GB ou mais → Nativo; as outras → Legacy
 *   VIctory Bogdy     Nativo onde ele roda (o autor parou o Legacy na V3.2 e pede o Windows 11 no Nativo)
 * É também o que a tela marca como recomendado.
 */
export function defaultMode(port: LarpPort, card: ModeCard, windowsBuild: number | null): RenderMode | null {
  if (!hasRenderModes(port)) return null;
  if (port === 'bogdy') return bogdyNativeVendor(card.name) && !(windowsBuild && windowsBuild < 22000) ? 'native' : 'legacy';
  if (port === 'clancy') return 'native';
  // 7,5: a placa de 8 GB informa um pouco menos.
  if (port === 'mandy') return /\bRTX\b|\bRX\s*[679]\d{3}/i.test(card.name ?? '') && (card.vramGB ?? 8) >= 7.5 ? 'native' : 'legacy';
  if (port === 'suspect') return !card.vendor || card.vendor === 'NVIDIA' ? 'legacy' : 'native';
  if (port === 'vodka' || port === 'vodka-rdna') {
    if (modeBlock(port, 'native', card, windowsBuild)) return 'legacy';
    return /\bRTX\b|\bRX\s*9\d{3}/i.test(card.name ?? '') ? 'native' : 'legacy';
  }
  return 'legacy';
}

/** O motor de uma versão do LARP More Better: a 0.9.0 trocou o motor de sempre pelo nativo ("Moonshot"). */
export function lmbMode(version: string | null | undefined): RenderMode {
  const m = /^v?(\d+)\.(\d+)/.exec(version ?? '');
  return m && (Number(m[1]) > 0 || Number(m[2]) >= 9) ? 'native' : 'legacy';
}

/** Um motor na tela: a versão que há para ele, se já está instalado e o que impede de usá-lo. */
export interface RenderModeOption {
  mode: RenderMode;
  /** A pasta (ou a mesma pasta, quando os dois motores vêm juntos) já está pronta para usar. */
  installed: boolean;
  version: string | null;
  dir: string | null;
  block: ModeBlock | null;
}
export interface RenderModeState {
  port: LarpPort;
  current: RenderMode;
  ownFolder: boolean;
  options: RenderModeOption[];
}
/** Resposta à troca. `needsInstall`: a escolha foi guardada, mas o outro motor ainda precisa ser baixado. */
export interface RenderModeChange {
  state: RenderModeState | null;
  needsInstall: boolean;
  /** Os saves da pasta anterior foram levados para esta. */
  savesCopied: boolean;
}
