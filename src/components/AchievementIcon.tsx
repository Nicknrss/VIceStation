/**
 * A imagem de cada conquista, a mesma dos consoles (electron/achievement-images.ts). Enquanto ela não estiver no PC, vale um
 * desenho próprio, feito para o VIceStation, com a cor da moldura no nível do troféu.
 */
import { useState } from 'react';
import { ACHIEVEMENTS } from '../../shared/achievements';
import { CHAPTER, GLYPHS, ICONS } from '../../shared/achievement-glyphs';

const TIER = new Map(ACHIEVEMENTS.map(a => [a.id, a.tier]));

export const ACHIEVEMENT_ICON_IDS = Object.keys(ICONS);

export function AchievementIcon({ id, size = 26, locked = false }: { id: string; size?: number; locked?: boolean }) {
  const [failed, setFailed] = useState<string | null>(null);
  if (failed !== id) return <img className={`ach-img${locked ? ' locked' : ''}`} src={`vsmod://achievement/${id}`} width={size} height={size} alt="" loading="lazy" decoding="async" onError={() => setFailed(id)} data-testid="ach-img" />;
  const glyph = ICONS[id];
  const tier = TIER.get(id) ?? 'bronze';
  return (
    <span className={`ach-glyph tier-${tier}${locked ? ' locked' : ''}`} style={{ width: size, height: size }} data-glyph={glyph ?? 'trophy'} aria-hidden="true">
      <svg viewBox="0 0 24 24" width={size * 0.62} height={size * 0.62} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d={glyph ? GLYPHS[glyph] : 'M8 4h8v5a4 4 0 0 1-8 0V4ZM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 20h6'} />
        {CHAPTER[id] && (
          <text x="12" y="13.2" textAnchor="middle" fontSize="8" fontWeight="700" fill="currentColor" stroke="none">
            {CHAPTER[id]}
          </text>
        )}
      </svg>
    </span>
  );
}
