/**
 * Download de arquivos que aguenta rede ruim. Uma falha de conexão não perde o que já foi baixado:
 *  - tenta de novo e continua de onde parou (Range; se o servidor não aceitar, recomeça só aquele arquivo);
 *  - alterna entre a rede do Node e a do Chromium (net.fetch), que usa o proxy e os certificados do Windows;
 *  - se não der, diz qual servidor não respondeu e o motivo, no lugar do "fetch failed" do Node.
 *
 * O servidor que falha pode não ser o do endereço: o git.gtahub.st (reserva do VIctory Bogdy) entrega os arquivos
 * pelo lucia.st, e quem tem
 * só esse segundo domínio bloqueado vê as versões normalmente, mas não baixa nenhuma.
 */
import { net } from 'electron';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream as WebReadableStream } from 'node:stream/web';
import { T } from './i18n';
import { log } from './logger';

const HEADERS = { 'User-Agent': 'VIceStation' };
/** Tentativas seguidas sem baixar nada de novo. */
const MAX_FAILURES = 6;

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

export interface FetchToFileOptions {
  signal: AbortSignal;
  /** Continua no fim do arquivo que já existe (pacote em partes); sem isto, o arquivo é recriado. */
  append?: boolean;
  /** Bytes deste endereço já gravados e o total dele, quando o servidor informa. */
  onProgress?(received: number, total: number | null): void;
  /** Espera antes da 1ª nova tentativa; dobra a cada falha seguida, até 10 s. */
  retryMs?: number;
  /** Redes usadas, em rodízio (trocadas só nos testes). */
  fetchers?: Fetch[];
}

/** O motivo de verdade: o Node esconde o ENOTFOUND, o certificado recusado etc. na causa do "fetch failed". */
export function networkReason(error: unknown): string {
  const e = error as { message?: string; cause?: { code?: string; message?: string } } | null;
  return e?.cause?.code || e?.cause?.message || e?.message || String(error);
}

/** Servidor que não respondeu: o do endereço ou aquele para onde ele redireciona. */
async function failingHost(url: string, signal: AbortSignal): Promise<string> {
  const first = new URL(url);
  try {
    const res = await fetch(url, { headers: HEADERS, redirect: 'manual', signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]) });
    await res.body?.cancel();
    const to = res.headers.get('location');
    return to ? new URL(to, url).host : first.host;
  } catch {
    return first.host;
  }
}

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', stop);
      resolve();
    }, ms);
    signal.addEventListener('abort', stop, { once: true });
  });

/** Baixa `url` para `file` e devolve quantos bytes vieram. Lança um erro com a mensagem pronta para a tela. */
export async function fetchToFile(url: string, file: string, { signal, append = false, onProgress, retryMs = 1000, fetchers }: FetchToFileOptions): Promise<number> {
  const networks: Fetch[] = fetchers ?? [(u, init) => fetch(u, init), ...(net?.fetch ? [((u, init) => net.fetch(u, init)) as Fetch] : [])];
  if (!append) await fsp.writeFile(file, '');
  const start = (await fsp.stat(file)).size;
  const reasons = new Set<string>();
  let best = 0;
  let failures = 0;
  for (let attempt = 0; ; attempt++) {
    signal.throwIfAborted();
    let have = (await fsp.stat(file)).size - start;
    let status = 0;
    try {
      const res = await networks[attempt % networks.length](url, { headers: have ? { ...HEADERS, Range: `bytes=${have}-` } : HEADERS, redirect: 'follow', signal });
      const resumed = res.status === 206 && new RegExp(`^bytes ${have}-`).test(res.headers.get('content-range') ?? '');
      if (!res.ok || !res.body || (res.status === 206 && !resumed)) {
        status = res.status;
        await res.body?.cancel();
        // 416/206 trocado: o pedaço guardado não serve; recomeça este arquivo.
        if (have && (status === 416 || status === 206)) await fsp.truncate(file, start);
        throw new Error(`HTTP ${status}`);
      }
      if (!resumed && have) {
        await fsp.truncate(file, start);
        have = 0;
      }
      const length = Number(res.headers.get('content-length'));
      const total = length ? have + length : null;
      let received = have;
      const meter = new Transform({
        transform(chunk: Buffer, _enc, cb) {
          received += chunk.length;
          onProgress?.(received, total);
          cb(null, chunk);
        },
      });
      await pipeline(Readable.fromWeb(res.body as unknown as WebReadableStream<Uint8Array>), meter, fs.createWriteStream(file, { flags: 'a' }), { signal });
      return received;
    } catch (error) {
      if (signal.aborted) throw error;
      // Erro do disco (cheio, sem permissão): tentar de novo não resolve.
      if (['open', 'write', 'ftruncate', 'stat'].includes((error as NodeJS.ErrnoException).syscall ?? '')) throw error;
      const now = (await fsp.stat(file)).size - start;
      failures = now > best ? 1 : failures + 1;
      best = Math.max(best, now);
      const reason = networkReason(error);
      if (!status) reasons.add(reason);
      log('warn', `Download de ${url}: tentativa ${attempt + 1} falhou com ${now} bytes gravados: ${reason}`);
      const temporary = !status || status === 206 || status === 408 || status === 416 || status === 429 || status >= 500;
      if (temporary && failures < MAX_FAILURES) {
        await sleep(Math.min(retryMs * 2 ** (failures - 1), 10000), signal);
        continue;
      }
      if (status) throw new Error(T('Falha no download: o servidor respondeu {v0}.', { v0: status }));
      const host = await failingHost(url, signal);
      throw new Error(
        T('Não foi possível baixar de {v0}, mesmo tentando várias vezes ({v1}). O seu provedor, o DNS, o antivírus ou uma VPN pode estar bloqueando esse endereço. Troque o DNS do Windows para 1.1.1.1 ou tente por outra rede e baixe de novo.', { v0: host, v1: [...reasons].slice(-3).join(', ') }),
      );
    }
  }
}
