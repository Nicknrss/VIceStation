import { useId } from 'react';

/**
 * Marca do VIceStation: monograma "VS" (V com vértice arredondado + S anguloso com cortes diagonais),
 * em acabamento prateado. As cores vêm de variáveis CSS, então a marca acompanha o tema.
 */
export const VS_PATHS = {
  v: 'M0 0H66L152 146L238 0H304L178 214Q152 256 126 214Z',
  s: 'M640 0L594 58H412Q392 58 392 74.5Q392 91 412 91H534Q634 91 634 165.5Q634 240 534 240H284L330 182H540Q566 182 566 165.5Q566 149 540 149H412Q324 149 324 74.5Q324 0 412 0Z',
  /** O V em dois braços (a mesma curva do vértice, dividida ao meio), para a dobra do metal. */
  vLeft: 'M0 0H66L152 146V235Q139 235 126 214Z',
  vRight: 'M152 146L238 0H304L178 214Q165 235 152 235Z',
};

/**
 * Monograma VS com acabamento metálico: o braço direito do V mais escuro (a dobra, como no logotipo de
 * referência), brilho diagonal no S e um fio de luz na borda de cima. Cores por tema: --logo-a (luz),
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
      <path d={VS_PATHS.vRight} fill={`url(#vs-r-${id})`} />
      <path d={VS_PATHS.vLeft} fill={`url(#vs-l-${id})`} />
      <path d={VS_PATHS.s} fill={`url(#vs-c-${id})`} />
    </svg>
  );
}

/** Marca, nome e autor, na barra superior. O crédito é o mesmo dos outros projetos, em todos os idiomas. */
export const CREDIT = 'Made by Nicknrss';
export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="brand" aria-label="VIceStation">
      <LogoMark size={compact ? 18 : 20} />
      <div className="brand-word">
        <strong>VIceStation</strong>
        {!compact && <small data-testid="brand-credit">{CREDIT}</small>}
      </div>
    </div>
  );
}
