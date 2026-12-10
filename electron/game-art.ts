/**
 * Capa do jogo: as imagens que o próprio jogo instalado traz e declara no MicrosoftGame.Config
 * (SplashScreenImage, a arte larga, e os *Logo, como Square480x480Logo: fica a maior capa). O VIceStation não
 * embute arte oficial: só lê os arquivos do jogo do usuário, sem copiar nem alterar nada.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { GameArt } from '../shared/types';

const MAX_BYTES = 12 * 1024 * 1024;
/** Só um nome de arquivo de imagem, sem pastas: nada fora da pasta do jogo. */
const SAFE_NAME = /^[\w][\w .-]{0,120}\.(png|jpe?g)$/i;
let cache: { key: string; art: GameArt } | null = null;

function imageSize(buf: Buffer): number {
  // PNG: largura e altura no IHDR. JPEG não é usado pelo jogo; vale como 0 (prioridade menor).
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) return buf.readUInt32BE(16) * buf.readUInt32BE(20);
  return 0;
}

function load(dir: string, name: string): { url: string; area: number } | null {
  if (!SAFE_NAME.test(name)) return null;
  const file = path.join(dir, name);
  try {
    const st = fs.statSync(file);
    if (!st.isFile() || st.size > MAX_BYTES) return null;
    const buf = fs.readFileSync(file);
    const mime = /\.png$/i.test(name) ? 'image/png' : 'image/jpeg';
    if (mime === 'image/png' && buf.readUInt32BE(0) !== 0x89504e47) return null;
    if (mime === 'image/jpeg' && !(buf[0] === 0xff && buf[1] === 0xd8)) return null;
    return { url: `data:${mime};base64,${buf.toString('base64')}`, area: imageSize(buf) };
  } catch {
    return null;
  }
}

export function readGameArt(gameExePath: string | null | undefined): GameArt {
  const none: GameArt = { wide: null, square: null };
  if (!gameExePath) return none;
  const dir = path.dirname(gameExePath);
  const config = path.join(dir, 'MicrosoftGame.Config');
  let text: string;
  let key: string;
  try {
    const st = fs.statSync(config);
    key = `${config}|${st.mtimeMs}|${st.size}`;
    if (cache?.key === key) return cache.art;
    if (st.size > 1024 * 1024) return none;
    text = fs.readFileSync(config, 'utf8');
  } catch {
    return none;
  }
  // Atributos como no MicrosoftGame.Config real: SplashScreenImage, Square480x480Logo, Square150x150Logo, StoreLogo...
  const attr = (pattern: string) => [...text.matchAll(new RegExp(`\\b(${pattern})="([^"]+)"`, 'g'))].map(m => m[2]);
  const wide = attr('SplashScreenImage').map(n => load(dir, n)).find(Boolean) ?? null;
  const squares = [...new Set(attr('\\w*Logo'))].map(n => load(dir, n)).filter((x): x is NonNullable<typeof x> => !!x);
  const square = squares.sort((a, b) => b.area - a.area)[0] ?? null;
  const art: GameArt = { wide: wide?.url ?? null, square: square?.url ?? null };
  cache = { key, art };
  return art;
}
