import { useLayoutEffect, useRef } from 'react';

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}
const css = (b: Box) => ({ left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` });

/** O fundo da aba aberta: ao trocar, estica da aba antiga até a nova e se recolhe nela. Fora da troca, só acompanha a aba. */
export function NavPill({ current, side }: { current: string; side: boolean }) {
  const pill = useRef<HTMLSpanElement>(null);
  const last = useRef<{ id: string; side: boolean; box: Box } | null>(null);
  useLayoutEffect(() => {
    const el = pill.current;
    // O pai, e não uma ref dele: na primeira montagem, a ref do pai ainda está vazia aqui.
    const nav = el?.parentElement;
    const active = nav?.querySelector<HTMLElement>('.nav-item.active');
    if (!el || !nav || !active) return;
    const read = (): Box => {
      const bar = nav;
      const b = bar.getBoundingClientRect();
      const r = active.getBoundingClientRect();
      return { left: r.left - b.left - bar.clientLeft + bar.scrollLeft, top: r.top - b.top - bar.clientTop + bar.scrollTop, width: r.width, height: r.height };
    };
    const place = () => {
      const box = read();
      Object.assign(el.style, css(box));
      last.current = { id: current, side, box };
    };
    const from = last.current;
    place();
    if (from && from.id !== current && from.side === side && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const to = read();
      const left = Math.min(from.box.left, to.left);
      const top = Math.min(from.box.top, to.top);
      const both = { left, top, width: Math.max(from.box.left + from.box.width, to.left + to.width) - left, height: Math.max(from.box.top + from.box.height, to.top + to.height) - top };
      for (const a of el.getAnimations()) a.cancel();
      el.animate([css(from.box), { ...css(both), offset: 0.42 }, css(to)], { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    }
    // A largura das abas muda com a janela, o idioma e o recolher da ilha.
    const ro = new ResizeObserver(place);
    ro.observe(nav);
    for (const x of nav.querySelectorAll('.nav-item')) ro.observe(x);
    return () => ro.disconnect();
  }, [current, side]);
  return <span ref={pill} className="nav-pill" aria-hidden="true" />;
}
