import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state/AppContext';

/**
 * Teste de controle pela Gamepad API do Chromium (a mesma leitura de XInput, DualSense e genéricos que
 * o Windows oferece). Mostra botões, gatilhos e analógicos ao vivo, marca cada botão já pressionado
 * (para conferir se todos funcionam) e testa a vibração quando o controle suporta.
 */

/** Ordem do "standard mapping" do W3C. */
const STANDARD = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS', '↑', '↓', '←', '→', 'Xbox'];
const PLAYSTATION = ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', '↑', '↓', '←', '→', 'PS'];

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

const isPlayStation = (id: string) => /054c|dualsense|dualshock|wireless controller/i.test(id);

/** autoCapture: abre já gravando (aba própria do teste). Onde o teste divide a página com outras coisas, começa desligado. */
export function GamepadTester({ autoCapture = false }: { autoCapture?: boolean }) {
  const { t } = useApp();
  const [pads, setPads] = useState<PadState[]>([]);
  const [selected, setSelected] = useState(0);
  const [seen, setSeen] = useState<Record<string, Set<number>>>({});
  const [rumble, setRumble] = useState<string | null>(null);
  // Gravando os botões: a navegação pelo controle fica pausada. Back + Start juntos encerram. Começa ligado: sem isso,
  // quem testava pelo controle trocava de aba e de página a cada LB/RB, direcional ou B.
  const [capture, setCapture] = useState(autoCapture);
  const raf = useRef(0);

  useEffect(() => {
    const loop = () => {
      const now = read();
      setPads(now);
      if (now.some(p => (p.buttons[8] ?? 0) > 0.5 && (p.buttons[9] ?? 0) > 0.5)) setCapture(false);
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

  if (!pad) {
    return (
      <div className="pad-empty" data-testid="pad-empty">
        <strong>{t('padNone')}</strong>
        <span>{t('padNoneHint')}</span>
      </div>
    );
  }

  const names = isPlayStation(pad.id) ? PLAYSTATION : STANDARD;
  const label = (i: number) => (pad.standard ? (names[i] ?? `B${i}`) : `B${i}`);
  const done = seen[pad.id] ?? new Set<number>();
  const total = pad.standard ? Math.min(pad.buttons.length, 17) : pad.buttons.length;
  const tested = [...done].filter(i => i < total).length;
  const stick = (x: number, y: number, pressed: boolean, name: string) => (
    <div className={`pad-stick${pressed ? ' on' : ''}`} title={`${name}: ${x.toFixed(2)}, ${y.toFixed(2)}`}>
      <i style={{ transform: `translate(${x * 26}px, ${y * 26}px)` }} />
      <small>{name}</small>
    </div>
  );
  const trigger = (v: number, name: string) => (
    <div className="pad-trigger">
      <small>{name}</small>
      <div>
        <i style={{ height: `${Math.round(v * 100)}%` }} />
      </div>
      <span>{Math.round(v * 100)}%</span>
    </div>
  );

  return (
    <div className="pad-tester" data-testid="pad-tester" data-gamepad-capture={capture ? 'on' : 'off'}>
      {pads.length > 1 && (
        <select value={pad.index} onChange={e => setSelected(Number(e.target.value))}>
          {pads.map(p => (
            <option key={p.index} value={p.index}>
              {p.index + 1}. {p.id}
            </option>
          ))}
        </select>
      )}
      <div className="pad-head">
        <strong data-testid="pad-name">{pad.id}</strong>
        <span className="muted-note">
          {pad.standard ? t('padStandard') : t('padNonStandard')} · {t('padTested', { n: tested, total })}
        </span>
      </div>
      {pad.standard && (
        <div className="pad-analog">
          {trigger(pad.buttons[6] ?? 0, label(6))}
          {stick(pad.axes[0] ?? 0, pad.axes[1] ?? 0, (pad.buttons[10] ?? 0) > 0, label(10))}
          {stick(pad.axes[2] ?? 0, pad.axes[3] ?? 0, (pad.buttons[11] ?? 0) > 0, label(11))}
          {trigger(pad.buttons[7] ?? 0, label(7))}
        </div>
      )}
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
  );
}
