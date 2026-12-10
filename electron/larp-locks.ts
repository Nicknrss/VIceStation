/**
 * Renomear pastas do LARP no Windows. Uma pasta não pode ser renomeada enquanto algum programa tem uma
 * pasta de dentro aberta. O próprio VIceStation vigia data\7952987A (fs.watch, para acompanhar o F10), e
 * isso bastava para a atualização do LARP falhar com EPERM ao renomear "Larp AMD" para "(vX anterior)".
 *
 * Antes de renomear: quem vigia algo na pasta se registra aqui e solta a vigia (ela volta sozinha quando
 * a página pede os arquivos de novo). Bloqueios passageiros (antivírus, indexação, miniaturas do Explorer)
 * têm novas tentativas; se a pasta continuar presa, a mensagem diz o que fechar.
 */
import fsp from 'node:fs/promises';
import { log } from './logger';
import { T } from './i18n';

type Releaser = () => void | Promise<void>;
const releasers = new Set<Releaser>();

/** Registra quem precisa soltar as pastas do LARP antes de uma troca de pasta. */
export function onReleaseLarpDir(fn: Releaser): () => void {
  releasers.add(fn);
  return () => releasers.delete(fn);
}

export async function releaseLarpDir(): Promise<void> {
  for (const fn of releasers) {
    try {
      await fn();
    } catch (error) {
      log('warn', 'Falha ao soltar a pasta do LARP:', error);
    }
  }
}

const BUSY = new Set(['EPERM', 'EBUSY', 'EACCES']);
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

/** Erro de pasta em uso, com a mensagem para o usuário; `cause` guarda o erro original. */
export class FolderInUseError extends Error {
  constructor(dir: string, cause: unknown) {
    super(T('A pasta "{v0}" está em uso por outro programa e não pôde ser renomeada. Feche o jogo, janelas do Explorer e terminais abertos nela (ou dentro dela) e tente de novo. Nada foi alterado.', { v0: dir }));
    this.cause = cause;
  }
}

/**
 * fs.rename com as vigias do VIceStation soltas antes e novas tentativas em pasta ocupada
 * (cerca de 6 s no total). Outros erros saem na hora.
 */
export async function renameLarpDir(from: string, to: string, opts: { tries?: number; delayMs?: number } = {}): Promise<void> {
  const tries = opts.tries ?? 8;
  const delayMs = opts.delayMs ?? 200;
  for (let i = 1; ; i++) {
    // A cada tentativa: a interface pode ter religado a vigia enquanto esperávamos.
    await releaseLarpDir();
    try {
      await fsp.rename(from, to);
      if (i > 1) log('info', `Pasta renomeada na tentativa ${i}: ${from} → ${to}`);
      return;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code ?? '';
      if (!BUSY.has(code)) throw error;
      if (i >= tries) {
        log('warn', `Pasta ainda em uso depois de ${tries} tentativas (${code}): ${from}`);
        throw new FolderInUseError(from, error);
      }
      await wait(delayMs * i);
    }
  }
}
