import { achievementName } from '../../shared/achievement-texts';
import { useEffect, useRef, useState } from 'react';
import { AchievementIcon } from './AchievementIcon';
import { ACHIEVEMENTS_BY_ID } from '../../shared/achievements';
import { useApp } from '../state/AppContext';
import { soundFactor } from '../gamepad/sounds';

export const ACH_SOUND_KEY = 'vicestation.achievementSound';

/** Toque curto sintetizado na hora (arte sonora própria; nenhum som da Microsoft). */
function chime(mythic: boolean) {
  if (soundFactor() <= 0) return;
  try {
    const ctx = new AudioContext();
    const notes = mythic ? [523.25, 659.25, 783.99, 1046.5] : [659.25, 987.77];
    notes.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      const t0 = ctx.currentTime + i * 0.09;
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(Math.max(0.0002, 0.12 * soundFactor()), t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.6);
      o.connect(g).connect(ctx.destination);
      o.start(t0);
      o.stop(t0 + 0.65);
    });
    setTimeout(() => void ctx.close(), 1500);
  } catch {
    /* sem áudio disponível: só a animação */
  }
}

const SHOW_MS = 5200;

/**
 * Notificação de conquista: o círculo aparece, a pílula se abre e o texto entra, como nos consoles.
 * Recebe uma fila de ids e mostra um por vez.
 */
export function AchievementToast({ queue, onDone }: { queue: string[]; onDone: () => void }) {
  const { t, locale } = useApp();
  const [index, setIndex] = useState(0);
  const played = useRef(-1);
  const id = queue[index];
  const def = id ? ACHIEVEMENTS_BY_ID.get(id) : undefined;

  useEffect(() => {
    setIndex(0);
    played.current = -1;
  }, [queue]);

  useEffect(() => {
    if (!def) return;
    if (played.current !== index && localStorage.getItem(ACH_SOUND_KEY) !== 'off') chime(!!def.mythic);
    played.current = index;
    const timer = setTimeout(() => {
      if (index + 1 < queue.length) setIndex(index + 1);
      else onDone();
    }, SHOW_MS);
    return () => clearTimeout(timer);
  }, [def, index, queue.length, onDone]);

  if (!def) return null;
  return (
    <div className={`ach-toast${def.mythic ? ' mythic' : ''}`} role="status" aria-live="polite" data-testid="ach-toast" data-id={def.id} key={`${def.id}-${index}`}>
      <div className="ach-toast-badge" aria-hidden="true">
        <AchievementIcon id={def.id} size={40} />
      </div>
      <div className="ach-toast-text">
        <span className="ach-toast-title">{t(def.mythic ? 'achToastMythic' : 'achToastTitle')}</span>
        <span className="ach-toast-name">
          {def.gamerscore > 0 && <b>{def.gamerscore} G</b>}
          {def.gamerscore > 0 && ' – '}
          {achievementName(def.id, def.name, locale)}
        </span>
      </div>
    </div>
  );
}

/** Ícone próprio de troféu (desenho original, sem marcas de terceiros). */
export function TrophyIcon({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" />
      <path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4" />
      <path d="M12 13v4M9 20h6M10 17h4" />
    </svg>
  );
}
