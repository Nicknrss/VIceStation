/**
 * Pacote do mapa e progresso do tracker, no processo principal.
 *
 *   <userData>\map\pack\map.json + imagem   pacote importado pelo usuário (tem prioridade)
 *   <app>\assets\map\map.json + imagem       pacote que vem com o VIceStation, se houver
 *   <userData>\map-progress.json             { packs: { <id do pacote>: { done, notes, custom } } }
 *
 * Toda mudança de progresso avisa os ouvintes (janelas do app e segunda tela), para tudo ficar igual na hora.
 * Não depende de 'electron': as pastas vêm de fora, e assim o módulo roda nos testes com node --test.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { applyAction, cleanProgress, emptyProgress, IMAGE_FILE_RE, validatePack, type MapAction, type MapPack, type MapProgress, type MapState } from '../shared/map';

const execFileAsync = promisify(execFile);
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
  private readonly userPackDir: string;
  private readonly progressFile: string;
  private cache: { pack: MapPack; dir: string; source: 'user' | 'bundled'; imageVersion: string } | null | undefined;
  private listeners = new Set<Listener>();

  constructor(private readonly opts: MapStoreOptions) {
    this.userPackDir = path.join(opts.userData, 'map', 'pack');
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

  /**
   * O pacote ativo: o do usuário; se não houver (ou estiver quebrado), o que vem com o app.
   * Exceção: se o do usuário for o mesmo mapa que vem com o app (mesmo id), vale o do app, que é o atualizado.
   * Ex.: quem importou o Mapa-Leonida.zip antes da 2.5 ficava com a cópia velha, sem ícones nem regiões.
   * O progresso é guardado pelo id, então continua o mesmo.
   */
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
    const user = load(this.userPackDir, 'user');
    const bundled = load(this.opts.bundledDir, 'bundled');
    this.cache = user && !(bundled && bundled.pack.id === user.pack.id) ? user : (bundled ?? user);
    return this.cache;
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

  /**
   * Importa um pacote de uma pasta ou de um .zip (map.json na raiz ou numa pasta logo abaixo). Copia só o
   * map.json e a imagem que ele cita; o pacote anterior do usuário é trocado só depois que o novo foi conferido.
   */
  async importPack(source: string): Promise<MapState> {
    const work = path.join(this.opts.userData, 'map', `import-${Date.now()}`);
    fs.mkdirSync(work, { recursive: true });
    try {
      let dir = source;
      if (fs.statSync(source).isFile()) {
        if (!/\.zip$/i.test(source)) throw this.invalid('choose a folder or a .zip file.');
        const unzip = path.join(work, 'zip');
        fs.mkdirSync(unzip);
        const tar = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe');
        await execFileAsync(tar, ['-xf', source, '-C', unzip], { windowsHide: true, timeout: 5 * 60000 });
        dir = unzip;
      }
      const found = findPackDir(dir);
      if (!found) throw this.invalid('map.json not found in the folder or in a folder right below it.');
      const pack = this.readPackDir(found);
      if (!IMAGE_FILE_RE.test(pack.image.file)) throw this.invalid('invalid image file name.');
      const staged = path.join(work, 'pack');
      fs.mkdirSync(staged);
      fs.copyFileSync(path.join(found, 'map.json'), path.join(staged, 'map.json'));
      fs.copyFileSync(path.join(found, pack.image.file), path.join(staged, pack.image.file));
      this.readPackDir(staged);
      fs.rmSync(this.userPackDir, { recursive: true, force: true });
      fs.mkdirSync(path.dirname(this.userPackDir), { recursive: true });
      fs.renameSync(staged, this.userPackDir);
    } finally {
      fs.rmSync(work, { recursive: true, force: true });
    }
    this.cache = undefined;
    this.emit();
    return this.state();
  }

  /** Remove o pacote importado (volta ao que vem com o app, se houver). O progresso fica guardado. */
  removeUserPack(): MapState {
    fs.rmSync(this.userPackDir, { recursive: true, force: true });
    this.cache = undefined;
    this.emit();
    return this.state();
  }
}

function findPackDir(dir: string): string | null {
  if (fs.existsSync(path.join(dir, 'map.json'))) return dir;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) if (e.isDirectory() && fs.existsSync(path.join(dir, e.name, 'map.json'))) return path.join(dir, e.name);
  return null;
}
