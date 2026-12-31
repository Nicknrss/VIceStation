import { useEffect, useRef } from 'react';
import { VS_PATHS } from '../components/Logo';
import { playShot } from './intro-sound';

/** Quando cada tiro acerta (ms) e onde (fração da tela). O terceiro abre o cartaz inteiro; o último, o Big Picture. */
const SHOTS = [
  { at: 550, x: 0.24, y: 0.42, r: 0.17 },
  { at: 1120, x: 0.77, y: 0.6, r: 0.2 },
  { at: 1690, x: 0.5, y: 0.46, r: 0.3, clears: true },
  { at: 2720, x: 0.5, y: 0.5, r: 0.3, clears: true },
];
const PUMPS = [130, 2250];
const END = 3250;
const OPEN_MS = 420;

interface Blast {
  core: Path2D;
  pellets: { x: number; y: number; r: number }[];
}
const easeOut = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 4;

/** Um tiro de escopeta: o rombo de borda rasgada no meio e os chumbos em volta. Raio 1, para escalar depois. */
function blast(): Blast {
  const core = new Path2D();
  const n = 46;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = (i % 2 ? 0.62 : 0.94) + (Math.random() - 0.5) * 0.36 + (Math.random() < 0.12 ? 0.42 : 0);
    core.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  core.closePath();
  const pellets = Array.from({ length: 70 }, () => {
    const a = Math.random() * Math.PI * 2;
    const d = 0.95 + Math.random() ** 1.7 * 2.1;
    return { x: Math.cos(a) * d, y: Math.sin(a) * d, r: 0.02 + Math.random() * 0.055 };
  });
  return { core, pellets };
}

function palm(g: CanvasRenderingContext2D, x: number, base: number, h: number, lean: number) {
  const top = { x: x + lean * h, y: base - h };
  g.lineCap = 'round';
  g.lineWidth = h * 0.035;
  g.beginPath();
  g.moveTo(x, base);
  g.quadraticCurveTo(x + lean * h * 0.15, base - h * 0.6, top.x, top.y);
  g.stroke();
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * 1.12 + (i / 8) * Math.PI * 1.24;
    const len = h * (0.38 + (i % 3) * 0.05);
    const end = { x: top.x + Math.cos(a) * len, y: top.y + Math.sin(a) * len * 0.55 + len * 0.42 };
    const mid = { x: top.x + Math.cos(a) * len * 0.6, y: top.y + Math.sin(a) * len * 0.75 };
    g.beginPath();
    g.moveTo(top.x, top.y);
    g.quadraticCurveTo(mid.x, mid.y - h * 0.05, end.x, end.y);
    g.quadraticCurveTo(mid.x, mid.y + h * 0.05, top.x, top.y);
    g.fill();
  }
}

/** O cartaz atrás do preto: pôr do sol nas cores do tema, com a cidade, as palmeiras e o VC em silhueta. */
function poster(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  const css = getComputedStyle(document.body);
  const color = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  const sky = g.createLinearGradient(0, 0, 0, h);
  try {
    sky.addColorStop(0, color('--accent', '#ff4fa3'));
    sky.addColorStop(0.9, color('--glow', '#ff9a5c'));
  } catch {
    sky.addColorStop(0, '#ff4fa3');
    sky.addColorStop(0.9, '#ff9a5c');
  }
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255, 244, 214, 0.9)';
  g.beginPath();
  g.arc(w / 2, h * 0.5, h * 0.33, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = g.strokeStyle = '#0b0710';
  let x = 0;
  for (let i = 0; x < w; i++) {
    const bw = w * (0.022 + ((i * 7) % 5) * 0.007);
    const mid = Math.abs(x / w - 0.5);
    const bh = h * (0.05 + ((i * 13) % 7) * 0.018 + mid * 0.16);
    g.fillRect(x, h * 0.86 - bh, bw + 1, bh);
    x += bw + (i % 4 ? 0 : w * 0.008);
  }
  g.fillRect(0, h * 0.855, w, h);
  palm(g, w * 0.1, h * 0.9, h * 0.62, 0.12);
  palm(g, w * 0.2, h * 0.92, h * 0.44, -0.1);
  palm(g, w * 0.9, h * 0.9, h * 0.66, -0.13);
  palm(g, w * 0.81, h * 0.92, h * 0.4, 0.1);
  const s = (h * 0.56) / 640;
  g.save();
  g.translate(w / 2 - 320 * s, h * 0.5 - 120 * s);
  g.scale(s, s);
  g.fill(new Path2D(VS_PATHS.v));
  g.fill(new Path2D(VS_PATHS.s));
  g.restore();
  return c;
}

/**
 * Entrada do Big Picture: a tela começa preta e tiros de escopeta a abrem, primeiro para um cartaz ao pôr do sol e,
 * no último, para o próprio Big Picture, que já está pronto por baixo. Qualquer tecla, clique ou botão pula.
 */
export function BigIntro({ onDone }: { onDone: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const canvas = ref.current!;
    const g = canvas.getContext('2d')!;
    const black = document.createElement('canvas');
    const b = black.getContext('2d')!;
    let plate: HTMLCanvasElement | null = null;
    let w = 0;
    let h = 0;
    const size = () => {
      const k = Math.min(1, 1920 / window.innerWidth);
      w = canvas.width = black.width = Math.round(window.innerWidth * k);
      h = canvas.height = black.height = Math.round(window.innerHeight * k);
      plate = poster(w, h);
    };
    size();
    window.addEventListener('resize', size);
    const blasts = SHOTS.map(blast);
    const sparks = SHOTS.map(() => Array.from({ length: 26 }, () => ({ a: Math.random() * Math.PI * 2, v: 0.5 + Math.random() * 1.6, l: 0.02 + Math.random() * 0.05 })));
    const stopSound = playShot(
      SHOTS.map((s, i) => ({ at: s.at, pan: (s.x - 0.5) * 1.4, big: i >= 2 })),
      PUMPS,
    );
    const start = performance.now();
    let skipAt = 0;
    let raf = 0;
    let held: Set<number> | null = null;

    /** Abre o rombo de um tiro na camada `to`, com a borda em brasa enquanto ele se abre. */
    const cut = (to: CanvasRenderingContext2D, i: number, t: number, dx: number, dy: number) => {
      const s = SHOTS[i];
      const age = t - s.at;
      if (age < 0) return;
      const grow = 0.35 + 0.65 * easeOut(age / 110);
      const far = s.clears ? easeOut((age - 60) / OPEN_MS) * Math.hypot(w, h) * 1.1 : 0;
      const r = s.r * h * grow + far;
      const p = blasts[i];
      const draw = (scale: number) => {
        to.save();
        to.translate(s.x * w + dx, s.y * h + dy);
        to.scale(r * scale, r * scale);
        to.beginPath();
        for (const q of p.pellets) {
          const x = q.x / scale;
          const y = q.y / scale;
          const pr = q.r * (scale > 1 ? 1.4 : 1);
          to.moveTo(x + pr, y);
          to.arc(x, y, pr, 0, Math.PI * 2);
        }
        to.fill();
        to.fill(p.core);
        to.restore();
      };
      const ember = Math.max(0, 1 - age / 520);
      if (ember > 0) {
        to.globalCompositeOperation = 'source-atop';
        to.fillStyle = `rgba(255, 190, 110, ${0.9 * ember})`;
        draw(1.045);
      }
      to.globalCompositeOperation = 'destination-out';
      to.fillStyle = '#000';
      draw(1);
      to.globalCompositeOperation = 'source-over';
    };

    const frame = (now: number) => {
      const t = now - start;
      const last = [...SHOTS].reverse().find(s => t >= s.at);
      const age = last ? t - last.at : Infinity;
      const kick = Math.max(0, 1 - age / 260) ** 2 * h * 0.02;
      const dx = Math.sin(t * 0.11) * kick;
      const dy = Math.cos(t * 0.143) * kick;
      g.clearRect(0, 0, w, h);
      if (t < SHOTS[3].at + OPEN_MS + 60) {
        const zoom = 1.06 + t * 0.00002;
        g.drawImage(plate!, w / 2 - (w * zoom) / 2 + dx, h / 2 - (h * zoom) / 2 + dy, w * zoom, h * zoom);
        cut(g, 3, t, dx, dy);
      }
      if (t < SHOTS[2].at + OPEN_MS + 60) {
        b.globalCompositeOperation = 'source-over';
        b.fillStyle = '#050308';
        b.fillRect(0, 0, w, h);
        for (let i = 0; i < 3; i++) cut(b, i, t, dx, dy);
        g.drawImage(black, 0, 0);
      }
      SHOTS.forEach((s, i) => {
        const k = (t - s.at) / 420;
        if (k < 0 || k > 1) return;
        g.strokeStyle = `rgba(255, 214, 150, ${1 - k})`;
        g.lineWidth = h * 0.003;
        g.beginPath();
        for (const p of sparks[i]) {
          const d = s.r * h * (0.6 + p.v * easeOut(k) * 2.2);
          const x = s.x * w + Math.cos(p.a) * d;
          const y = s.y * h + Math.sin(p.a) * d + k * k * h * 0.12;
          g.moveTo(x, y);
          g.lineTo(x + Math.cos(p.a) * p.l * h, y + Math.sin(p.a) * p.l * h);
        }
        g.stroke();
      });
      // Um clarão por tiro, curto e abaixo de três por segundo.
      const flash = Math.max(0, 1 - age / 120) * 0.42;
      if (flash > 0) {
        g.fillStyle = `rgba(255, 240, 214, ${flash})`;
        g.fillRect(0, 0, w, h);
      }

      // O botão que abriu o Big Picture ainda pode estar apertado: só vale um aperto novo.
      const now2 = new Set((navigator.getGamepads?.() ?? []).flatMap(p => (p ? p.buttons.flatMap((x, i) => (x.pressed ? [p.index * 100 + i] : [])) : [])));
      if (held && [...now2].some(x => !held!.has(x))) skip();
      held = now2;
      if (skipAt) canvas.style.opacity = String(Math.max(0, 1 - (now - skipAt) / 160));
      if (t >= END || (skipAt && now - skipAt >= 160)) return done.current();
      raf = requestAnimationFrame(frame);
    };
    const skip = () => {
      if (skipAt) return;
      skipAt = performance.now();
      stopSound();
    };
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) skip();
    };
    window.addEventListener('keydown', onKey, true);
    canvas.addEventListener('pointerdown', skip);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      stopSound();
      window.removeEventListener('resize', size);
      window.removeEventListener('keydown', onKey, true);
    };
  }, []);
  return <canvas ref={ref} className="bp-intro" data-testid="bp-intro" data-gamepad-capture="on" aria-hidden="true" />;
}
