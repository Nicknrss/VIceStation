import { useId } from 'react';

/**
 * Marca do Vice Station: monograma "VC" minimalista, inspirado no logotipo oficial
 * (V com vértice arredondado + C anguloso com cortes diagonais), em acabamento prateado.
 * As cores vêm de variáveis CSS (--logo-a / --logo-b), então a marca acompanha o tema claro/escuro.
 */
export const VC_PATHS = {
  v: 'M0 0H66L152 146L238 0H304L178 214Q152 256 126 214Z',
  c: 'M640 0L594 58H432Q376 58 376 120Q376 182 432 182H604L558 240H420Q308 240 308 120Q308 0 420 0Z',
};

export function LogoMark({ size = 40, title = 'Vice Station' }: { size?: number; title?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg className="logo-mark" width={size * 2.6} height={size} viewBox="-6 -6 652 254" role="img" aria-label={title}>
      <defs>
        <linearGradient id={`vs-a-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--logo-a)" />
          <stop offset="1" stopColor="var(--logo-b)" />
        </linearGradient>
        <linearGradient id={`vs-b-${id}`} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--logo-a)" />
          <stop offset="1" stopColor="var(--logo-b)" />
        </linearGradient>
      </defs>
      <path d={VC_PATHS.v} fill={`url(#vs-a-${id})`} />
      <path d={VC_PATHS.c} fill={`url(#vs-b-${id})`} />
    </svg>
  );
}

/** Marca + nome, usada na barra superior. */
export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="brand" aria-label="Vice Station">
      <LogoMark size={compact ? 18 : 20} />
      <div className="brand-word">
        <strong>VICE STATION</strong>
        {!compact && <small>LARP CITY LAUNCHER</small>}
      </div>
    </div>
  );
}
