import { useEffect, useRef, useState } from 'react';
import { PAD_BUTTONS, PAD_NAMES, padModel } from '../gamepad/pads';
import { useApp } from '../state/AppContext';
import { PadDrawing } from './PadDrawing';

/**
 * Teste de controle pela Gamepad API do Chromium (a mesma leitura de XInput, DualSense e genéricos que
 * o Windows oferece). Mostra botões, gatilhos e analógicos ao vivo, marca cada botão já pressionado
 * (para conferir se todos funcionam) e testa a vibração quando o controle suporta.
 */

interface PadState {
  index: number;
  id: string;
  standard: boolean;
  buttons: number[];
  axes: number[];
  canRumble: boolean;
}

function read(): PadState[] {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  return Array.from(pads)
    .filter((p): p is Gamepad => !!p && p.connected)
    .map(p => ({
      index: p.index,
      id: p.id,
      standard: p.mapping === 'standard',
      buttons: p.buttons.map(b => (b.pressed ? Math.max(b.value, 0.01) : b.value > 0.05 ? b.value : 0)),
      axes: [...p.axes],
      canRumble: !!(p as Gamepad & { vibrationActuator?: unknown }).vibrationActuator,
    }));
}

const HOLD_MS = 1000;

/**
 * autoCapture: abre já gravando (aba própria do teste). Onde o teste divide a página com outras coisas, começa desligado.
 * onExit: a pessoa saiu do teste com o controle.
 */
export function GamepadTester({ autoCapture = false, onExit }: { autoCapture?: boolean; onExit?(): void }) {
  const { t } = useApp();
  const [pads, setPads] = useState<PadState[]>([]);
  const [selected, setSelected] = useState(0);
  const [seen, setSeen] = useState<Record<string, Set<number>>>({});
  const [rumble, setRumble] = useState<string | null>(null);
  // Gravando os botões: a navegação pelo controle fica pausada. Segurar B (○, ou A na Nintendo) por um segundo sai. Começa ligado: sem isso,
  // quem testava pelo controle trocava de aba e de página a cada LB/RB, direcional ou B.
  const [capture, setCapture] = useState(autoCapture);
  const raf = useRef(0);
  const heldSince = useRef(0);
  const [held, setHeld] = useState(0);
  const capturing = useRef(capture);
  capturing.current = capture;
  const exit = useRef(onExit);
  exit.current = onExit;

  useEffect(() => {
    const loop = () => {
      const now = read();
      setPads(now);
      // Segurado por um segundo: um toque rápido ainda conta só como teste. Back + Start juntos também valem.
      const leaving = capturing.current && now.some(p => (p.buttons[1] ?? 0) > 0.5 || ((p.buttons[8] ?? 0) > 0.5 && (p.buttons[9] ?? 0) > 0.5));
      if (!leaving) heldSince.current = 0;
      else heldSince.current ||= performance.now();
      const done = leaving ? Math.min(1, (performance.now() - heldSince.current) / HOLD_MS) : 0;
      setHeld(done);
      if (done === 1) {
        heldSince.current = 0;
        capturing.current = false;
        setCapture(false);
        if (exit.current) exit.current();
        else document.querySelector<HTMLElement>('[data-testid="pad-capture"]')?.focus();
      }
      setSeen(prev => {
        let next = prev;
        for (const p of now) {
          const got = prev[p.id] ?? new Set<number>();
          const pressed = p.buttons.map((v, i) => (v > 0.5 ? i : -1)).filter(i => i >= 0 && !got.has(i));
          if (pressed.length) {
            if (next === prev) next = { ...prev };
            next[p.id] = new Set([...got, ...pressed]);
          }
        }
        return next;
      });
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf.current);
  }, []);

  const pad = pads.find(p => p.index === selected) ?? pads[0];

  async function testRumble() {
    const real = pad ? navigator.getGamepads()[pad.index] : null;
    const actuator = (real as (Gamepad & { vibrationActuator?: { playEffect?: (t: string, o: object) => Promise<string> } }) | null)?.vibrationActuator;
    if (!actuator?.playEffect) {
      setRumble(t('padNoRumble'));
      return;
    }
    try {
      const r = await actuator.playEffect('dual-rumble', { duration: 700, strongMagnitude: 1, weakMagnitude: 0.6 });
      setRumble(r === 'complete' ? t('padRumbleDone') : t('padNoRumble'));
    } catch {
      setRumble(t('padNoRumble'));
    }
  }

  // Também sem controle: o navegador só o mostra no primeiro botão apertado, e esse botão já não pode navegar.
  if (!pad) {
    return (
      <div className="pad-empty" data-testid="pad-empty" data-gamepad-capture={capture ? 'on' : 'off'}>
        <PadDrawing model="xbox" />
        <strong>{t('padNone')}</strong>
        <span>{t('padNoneHint')}</span>
      </div>
    );
  }

  const model = padModel(pad.id);
  const names = PAD_BUTTONS[model];
  const label = (i: number) => (pad.standard ? (names[i] ?? `B${i}`) : `B${i}`);
  const done = seen[pad.id] ?? new Set<number>();
  const total = pad.standard ? Math.min(pad.buttons.length, 17) : pad.buttons.length;
  const tested = [...done].filter(i => i < total).length;
  return (
    <div className="pad-tester" data-testid="pad-tester" data-gamepad-capture={capture ? 'on' : 'off'}>
      {pad.standard && <PadDrawing model={model} buttons={pad.buttons} axes={pad.axes} done={done} />}
      <div className="pad-side">
      {pads.length > 1 && (
        <select value={pad.index} onChange={e => setSelected(Number(e.target.value))}>
          {pads.map(p => (
            <option key={p.index} value={p.index}>
              {p.index + 1}. {p.id}
            </option>
          ))}
        </select>
      )}
      {capture && (
        <div className="pad-leave" data-testid="pad-leave">
          <i style={{ transform: `scaleX(${held})` }} aria-hidden="true" />
          <span>{t('padHoldExit', { button: label(1) })}</span>
        </div>
      )}
      <div className="pad-head">
        <strong>{pad.standard ? PAD_NAMES[model] : pad.id}</strong>
        <span className="muted-note">
          <span data-testid="pad-name">{pad.id}</span> · {pad.standard ? t('padStandard') : t('padNonStandard')} · {t('padTested', { n: tested, total })}
        </span>
      </div>
      <div className="pad-buttons">
        {pad.buttons.slice(0, total).map((v, i) => (
          <span key={i} className={`pad-btn${v > 0.5 ? ' on' : ''}${done.has(i) ? ' ok' : ''}`} data-testid={`pad-btn-${i}`}>
            {label(i)}
          </span>
        ))}
      </div>
      {!pad.standard && (
        <div className="muted-note">
          {pad.axes.map((a, i) => `${t('padAxis')} ${i}: ${a.toFixed(2)}`).join(' · ')}
        </div>
      )}
      {tested === total && <div className="inline-result ok">{t('padAllOk')}</div>}
      <div className="button-row">
        <button className={`button ${capture ? 'primary' : 'secondary'}`} onClick={() => setCapture(c => !c)} data-testid="pad-capture">
          {capture ? t('padCaptureStop') : t('padCaptureStart')}
        </button>
        <button className="button secondary" onClick={() => void testRumble()} data-testid="pad-rumble">
          {t('padRumble')}
        </button>
        <button className="button text" onClick={() => setSeen(s => ({ ...s, [pad.id]: new Set() }))}>
          {t('padReset')}
        </button>
      </div>
      {capture && <div className="muted-note" data-testid="pad-capture-note">{t('padCaptureNote')}</div>}
      {rumble && <div className="muted-note">{rumble}</div>}
      </div>
    </div>
  );
}
