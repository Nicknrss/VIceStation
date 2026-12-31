import { useId } from 'react';

const CUP = 'M32 8h56v34c0 19-12 33-28 33S32 61 32 42z';
const STEM = 'M53 73h14v14c0 5 4 8 11 9v7H42v-7c7-1 11-4 11-9zM34 107h52a4 4 0 0 1 4 4v7H30v-7a4 4 0 0 1 4-4z';

/**
 * Troféu que se enche conforme o progresso, com o pôr do sol e a palmeira de Vice City dentro da taça. O líquido sobe do
 * pé até a borda; o contorno mostra o que falta. `plain`: só a silhueta, para os níveis.
 */
export function Trophy({ value, plain = false, className = '' }: { value: number; plain?: boolean; className?: string }) {
  const id = useId().replace(/:/g, '');
  const pct = Math.max(0, Math.min(100, value));
  const top = 118 - (110 * pct) / 100;
  return (
    <svg className={`trophy ${className}`} viewBox="0 0 120 126" aria-hidden="true" data-testid={plain ? undefined : 'trophy'} data-value={Math.round(pct)}>
      <defs>
        <clipPath id={`${id}c`}>
          <path d={CUP} />
          <path d={STEM} />
        </clipPath>
        {!plain && (
          <linearGradient id={`${id}g`} x1="0" y1="8" x2="0" y2="118" gradientUnits="userSpaceOnUse">
            <stop offset="0" className="trophy-a" />
            <stop offset="1" className="trophy-b" />
          </linearGradient>
        )}
      </defs>
      <path className="trophy-ear" d="M32 16H15c0 20 6 31 21 35M88 16h17c0 20-6 31-21 35" />
      <g clipPath={`url(#${id}c)`}>
        <rect className="trophy-empty" width="120" height="126" />
        {pct > 0 && (
          <g className="trophy-level" style={{ transform: `translateY(${top}px)` }}>
            <path d="M-20 0q10-5 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0V126H-20z" fill={plain ? 'currentColor' : `url(#${id}g)`} />
          </g>
        )}
        {!plain && <path className="trophy-palm" d="M59 74c0-13 1-23 4-32-7-3-13-1-17 5 0-8 6-13 14-11-4-5-10-6-16-3 5-7 14-7 19 0 3-8 11-10 18-5-7-1-12 1-15 6 8-1 14 4 15 11-4-5-9-7-15-6-3 10-4 21-3 35z" />}
      </g>
      <path className="trophy-line" d={CUP} />
      <path className="trophy-line" d={STEM} />
    </svg>
  );
}
