import { useId, type ReactNode } from 'react';
import { PAD_BUTTONS, type PadModel } from '../gamepad/pads';

/**
 * Desenhos próprios de cada controle, com o formato, as cores e os botões no lugar de verdade. Os números são os do
 * "standard mapping". Cada corpo é a metade esquerda (do meio do topo ao meio de baixo); a direita é o espelho dela.
 */
type P = [number, number];
const MID = 320;
const flip = ([x, y]: P): P => [2 * MID - x, y];

function mirrored(start: P, curves: [P, P, P][]): string {
  const pt = (p: P) => p.join(' ');
  const left = curves.map(c => `C${c.map(pt).join(' ')}`).join('');
  const ends = [start, ...curves.map(c => c[2])];
  const right = curves
    .map((c, i) => `C${[c[1], c[0], ends[i]].map(p => pt(flip(p))).join(' ')}`)
    .reverse()
    .join('');
  return `M${pt(start)}${left}${right}Z`;
}

interface Shape {
  body: string;
  colors: { top: string; bottom: string; line: string; key: string; text: string };
  dpad: P;
  face: P;
  left: P;
  right: P;
  back: P;
  start: P;
  home: P;
  /** Cores dos botões de ação: baixo, direita, esquerda, cima. */
  letters: [string, string, string, string];
}

const SONY_KEYS = { dpad: [172, 164] as P, face: [468, 164] as P, left: [250, 246] as P, right: [390, 246] as P, back: [226, 114] as P, start: [414, 114] as P, home: [320, 246] as P };
const DARK = { top: '#4b4b56', bottom: '#1d1d24', line: '#8b8b99', key: '#101015', text: '#ffffff' };

const SHAPES: Record<PadModel, Shape> = {
  xbox: {
    body: mirrored([320, 88], [[[290, 88], [262, 90], [240, 86]], [[206, 78], [168, 82], [146, 104]], [[108, 142], [72, 248], [60, 324]], [[50, 390], [78, 424], [114, 412]], [[152, 399], [166, 350], [208, 330]], [[240, 316], [282, 316], [320, 316]]]),
    colors: DARK, dpad: [260, 244], face: [450, 162], left: [192, 162], right: [380, 244], back: [284, 164], start: [356, 164], home: [320, 120],
    letters: ['#7ddc6c', '#ff8a8a', '#7fbcff', '#ffd86b'],
  },
  dualsense: {
    body: mirrored([320, 86], [[[292, 86], [266, 88], [246, 86]], [[214, 72], [164, 74], [142, 100]], [[106, 144], [70, 262], [58, 340]], [[50, 404], [82, 430], [114, 414]], [[144, 398], [158, 346], [190, 326]], [[222, 310], [280, 322], [320, 322]]]),
    colors: { top: '#ffffff', bottom: '#c9ccd8', line: '#8d92a3', key: '#f4f5fa', text: '#1c1e27' }, ...SONY_KEYS,
    letters: ['#2f57b8', '#b3263c', '#a0327f', '#0d6e58'],
  },
  dualshock: {
    body: mirrored([320, 90], [[[292, 90], [266, 92], [244, 90]], [[216, 78], [168, 78], [146, 102]], [[112, 142], [80, 262], [70, 338]], [[62, 398], [90, 420], [118, 402]], [[144, 384], [160, 330], [194, 308]], [[222, 296], [280, 304], [320, 304]]]),
    colors: { top: '#43465a', bottom: '#191a24', line: '#8086a3', key: '#0d0e14', text: '#ffffff' }, ...SONY_KEYS,
    letters: ['#a4bcff', '#ff9aa6', '#f5aee1', '#80e6c8'],
  },
  switch: {
    body: mirrored([320, 86], [[[280, 82], [232, 82], [200, 90]], [[152, 100], [118, 134], [98, 194]], [[80, 250], [62, 304], [66, 350]], [[70, 408], [116, 410], [142, 376]], [[164, 346], [190, 332], [226, 328]], [[256, 325], [290, 326], [320, 326]]]),
    colors: { top: '#55565c', bottom: '#26272b', line: '#94969e', key: '#131317', text: '#ffffff' }, dpad: [258, 248], face: [454, 164], left: [188, 164], right: [382, 248], back: [262, 122], start: [378, 122], home: [358, 166],
    letters: ['#ffffff', '#ffffff', '#ffffff', '#ffffff'],
  },
};

const BUMPER = 'M138 122C146 78 192 54 268 64L268 100L138 132Z';
const TRIGGER = 'M164 84C164 38 182 16 214 16C242 16 254 38 256 72L256 90L164 100Z';

/** Triângulo, círculo, xis e quadrado desenhados: o caractere muda de tamanho de uma fonte para outra. */
const SYMBOLS = ['M-6 -6L6 6M6 -6L-6 6', 'M7 0A7 7 0 1 1 -7 0A7 7 0 1 1 7 0Z', 'M-6 -6H6V6H-6Z', 'M0 -7L7 5H-7Z'];

export function PadDrawing({ model, buttons = [], axes = [], done }: { model: PadModel; buttons?: number[]; axes?: number[]; done?: Set<number> }) {
  const id = useId().replace(/[^\w-]/g, '');
  const s = SHAPES[model];
  const c = s.colors;
  const names = PAD_BUTTONS[model];
  const sony = model === 'dualsense' || model === 'dualshock';
  const on = (i: number) => (buttons[i] ?? 0) > 0.5;
  const key = (i: number, node: ReactNode) => (
    <g key={i} className={`pd-key${on(i) ? ' on' : ''}${done?.has(i) ? ' ok' : ''}`} data-pad-key={i}>
      {node}
    </g>
  );
  const text = (x: number, y: number, label: string, size: number, fill = c.text) => (
    <text x={x} y={y} fontSize={size} style={{ fill: fill }}>
      {label}
    </text>
  );
  const side = (right: boolean, node: ReactNode) => <g transform={right ? `translate(${2 * MID} 0) scale(-1 1)` : undefined}>{node}</g>;
  const trigger = (i: number, right: boolean) => {
    const v = Math.min(1, buttons[i] ?? 0);
    return key(
      i,
      <>
        {side(right, <path className="pd-cap" d={TRIGGER} fill={`url(#${id}k)`} />)}
        {v > 0 && v <= 0.5 && side(right, <path className="pd-half" d={TRIGGER} style={{ opacity: v }} />)}
        {text(right ? 430 : 210, 46, names[i], 15, '#ffffff')}
      </>,
    );
  };
  const bumper = (i: number, right: boolean) => key(i, <>{side(right, <path className="pd-cap" d={BUMPER} fill={`url(#${id}k)`} />)}{text(right ? 424 : 216, sony ? 70 : 77, names[i], sony ? 11 : 13, '#ffffff')}</>);
  const stick = (i: number, [x, y]: P, ax: number, ay: number) => (
    <g key={i}>
      <circle className="pd-well" cx={x} cy={y} r={39} />
      <g style={{ transform: `translate(${ax * 13}px, ${ay * 13}px)` }}>
        {key(i, <><circle className="pd-cap" cx={x} cy={y} r={28} fill={`url(#${id}s)`} /><circle className="pd-dish" cx={x} cy={y} r={19} />{text(x, y + 5, names[i], 13, '#ffffff')}</>)}
      </g>
    </g>
  );
  const [dx, dy] = s.dpad;
  const arm = (i: number, angle: number) =>
    key(
      i,
      <g transform={`translate(${dx} ${dy}) rotate(${angle})`}>
        <path className="pd-cap" d={sony ? 'M-11 -36Q-11 -39 -8 -39H8Q11 -39 11 -36V-18L0 -7L-11 -18Z' : 'M-11 -34Q-11 -37 -8 -37H8Q11 -37 11 -34V-11L0 0L-11 -11Z'} fill={c.key} />
        <path className="pd-mark" d="M0 -31L5 -24H-5Z" style={{ fill: c.text }} />
      </g>,
    );
  const [fx, fy] = s.face;
  const face = (i: number, x: number, y: number) =>
    key(
      i,
      <>
        <circle className="pd-cap" cx={x} cy={y} r={17} fill={c.key} />
        {sony ? <path className="pd-symbol" d={SYMBOLS[i]} transform={`translate(${x} ${y})`} style={{ stroke: s.letters[i] }} /> : text(x, y + 6.5, names[i], 18, s.letters[i])}
      </>,
    );
  const [bx, by] = s.back;
  const [sx, sy] = s.start;
  const [hx, hy] = s.home;
  const middle = (i: number, x: number, y: number) =>
    model === 'switch' ? key(i, <><circle className="pd-cap" cx={x} cy={y} r={10} fill={c.key} />{text(x, y + 5, names[i], 15)}</>)
    : sony ? key(i, <rect className="pd-cap" x={x - 5} y={y - 9} width={10} height={20} rx={5} fill={c.key} />)
    : key(i, <><circle className="pd-cap" cx={x} cy={y} r={10} fill={c.key} /><path className="pd-line" d={i === 8 ? 'M-4 -4H2V2H-4ZM-1 4H4V-1' : 'M-4 -3H4M-4 0H4M-4 3H4'} transform={`translate(${x} ${y})`} style={{ stroke: c.text }} /></>);
  return (
    <svg className={`pad-drawing ${model}`} viewBox="44 8 552 424" aria-hidden="true" data-testid="pad-drawing" data-model={model}>
      <defs>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.top} />
          <stop offset="1" stopColor={c.bottom} />
        </linearGradient>
        <linearGradient id={`${id}k`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4a4a56" />
          <stop offset="1" stopColor="#17171d" />
        </linearGradient>
        <radialGradient id={`${id}s`} cx="0.5" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#53535f" />
          <stop offset="1" stopColor="#15151b" />
        </radialGradient>
        <clipPath id={`${id}c`}>
          <path d={s.body} />
        </clipPath>
      </defs>
      {trigger(6, false)}
      {trigger(7, true)}
      {bumper(4, false)}
      {bumper(5, true)}
      <path d={s.body} fill={`url(#${id}b)`} stroke={c.line} strokeWidth={2} />
      {model === 'dualsense' && (
        // O miolo preto do DualSense: em volta do touchpad, dos analógicos e do botão PS.
        <path clipPath={`url(#${id}c)`} fill="#17181f" d="M232 92C240 150 238 186 214 208C194 228 186 262 198 330H442C454 262 446 228 426 208C402 186 400 150 408 92Z" />
      )}
      {sony && <rect x={244} y={96} width={152} height={92} rx={12} fill={model === 'dualsense' ? '#f0f1f7' : '#15161f'} stroke={c.line} strokeWidth={1.5} />}
      {model === 'dualsense' && <path className="pd-light" d="M240 104V178M400 104V178" />}
      {model === 'dualshock' && <path className="pd-light" d="M288 86H352" />}
      {(model === 'xbox' || model === 'switch') && <path d={model === 'xbox' ? 'M232 94C262 104 378 104 408 94' : 'M200 98C260 90 380 90 440 98'} fill="none" stroke={c.line} strokeWidth={1.5} opacity={0.6} />}
      {!sony && model === 'xbox' && <circle cx={dx} cy={dy} r={43} fill="#17171d" stroke={c.line} strokeWidth={1.5} />}
      {arm(12, 0)}
      {arm(13, 180)}
      {arm(14, 270)}
      {arm(15, 90)}
      {middle(8, bx, by)}
      {middle(9, sx, sy)}
      {model === 'switch' && <rect x={273} y={157} width={18} height={18} rx={3} fill={c.key} stroke={c.line} />}
      {key(16, <><circle className="pd-cap" cx={hx} cy={hy} r={model === 'xbox' ? 17 : 12} fill={model === 'xbox' ? '#e9e9ef' : '#2a2b35'} />{model === 'xbox' ? <path className="pd-line" d="M-7 -7L7 7M7 -7L-7 7" transform={`translate(${hx} ${hy})`} style={{ stroke: '#26262d' }} /> : model === 'switch' ? <path className="pd-line" d="M-5 0L0 -5L5 0V5H-5Z" transform={`translate(${hx} ${hy})`} style={{ stroke: '#ffffff' }} /> : text(hx, hy + 4, 'PS', 10, '#ffffff')}</>)}
      {stick(10, s.left, axes[0] ?? 0, axes[1] ?? 0)}
      {stick(11, s.right, axes[2] ?? 0, axes[3] ?? 0)}
      {face(0, fx, fy + 35)}
      {face(1, fx + 35, fy)}
      {face(2, fx - 35, fy)}
      {face(3, fx, fy - 35)}
    </svg>
  );
}
