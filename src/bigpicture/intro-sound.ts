import { soundFactor } from '../gamepad/sounds';

/**
 * O som da entrada do Big Picture: tiros de escopeta, a telha sendo puxada e um acorde grave no fim.
 * Tudo gerado na hora pela Web Audio API, como os outros sons do app: nenhum arquivo, nenhum som de jogo.
 */
export function playShot(shots: { at: number; pan: number; big: boolean }[], pumps: number[]): () => void {
  const volume = soundFactor();
  if (volume <= 0 || typeof AudioContext === 'undefined') return () => undefined;
  const c = new AudioContext();
  const out = c.createGain();
  out.gain.value = Math.min(1, 0.36 * volume);
  const limit = c.createDynamicsCompressor();
  limit.threshold.value = -14;
  limit.ratio.value = 8;
  limit.attack.value = 0.002;
  out.connect(limit).connect(c.destination);

  const noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  /** Ruído filtrado com queda: corpo do tiro, estalo, eco e as peças da arma. */
  const burst = (at: number, dur: number, vol: number, type: BiquadFilterType, from: number, to: number, dest: AudioNode, q = 0.7) => {
    const src = c.createBufferSource();
    src.buffer = noise;
    const f = c.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(from, at);
    f.frequency.exponentialRampToValueAtTime(to, at + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(f).connect(g).connect(dest);
    src.start(at, Math.random() * 0.5, dur + 0.05);
  };
  const tone = (at: number, dur: number, vol: number, type: OscillatorType, from: number, to: number, attack = 0.004) => {
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, at);
    o.frequency.exponentialRampToValueAtTime(to, at + dur * 0.6);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 900;
    o.connect(f).connect(g).connect(out);
    o.start(at);
    o.stop(at + dur + 0.05);
  };

  const t0 = c.currentTime + 0.02;
  for (const s of shots) {
    const at = t0 + s.at / 1000;
    const pan = c.createStereoPanner();
    pan.pan.value = Math.max(-1, Math.min(1, s.pan));
    pan.connect(out);
    burst(at, 0.05, 1.1, 'highpass', 2500, 1200, pan);
    burst(at, s.big ? 0.75 : 0.5, 1.6, 'lowpass', 7000, 220, pan);
    burst(at + 0.13, 0.55, 0.28, 'lowpass', 2200, 260, pan);
    burst(at + 0.29, s.big ? 1.2 : 0.7, 0.13, 'lowpass', 1300, 180, pan);
    tone(at, s.big ? 0.6 : 0.38, 1.5, 'sine', 150, 34);
  }
  for (const p of pumps) {
    const at = t0 + p / 1000;
    burst(at, 0.07, 1.3, 'bandpass', 1500, 900, out, 2.5);
    burst(at + 0.015, 0.03, 0.9, 'bandpass', 3800, 3000, out, 5);
    burst(at + 0.15, 0.06, 1.5, 'bandpass', 2300, 1300, out, 2.5);
    burst(at + 0.165, 0.04, 1, 'bandpass', 5000, 3600, out, 6);
  }
  const end = t0 + shots[shots.length - 1].at / 1000;
  for (const f of [55, 82.4, 110, 164.8]) tone(end, 1.9, 0.16, 'sawtooth', f, f * 1.0001, 0.05);

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    void c.close();
  };
  const timer = setTimeout(close, shots[shots.length - 1].at + 2200);
  return () => {
    // Pulou, ou terminou: some aos poucos, sem corte seco.
    if (closed || c.currentTime >= end) return;
    out.gain.setTargetAtTime(0, c.currentTime, 0.05);
    clearTimeout(timer);
    setTimeout(close, 300);
  };
}
