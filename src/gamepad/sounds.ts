/**
 * Sons curtos da navegação pelo controle no Big Picture (mover, escolher, voltar, trocar de página, fim da linha).
 * Gerados na hora pela Web Audio API: não há arquivo de som (nada a baixar nem licenciar), e o volume é baixo.
 */
export type NavSound = 'move' | 'select' | 'back' | 'page' | 'edge';

let ctx: AudioContext | null = null;
let last = 0;
/** Multiplica o volume de todos os sons do app: 50 (padrão) é 1×, 100 é 2×, 0 é mudo. */
let factor = 1;

export function setSoundVolume(volume: number): void {
  factor = Math.max(0, Math.min(100, volume)) / 50;
}

export function soundFactor(): number {
  return factor;
}

function audio(): AudioContext | null {
  if (typeof AudioContext === 'undefined') return null;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Um bipe: frequência inicial e final (Hz), duração (s), forma e volume. */
function blip(c: AudioContext, at: number, from: number, to: number, dur: number, type: OscillatorType, vol: number) {
  vol *= factor;
  if (vol <= 0) return;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + dur);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(vol, at + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}

export function playNavSound(kind: NavSound) {
  const c = audio();
  if (!c) return;
  const now = c.currentTime;
  // Segurando o direcional, os movimentos se repetem rápido: não empilha sons.
  if (kind === 'move' && now - last < 0.045) return;
  last = now;
  switch (kind) {
    case 'move':
      blip(c, now, 1250, 1050, 0.045, 'triangle', 0.05);
      break;
    case 'select':
      blip(c, now, 880, 880, 0.05, 'triangle', 0.06);
      blip(c, now + 0.05, 1320, 1320, 0.07, 'triangle', 0.06);
      break;
    case 'back':
      blip(c, now, 700, 440, 0.09, 'triangle', 0.06);
      break;
    case 'page':
      blip(c, now, 520, 1040, 0.08, 'sine', 0.05);
      break;
    case 'edge':
      blip(c, now, 180, 140, 0.07, 'sine', 0.07);
      break;
  }
}
