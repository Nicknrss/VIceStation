/**
 * Controlar o VIceStation só com o controle (Xbox, PlayStation ou qualquer controle que o Windows
 * reconheça, pela Gamepad API do Chromium).
 *
 *   direcional / analógico esquerdo  move o foco para o item mais próximo naquela direção
 *   A / ✕                             aciona o item em foco; numa lista ou num controle deslizante, entra nele:
 *                                     o direcional muda o valor, e A ou B termina
 *   B / ○                             volta: fecha o diálogo ou volta para a Visão geral
 *   LB / RB  (L1 / R1)                página anterior / próxima
 *   LT / RT  (L2 / R2)                aba anterior / próxima dentro da página
 *   Y / △                             Jogar
 *   Start / Options                   liga e desliga o modo Big Picture
 *   analógico direito                 rola a página
 *
 * No Big Picture, com o menu lateral à vista, a tela tem três áreas: a barra do topo, o menu e a página. Para cima
 * e para baixo ficam na área em que se está (subir na página nunca cai no menu); a esquerda só sai da página para o
 * menu quando não há mais nada à esquerda, e cai na página aberta; a direita volta para onde se estava na página.
 * Com "Sons de navegação" ligado, cada movimento faz um som curto (src/gamepad/sounds.ts).
 *
 * Controle ou mouse: <body data-input="pad|mouse">. Usar o controle esconde o cursor e, no Big Picture, o mouse deixa
 * de agir sobre a tela (nada fica destacado ou é clicado por estar sob o cursor parado); um movimento de verdade
 * do mouse, um clique ou a rodinha devolvem o mouse. Movimentos "fantasmas" (a tela rolando sob o cursor parado)
 * não contam.
 *
 * Com o foco no quadro do VIce Codex, o controle inteiro vai para ele, menos o Start (assets/codex/pad.js); na borda do
 * Codex, o foco volta para cá (src/codex/CodexFrame.tsx).
 *
 * Fica parado quando a janela não está em foco (o jogo aberto na frente, por exemplo) e enquanto o
 * teste de controle da página Controles está gravando os botões ([data-gamepad-capture]).
 */
import { useEffect, useRef, useState } from 'react';
import { CODEX_ORIGIN } from '../../shared/codex';
import { useApp } from '../state/AppContext';
import { padKind, type PadKind } from './pads';
import { playNavSound, type NavSound } from './sounds';

const FOCUSABLE = 'button:not([disabled]), a[href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
const FIRST_DELAY = 380;
const REPEAT = 120;
const DEAD = 0.5;

type Dir = 'up' | 'down' | 'left' | 'right';

function visible(el: Element): boolean {
  const r = el.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return false;
  const style = getComputedStyle(el);
  return style.visibility !== 'hidden' && style.display !== 'none' && !el.closest('[inert], details:not([open]) > :not(summary)');
}

/** Onde procurar: dentro do diálogo aberto, se houver; senão a página toda. */
function scope(): ParentNode {
  const dialogs = [...document.querySelectorAll('[role="dialog"], [role="alertdialog"]')].filter(visible);
  return dialogs[dialogs.length - 1] ?? document;
}

function candidates(): HTMLElement[] {
  // A barra de dicas dos botões fica fora do caminho do direcional (continua clicável com o mouse).
  return [...scope().querySelectorAll<HTMLElement>(FOCUSABLE)].filter(el => visible(el) && !el.closest('.pad-hints'));
}

const center = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, r };
};

/** O item mais próximo na direção: distância na direção + o dobro do desvio para o lado. */
export function nextInDirection(from: HTMLElement | null, dir: Dir, list: HTMLElement[]): HTMLElement | null {
  if (!from || !list.includes(from)) return list.find(el => el.closest('main, .content, .wizard-page')) ?? list[0] ?? null;
  const a = center(from);
  let best: HTMLElement | null = null;
  let score = Infinity;
  for (const el of list) {
    if (el === from || el.contains(from) || from.contains(el)) continue;
    const b = center(el);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    // Desvio: o vão entre os dois (zero se um está na frente do outro) e, para desempatar, a distância dos centros.
    const offX = Math.max(0, a.r.left - b.r.right, b.r.left - a.r.right) + Math.abs(dx) * 0.1;
    const offY = Math.max(0, a.r.top - b.r.bottom, b.r.top - a.r.bottom) + Math.abs(dy) * 0.1;
    let main: number;
    let side: number;
    if (dir === 'up') [main, side] = [a.r.top - b.r.bottom, offX];
    else if (dir === 'down') [main, side] = [b.r.top - a.r.bottom, offX];
    else if (dir === 'left') [main, side] = [a.r.left - b.r.right, offY];
    else [main, side] = [b.r.left - a.r.right, offY];
    // Tolerância: itens que se sobrepõem um pouco ainda contam.
    const along = dir === 'up' ? -dy : dir === 'down' ? dy : dir === 'left' ? -dx : dx;
    if (along <= 4 || main < -8) continue;
    const s = Math.max(main, 0) + side * 2;
    if (s < score) {
      score = s;
      best = el;
    }
  }
  return best;
}

type Zone = 'top' | 'rail' | 'page';
const zoneOf = (el: Element): Zone => (el.closest('.bp-rail') ? 'rail' : el.closest('.bp-top') ? 'top' : 'page');

/** O primeiro item da página que está à vista (o mais acima, depois o mais à esquerda). */
function firstInView(list: HTMLElement[]): HTMLElement | null {
  const page = document.querySelector('.bp-page');
  const top = page ? page.getBoundingClientRect().top : 0;
  const bottom = page ? page.getBoundingClientRect().bottom : window.innerHeight;
  const shown = list.filter(el => {
    const r = el.getBoundingClientRect();
    return r.bottom > top && r.top < bottom;
  });
  const pool = shown.length ? shown : list;
  return [...pool].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top || a.getBoundingClientRect().left - b.getBoundingClientRect().left)[0] ?? null;
}

/**
 * Big Picture com o menu lateral: navegação por áreas (topo, menu, página). `lastPage` é o último item da página
 * em foco, para a direita voltar a ele.
 */
export function nextInZones(from: HTMLElement | null, dir: Dir, list: HTMLElement[], lastPage: HTMLElement | null): HTMLElement | null {
  const zones: Record<Zone, HTMLElement[]> = { top: [], rail: [], page: [] };
  for (const el of list) zones[zoneOf(el)].push(el);
  if (!from || !list.includes(from)) return firstInView(zones.page) ?? zones.rail[0] ?? null;
  const zone = zoneOf(from);
  const railActive = () => zones.rail.find(el => el.getAttribute('aria-current') === 'page') ?? nextInDirection(from, 'left', zones.rail) ?? zones.rail[0] ?? null;
  const backToPage = () => (lastPage && lastPage.isConnected && zones.page.includes(lastPage) ? lastPage : firstInView(zones.page));
  if (zone === 'rail') {
    if (dir === 'up') return nextInDirection(from, 'up', zones.rail) ?? nextInDirection(from, 'up', zones.top);
    if (dir === 'down') return nextInDirection(from, 'down', zones.rail);
    if (dir === 'right') return backToPage();
    return null;
  }
  if (zone === 'top') {
    if (dir === 'down') return backToPage() ?? zones.rail[0] ?? null;
    if (dir === 'up') return null;
    return nextInDirection(from, dir, zones.top);
  }
  // Página
  const inPage = nextInDirection(from, dir, zones.page);
  if (inPage) return inPage;
  if (dir === 'left') return railActive();
  if (dir === 'up') return nextInDirection(from, 'up', zones.top) ?? zones.top[0] ?? null;
  return null;
}

/** Muda o valor de uma lista ou de um controle deslizante como se o usuário tivesse mexido. */
function nudge(el: HTMLElement, step: 1 | -1): boolean {
  if (el instanceof HTMLSelectElement) {
    const i = Math.min(el.options.length - 1, Math.max(0, el.selectedIndex + step));
    if (i === el.selectedIndex) return true;
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!;
    setter.call(el, el.options[i].value);
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }
  if (el instanceof HTMLInputElement && el.type === 'range') {
    if (step > 0) el.stepUp();
    else el.stepDown();
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    setter.call(el, el.value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }
  return false;
}

function focus(el: HTMLElement | null) {
  if (!el) return;
  el.focus({ preventScroll: true });
  // No Big Picture o item em foco fica no meio da tela, como nos consoles.
  const big = document.body.hasAttribute('data-big-picture');
  el.scrollIntoView({ block: big ? 'center' : 'nearest', inline: 'nearest', behavior: 'smooth' });
}

/** A área que rola em volta do elemento (a página do Big Picture, a janela...). */
export function scroller(from: Element | null): HTMLElement | null {
  for (let el = from?.parentElement ?? null; el; el = el.parentElement) {
    const s = getComputedStyle(el);
    if (/(auto|scroll)/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 1) return el;
  }
  // Foco fora da área que rola (barra do topo, menu): vale a área da página aberta.
  const body = document.querySelector('.bp-page-inner, .page-body');
  if (body && from !== body && !body.contains(from)) return scroller(body);
  return (document.scrollingElement as HTMLElement | null) ?? null;
}

function view(sc: HTMLElement): { top: number; bottom: number } {
  if (sc === document.scrollingElement) return { top: 0, bottom: window.innerHeight };
  const r = sc.getBoundingClientRect();
  return { top: r.top, bottom: r.bottom };
}

/**
 * Para cima/baixo: se o próximo item está longe (fora da área que rola, ou além de um quarto de tela) e ainda
 * há o que rolar, rola um pedaço em vez de pular. Assim dá para ler textos sem botões e voltar ao topo da página
 * antes de chegar ao "Voltar" ou às abas, que ficam fora da rolagem.
 */
export function scrollInstead(sc: HTMLElement | null, next: HTMLElement | null, dir: 'up' | 'down'): boolean {
  if (!sc) return false;
  const can = dir === 'up' ? sc.scrollTop > 1 : sc.scrollTop + sc.clientHeight < sc.scrollHeight - 1;
  if (!can) return false;
  if (!next || !sc.contains(next)) return true;
  const v = view(sc);
  const r = next.getBoundingClientRect();
  const margin = (v.bottom - v.top) * 0.25;
  return dir === 'down' ? r.top > v.bottom + margin : r.bottom < v.top - margin;
}

function step(sc: HTMLElement, dir: 'up' | 'down') {
  const h = sc === document.scrollingElement ? window.innerHeight : sc.clientHeight;
  sc.scrollBy({ top: (dir === 'up' ? -1 : 1) * Math.round(h * 0.45), behavior: 'smooth' });
}

/** O quadro do Codex, quando é ele que está em foco. */
const codexFocused = (): HTMLIFrameElement | null => (document.activeElement instanceof HTMLIFrameElement && document.activeElement.classList.contains('codex-frame') ? document.activeElement : null);

const adjustable = (el: Element | null): boolean => el instanceof HTMLSelectElement || (el instanceof HTMLInputElement && el.type === 'range');
/** A lista ou o controle deslizante que está sendo mudado com o direcional. */
const EDITING = 'data-pad-editing';
const editing = (): HTMLElement | null => {
  const el = document.querySelector<HTMLElement>(`[${EDITING}]`);
  if (el && el !== document.activeElement) {
    el.removeAttribute(EDITING);
    return null;
  }
  return el;
};

/** LT/RT: a aba anterior/próxima dentro da página; onde não há, as partes da aba do menu (Meu jogo, Ajustes, Atualizações). */
function switchTab(step: 1 | -1) {
  const parts = [...document.querySelectorAll<HTMLElement>('.page-tabs button')].filter(visible);
  if (scope() === document && parts.length && ![...document.querySelectorAll('[role="tablist"]')].some(visible)) {
    const i = parts.findIndex(p => p.classList.contains('active'));
    parts[(i + step + parts.length) % parts.length].click();
    return;
  }
  const list = [...document.querySelectorAll('[role="tablist"]')].find(visible);
  if (!list) return;
  const tabs = [...list.querySelectorAll<HTMLElement>('[role="tab"]')].filter(t => !t.hasAttribute('disabled'));
  const i = tabs.findIndex(t => t.getAttribute('aria-selected') === 'true');
  const next = tabs[(i + step + tabs.length) % tabs.length];
  next?.click();
  focus(next ?? null);
}

function back() {
  const dialogs = [...document.querySelectorAll('[role="dialog"], [role="alertdialog"]')].filter(visible);
  const dialog = dialogs[dialogs.length - 1];
  if (dialog) {
    dialog.querySelector<HTMLElement>('[data-gamepad-cancel]')?.click();
    return;
  }
  window.dispatchEvent(new CustomEvent('vice:gamepad-back'));
}

const BUTTON = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, back: 8, start: 9, up: 12, down: 13, left: 14, right: 15 } as const;

export function GamepadNav() {
  const { settings, update } = useApp();
  const [kind, setKind] = useState<PadKind | null>(null);
  const [active, setActive] = useState(false);
  const muted = useRef(false);
  const state = useRef({ prev: [] as boolean[], held: null as Dir | null, since: 0, last: 0, lastPage: null as HTMLElement | null });
  const big = settings.bigPicture;
  const soundsRef = useRef(settings.navSounds);
  soundsRef.current = settings.navSounds;
  const enabled = settings.gamepadNav;
  const bigRef = useRef(big);
  bigRef.current = big;

  // Mouse de volta (movimento de verdade, clique ou rodinha): esconde o destaque do controle e devolve o cursor.
  useEffect(() => {
    const toMouse = () => {
      setActive(false);
      document.body.dataset.input = 'mouse';
    };
    // Movimento de verdade = o cursor mudou de lugar na janela. Quando a página rola sob o cursor parado, o Chromium
    // manda mousemove na mesma posição: não conta. (movementX/Y e screenX/Y não servem: no CI vêm zerados.)
    let last: { x: number; y: number } | null = null;
    const move = (e: MouseEvent) => {
      if (last && Math.abs(e.clientX - last.x) + Math.abs(e.clientY - last.y) > 2) toMouse();
      last = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mousedown', toMouse);
    window.addEventListener('wheel', toMouse, { passive: true });
    return () => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mousedown', toMouse);
      window.removeEventListener('wheel', toMouse);
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle('pad-active', active || big);
  }, [active, big]);

  useEffect(() => {
    document.body.toggleAttribute('data-big-picture', big);
  }, [big]);

  useEffect(() => {
    if (!enabled) return;
    let raf = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const pads = (navigator.getGamepads ? [...navigator.getGamepads()] : []).filter((p): p is Gamepad => !!p && p.connected);
      const pad = pads[0];
      if (!pad) {
        if (kind) setKind(null);
        return;
      }
      const k = padKind(pad.id);
      if (k !== kind) setKind(k);
      const testing = !!document.querySelector('[data-gamepad-capture="on"]');
      if (document.hidden || !document.hasFocus() || testing) {
        state.current.prev = pad.buttons.map(b => b.pressed);
        // Ao sair do teste, nada vale até soltar tudo: senão o Start que encerrou o teste ligaria o Big Picture.
        if (testing) muted.current = true;
        return;
      }
      if (muted.current) {
        if (pad.buttons.some(b => b.pressed || b.value > 0.5) || pad.axes.slice(0, 4).some(a => Math.abs(a) > DEAD)) return;
        muted.current = false;
        state.current.prev = [];
      }
      const s = state.current;
      const pressed = pad.buttons.map(b => b.pressed || b.value > 0.5);
      const down = (i: number) => pressed[i] && !s.prev[i];
      const ax = pad.axes[0] ?? 0;
      const ay = pad.axes[1] ?? 0;
      const dir: Dir | null =
        pressed[BUTTON.up] || ay < -DEAD ? 'up' : pressed[BUTTON.down] || ay > DEAD ? 'down' : pressed[BUTTON.left] || ax < -DEAD ? 'left' : pressed[BUTTON.right] || ax > DEAD ? 'right' : null;
      const any = pressed.some(Boolean) || dir !== null || Math.abs(pad.axes[3] ?? 0) > DEAD;
      if (any && !active) setActive(true);
      if (any && document.body.dataset.input !== 'pad') document.body.dataset.input = 'pad';

      // Direção com repetição ao segurar.
      let fire = false;
      if (dir !== s.held) {
        s.held = dir;
        s.since = now;
        s.last = now;
        fire = dir !== null;
      } else if (dir && now - s.since > FIRST_DELAY && now - s.last > REPEAT) {
        s.last = now;
        fire = true;
      }
      const sound = (k: NavSound) => {
        if (bigRef.current && soundsRef.current) playNavSound(k);
      };
      const codex = codexFocused();
      document.body.toggleAttribute('data-pad-codex', !!codex);
      if (codex) {
        codex.contentWindow?.postMessage({ pad: { b: pressed, a: pad.axes.slice(0, 4), kind: k, on: document.body.dataset.input === 'pad' } }, CODEX_ORIGIN);
        if (down(BUTTON.start)) void update({ bigPicture: !bigRef.current });
        s.prev = pressed;
        return;
      }
      if (fire && dir) {
        const el = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
        if (el && editing() === el) {
          nudge(el, dir === 'right' || dir === (el instanceof HTMLSelectElement ? 'down' : 'up') ? 1 : -1);
          sound('move');
        }
        else {
          // Big Picture com o menu lateral (e sem diálogo aberto): navegação por áreas.
          const zoned = bigRef.current && scope() === document && !!document.querySelector('.bp-rail');
          const next = zoned ? nextInZones(el, dir, candidates(), s.lastPage) : nextInDirection(el, dir, candidates());
          if (zoned && el && zoneOf(el) === 'page') s.lastPage = el;
          if (dir === 'up' || dir === 'down') {
            const sc = scope() === document ? scroller(el ?? document.querySelector('.bp-page-inner, .page-body')) : null;
            // No menu lateral e no topo, para cima/baixo nunca rola a página.
            const inPage = !zoned || !el || zoneOf(el) === 'page';
            if (inPage && sc && scrollInstead(sc, next, dir)) {
              step(sc, dir);
              sound('move');
            } else if (next) {
              focus(next);
              sound('move');
            } else sound('edge');
          } else if (next) {
            focus(next);
            sound('move');
          } else sound('edge');
        }
      }

      if (down(BUTTON.a)) {
        const el = document.activeElement as HTMLElement | null;
        sound('select');
        if (el && adjustable(el)) el.toggleAttribute(EDITING);
        else if (el && el !== document.body) el.click();
        else focus(nextInDirection(null, 'down', candidates()));
      }
      if (down(BUTTON.b)) {
        sound('back');
        const el = editing();
        if (el) el.removeAttribute(EDITING);
        else back();
      }
      if (down(BUTTON.lb) || down(BUTTON.rb) || down(BUTTON.lt) || down(BUTTON.rt)) sound('page');
      if (down(BUTTON.lb)) window.dispatchEvent(new CustomEvent('vice:gamepad-page', { detail: -1 }));
      if (down(BUTTON.rb)) window.dispatchEvent(new CustomEvent('vice:gamepad-page', { detail: 1 }));
      if (down(BUTTON.lt)) switchTab(-1);
      if (down(BUTTON.rt)) switchTab(1);
      if (down(BUTTON.y)) document.querySelector<HTMLButtonElement>('[data-testid="play"]:not([disabled])')?.click();
      if (down(BUTTON.start)) void update({ bigPicture: !bigRef.current });

      // Analógico direito: rola a página.
      const ry = pad.axes[3] ?? 0;
      if (Math.abs(ry) > 0.2) {
        // Sempre o conteúdo: com o foco num diálogo, rola o diálogo; senão a página (nunca o menu lateral ou o do topo).
        const dialog = scope();
        const from = dialog !== document ? (dialog as Element).firstElementChild : document.querySelector('.bp-page-inner, .page-body');
        scroller(from)?.scrollBy({ top: ry * 22 });
      }

      s.prev = pressed;
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [enabled, kind, active, update]);

  if (!enabled || !kind || !(active || big)) return null;
  return <GamepadHints kind={kind} big={big} onExit={() => void update({ bigPicture: false })} />;
}

function GamepadHints({ kind, big, onExit }: { kind: PadKind; big: boolean; onExit(): void }) {
  const { t } = useApp();
  const g =
    kind === 'playstation'
      ? { a: '✕', b: '○', y: '△', lb: 'L1', rb: 'R1', lt: 'L2', rt: 'R2', start: 'OPTIONS' }
      : kind === 'nintendo'
      ? { a: 'B', b: 'A', y: 'X', lb: 'L', rb: 'R', lt: 'ZL', rt: 'ZR', start: '+' }
      : { a: 'A', b: 'B', y: 'Y', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', start: 'START' };
  const item = (key: string, label: string, cls = '') => (
    <span className="pad-hint">
      <b className={`pad-glyph ${cls}`}>{key}</b>
      {label}
    </span>
  );
  return (
    <div className="pad-hints" role="note" data-testid="pad-hints" data-kind={kind}>
      {item(g.a, t('padHintSelect'), `g-a ${kind}`)}
      {item(g.b, t('padHintBack'), `g-b ${kind}`)}
      {item(`${g.lb} ${g.rb}`, t('padHintPages'), 'g-shoulder')}
      {item(`${g.lt} ${g.rt}`, t('padHintTabs'), 'g-shoulder')}
      {item(g.y, t('padHintPlay'), `g-y ${kind}`)}
      {big ? (
        <button type="button" className="pad-hint pad-hint-button" onClick={onExit} data-testid="big-exit">
          <b className="pad-glyph g-shoulder">{g.start}</b>
          {t('padHintExitBig')}
        </button>
      ) : (
        item(g.start, t('padHintBig'), 'g-shoulder')
      )}
    </div>
  );
}
