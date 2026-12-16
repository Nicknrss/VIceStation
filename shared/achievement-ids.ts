/**
 * Número de cada conquista no jogo (o id do Xbox, 1 a 54) e a marca dela no save.
 *
 * O jogo reporta as conquistas por número, na mesma ordem da lista pública; a Mítica não tem número (o
 * VIceStation a desbloqueia quando as outras 54 estão completas). Conferido em três fontes independentes:
 * SumoNoir Achievements (MIT, github.com/Sumo1433/SumoNoir-Achievements), GTA VI Achievements Enhanced
 * (github.com/AliAkczaa/gta-vi-achievements-enhanced) e Makita Launcher (GPL-3.0, de onde vêm as marcas do save).
 */
import { ACHIEVEMENTS } from './achievements';

/** Id da conquista na lista do VIceStation pelo número do jogo (índice 0 = nº 1). */
const BY_NUMBER: string[] = ACHIEVEMENTS.filter(a => !a.mythic).map(a => a.id);

export const ACHIEVEMENT_COUNT = 54;

export function achievementByNumber(n: number | string): string | null {
  const i = typeof n === 'number' ? n : /^\d{1,3}$/.test(n) ? Number(n) : NaN;
  return BY_NUMBER[i - 1] ?? null;
}

/** Marca de cada conquista no save de história (índice 0 = nº 1). */
export const ACHIEVEMENT_SAVE_HASHES: readonly string[] = [
  '0xaf850e8d', // just-like-paradise
  '0xbd49aa16', // paradise-lost
  '0x21257204', // t-s-ass-drug-money
  '0x13a0d6fb', // vice-city-baby
  '0x45cb3b4f', // top-of-the-world-ma
  '0x36399c2c', // you-gotta-know-when-to-get-off
  '0xd88de0da', // trust
  '0xcadb4575', // break-the-bank
  '0xfd1ba9f1', // family-matters
  '0x3c690b8e', // dwnfall
  '0x2241d73c', // hi-jacked
  '0xcabd2838', // snow-storm
  '0x8b8e2c87', // a-long-road
  '0xbf719465', // cunning-stunts
  '0x2778e472', // master-of-none
  '0x15884091', // the-shootist
  '0x62ebdb5b', // top-fun
  '0xf92507cb', // earn-cash-not-kudos
  '0x44ae9ee1', // baited-my-tackle
  '0x71df7942', // stick-fiddler
  '0xd6a01a0d', // road-to-rehabilitation
  '0x0918fefe', // this-was-no-boat-accident
  '0xea51c170', // the-lone-rider
  '0x69dc408b', // strangers-freaks
  '0x9c9825fe', // supply-demand
  '0x8dff08cc', // spin-on-this
  '0x8450c383', // positive-mental-attitude
  '0xcbe6d2ae', // fair-game
  '0x6a1d0f1c', // dont-touch-my-deck
  '0xad7995d4', // you-wainker
  '0xdda87631', // one-last-thing
  '0xdcaa0171', // hot-together
  '0x4be1dfe3', // retail-therapy
  '0x39c83bb0', // whip-it-good
  '0xb56d32f8', // gunslinger
  '0xa3730f04', // catch-me-if-you-can
  '0x12ea6df1', // challenging-tank
  '0x008ac932', // sneakthief
  '0x5c818122', // maximum-withdrawal
  '0xca205c52', // a-classic-blitz-play
  '0x713a950b', // the-goodtime-state
  '0xaa5d8750', // pest-control
  '0xb8672363', // in-the-beginning
  '0xd5005c95', // capital-offense
  '0xe2c2f81a', // lets-go-bowling
  '0xd51b5cc7', // personal-best
  '0xe37df98c', // actions-speak-louder
  '0xf13a1508', // bad-luck-i-guess
  '0x01f9b687', // the-truth-is-out-there
  '0x37bca20c', // ten-pin
  '0xbf0895b1', // dime-on-the-dollar
  '0x04a5a0ce', // treat-yo-self
  '0x72cdfd39', // little-boxes
  '0x25e86353', // on-the-spot
];
