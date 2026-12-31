/**
 * A imagem de cada conquista, a mesma do Xbox e do PlayStation, como a gta.wiki a publica. É arte da Rockstar: não vai no
 * pacote do VIceStation; é baixada uma vez e fica nos dados do app. Sem ela, vale o desenho próprio (achievement-glyphs.ts).
 */
import fsp from 'node:fs/promises';
import path from 'node:path';
import { app } from 'electron';
import { ACHIEVEMENT_IMAGES } from '../shared/achievement-images';
import { USER_AGENT } from './larp-releases';
import { log } from './logger';

const base = () => process.env.VICE_STATION_ACH_IMAGES || 'https://gta.wiki/images';
const isPng = (b: Buffer) => b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
const going = new Map<string, Promise<Buffer | null>>();

async function load(id: string, timeout: number): Promise<Buffer | null> {
  const dir = path.join(app.getPath('userData'), 'achievement-images');
  const file = path.join(dir, `${id}.png`);
  const had = await fsp.readFile(file).catch(() => null);
  if (had && isPng(had)) return had;
  try {
    const res = await fetch(`${base()}/Trophies-GTAVI-${encodeURIComponent(ACHIEVEMENT_IMAGES[id])}.png`, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(timeout) });
    const body = res.ok ? Buffer.from(await res.arrayBuffer()) : null;
    if (!body || body.length > 4e6 || !isPng(body)) return null;
    await fsp.mkdir(dir, { recursive: true });
    await fsp.writeFile(`${file}.new`, body);
    await fsp.rename(`${file}.new`, file);
    return body;
  } catch {
    return null;
  }
}

export function achievementImage(id: string, timeout = 20000): Promise<Buffer | null> {
  if (!Object.hasOwn(ACHIEVEMENT_IMAGES, id)) return Promise.resolve(null);
  let p = going.get(id);
  if (!p) {
    p = load(id, timeout).finally(() => going.delete(id));
    going.set(id, p);
  }
  return p;
}

/** Todas de uma vez, uma por uma, para o aviso sobre o jogo já ter a imagem. Sem internet, tenta na próxima abertura. */
export async function fetchAchievementImages(): Promise<void> {
  for (const id of Object.keys(ACHIEVEMENT_IMAGES))
    if (!(await achievementImage(id))) return log('info', 'Imagens das conquistas incompletas; nova tentativa na próxima abertura.');
}
