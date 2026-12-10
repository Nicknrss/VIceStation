import { useId } from 'react';

/**
 * Marca do VIceStation: monograma "VC" (V com vértice arredondado + C anguloso com cortes diagonais),
 * em acabamento prateado. As cores vêm de variáveis CSS, então a marca acompanha o tema.
 */
export const VC_PATHS = {
  v: 'M0 0H66L152 146L238 0H304L178 214Q152 256 126 214Z',
  c: 'M640 0L594 58H432Q376 58 376 120Q376 182 432 182H604L558 240H420Q308 240 308 120Q308 0 420 0Z',
  /** O V em dois braços (a mesma curva do vértice, dividida ao meio), para a dobra do metal. */
  vLeft: 'M0 0H66L152 146V235Q139 235 126 214Z',
  vRight: 'M152 146L238 0H304L178 214Q165 235 152 235Z',
};

/**
 * Monograma VC com acabamento metálico: o braço direito do V mais escuro (a dobra, como no logotipo de
 * referência), brilho diagonal no C e um fio de luz na borda de cima. Cores por tema: --logo-a (luz),
 * --logo-b (sombra) e --logo-fold (a dobra).
 */
export function LogoMark({ size = 40, title = 'VIceStation' }: { size?: number; title?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg className="logo-mark" width={size * 2.6} height={size} viewBox="-6 -6 652 254" role="img" aria-label={title}>
      <defs>
        <linearGradient id={`vs-l-${id}`} x1="0" y1="0" x2="0.55" y2="1">
          <stop offset="0" stopColor="var(--logo-a)" />
          <stop offset="1" stopColor="var(--logo-b)" />
        </linearGradient>
        <linearGradient id={`vs-r-${id}`} x1="1" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor="var(--logo-b)" />
          <stop offset="1" stopColor="var(--logo-fold)" />
        </linearGradient>
        <linearGradient id={`vs-c-${id}`} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--logo-a)" />
          <stop offset="0.55" stopColor="var(--logo-b)" />
          <stop offset="1" stopColor="var(--logo-a)" stopOpacity="0.85" />
        </linearGradient>
      </defs>
      <path d={VC_PATHS.vRight} fill={`url(#vs-r-${id})`} />
      <path d={VC_PATHS.vLeft} fill={`url(#vs-l-${id})`} />
      <path d={VC_PATHS.c} fill={`url(#vs-c-${id})`} />
    </svg>
  );
}

/** Marca + nome, usada na barra superior. */
export function Brand({ compact = false, credit }: { compact?: boolean; credit: string }) {
  return (
    <div className="brand" aria-label="VIceStation">
      <LogoMark size={compact ? 18 : 20} />
      <div className="brand-word">
        <strong>VIceStation</strong>
        {!compact && <small data-testid="brand-credit">{credit}</small>}
      </div>
    </div>
  );
}
