/**
 * Pacote do mapa e progresso do tracker, no processo principal.
 *
 *   <app>\assets\map\map.json + imagem       o mapa do VIceStation (o único usado; desde a 2.6 não há importação)
 *   <userData>\map-progress.json             { packs: { <id do pacote>: { done, notes, custom } } }
 *
 * Toda mudança de progresso avisa os ouvintes (janelas do app e segunda tela), para tudo ficar igual na hora.
 * Não depende de 'electron': as pastas vêm de fora, e assim o módulo roda nos testes com node --test.
 */
import fs from 'node:fs';
import path from 'node:path';
import { applyAction, cleanProgress, emptyProgress, validatePack, type MapTexts, type MapAction, type MapPack, type MapProgress, type MapState } from '../shared/map';

const MAX_IMAGE_BYTES = 200 * 1024 * 1024;

export interface MapStoreOptions {
  userData: string;
  /** Pasta do pacote que vem com o app (pode não existir). */
  bundledDir: string;
  /** Mensagem de erro traduzida para um pacote inválido: recebe o detalhe técnico. */
  invalidMessage?: (detail: string) => string;
}

type Listener = (state: MapState) => void;

export class MapStore {
  private readonly progressFile: string;
  private cache: { pack: MapPack; dir: string; source: 'user' | 'bundled'; imageVersion: string } | null | undefined;
  private listeners = new Set<Listener>();

  constructor(private readonly opts: MapStoreOptions) {
    this.progressFile = path.join(opts.userData, 'map-progress.json');
  }

  onChange(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    const s = this.state();
    for (const fn of this.listeners) fn(s);
  }

  private invalid(detail: string): Error {
    return new Error(this.opts.invalidMessage ? this.opts.invalidMessage(detail) : detail);
  }

  /** Lê e confere o pacote de uma pasta (map.json + imagem). */
  readPackDir(dir: string): MapPack {
    let raw: unknown;
    try {
      raw = JSON.parse(fs.readFileSync(path.join(dir, 'map.json'), 'utf8').replace(/^\uFEFF/, ''));
    } catch (error) {
      throw this.invalid(error instanceof SyntaxError ? `map.json: ${error.message}` : 'map.json not found.');
    }
    const pack = validatePack(raw, m => this.invalid(m));
    const image = path.join(dir, pack.image.file);
    let size = 0;
    try {
      size = fs.statSync(image).size;
    } catch {
      throw this.invalid(`image "${pack.image.file}" not found next to map.json.`);
    }
    if (size === 0 || size > MAX_IMAGE_BYTES) throw this.invalid(`image "${pack.image.file}" is empty or larger than 200 MB.`);
    return pack;
  }

  /** O pacote ativo: o que vem com o VIceStation. Um pacote importado numa versão antiga é ignorado. */
  private active(): { pack: MapPack; dir: string; source: 'user' | 'bundled'; imageVersion: string } | null {
    if (this.cache !== undefined) return this.cache;
    const load = (dir: string, source: 'user' | 'bundled') => {
      if (!fs.existsSync(path.join(dir, 'map.json'))) return null;
      try {
        const pack = this.readPackDir(dir);
        const st = fs.statSync(path.join(dir, pack.image.file));
        return { pack, dir, source, imageVersion: `${pack.id}-${st.size}-${Math.round(st.mtimeMs)}` };
      } catch {
        return null; // pacote quebrado: fica o outro
      }
    };
    this.cache = load(this.opts.bundledDir, 'bundled');
    return this.cache;
  }

  private textsCache = new Map<string, MapTexts | null>();

  /** Descrições dos marcadores num idioma (i18n/<idioma>.json ao lado do map.json), ou null se não houver. */
  texts(locale: string): MapTexts | null {
    if (!/^[A-Za-z]{2,3}(-[A-Za-z]{2,4})?$/.test(locale)) return null;
    if (this.textsCache.has(locale)) return this.textsCache.get(locale) ?? null;
    let texts: MapTexts | null = null;
    try {
      const raw = JSON.parse(fs.readFileSync(path.join(this.opts.bundledDir, 'i18n', `${locale}.json`), 'utf8')) as unknown;
      if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
        texts = {};
        for (const [k, v] of Object.entries(raw as Record<string, unknown>)) if (/^[0-9a-f]{8}$/.test(k) && typeof v === 'string' && v.length <= 4000) texts[k] = v;
      }
    } catch {
      texts = null;
    }
    this.textsCache.set(locale, texts);
    return texts;
  }

  /** Caminho da imagem do pacote ativo (para o protocolo do app e a segunda tela). */
  imagePath(): string | null {
    const a = this.active();
    return a ? path.join(a.dir, a.pack.image.file) : null;
  }

  private readAllProgress(): Record<string, unknown> {
    try {
      const raw = JSON.parse(fs.readFileSync(this.progressFile, 'utf8')) as { packs?: Record<string, unknown> };
      return raw && raw.packs && typeof raw.packs === 'object' ? raw.packs : {};
    } catch {
      return {};
    }
  }

  progress(): MapProgress {
    const a = this.active();
    return a ? cleanProgress(this.readAllProgress()[a.pack.id]) : emptyProgress();
  }

  state(): MapState {
    const a = this.active();
    return { pack: a?.pack ?? null, source: a?.source ?? null, imageVersion: a?.imageVersion ?? null, progress: this.progress() };
  }

  /** Aplica uma ação (feito, nota, marcador próprio) e grava. Avisa todos os ouvintes. */
  apply(action: MapAction): MapState {
    const a = this.active();
    if (!a) throw new Error('No map pack loaded.');
    const next = applyAction(a.pack, this.progress(), action);
    const all = this.readAllProgress();
    all[a.pack.id] = next;
    fs.mkdirSync(path.dirname(this.progressFile), { recursive: true });
    const tmp = `${this.progressFile}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ format: 1, packs: all }), 'utf8');
    fs.renameSync(tmp, this.progressFile);
    this.emit();
    return this.state();
  }
}
