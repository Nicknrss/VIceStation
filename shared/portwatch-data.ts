/**
 * FPS relatado pelos jogadores ao PortWatch (https://portwatch-vi.xyz/api/lab/samples): 14 dias até 2026-12-31, no mundo aberto, em 1440p com
 * upscaler, ray tracing ligado e sem geração de quadros. Gerado por scripts/gen-portwatch.mjs; não editar à mão.
 * O LARP City não tem relatos suficientes lá.
 */
export type WatchedPort = 'vodka' | 'clancy' | 'bogdy' | 'lmb' | 'suspect' | 'tequila' | 'mandy' | 'darner';
export type WatchedBrand = 'nvidia' | 'amd';
export interface BrandResult {
  /** Mediana numa placa com a força da RTX 3070. */
  fps: number;
  tests: number;
  /** Parte dos relatos em que o jogo chegou ao mundo aberto. */
  reached: number;
  /** Do pior ao melhor caso comum (70% dos relatos), frente à mediana. */
  low: number;
  high: number;
}

export const PORTWATCH_AT = '2026-12-31';
/** O FPS cresce com a força da placa elevada a isto. */
export const PORTWATCH_EXPONENT = 0.53;
export const PORTWATCH_PORTS: Partial<Record<WatchedPort, Partial<Record<WatchedBrand, BrandResult>>>> = {
  "bogdy": {"nvidia":{"fps":20.6,"tests":19,"reached":0.95,"low":0.72,"high":1.7},"amd":{"fps":29.3,"tests":88,"reached":0.97,"low":0.8,"high":1.21}},
  "clancy": {"amd":{"fps":31.9,"tests":46,"reached":1,"low":0.79,"high":1.19}},
  "darner": {"nvidia":{"fps":25.9,"tests":62,"reached":1,"low":0.74,"high":1.22}},
  "lmb": {"nvidia":{"fps":25.7,"tests":203,"reached":0.99,"low":0.8,"high":1.17},"amd":{"fps":28.5,"tests":16,"reached":0.53,"low":0.79,"high":1.29}},
  "mandy": {"nvidia":{"fps":20.4,"tests":28,"reached":0.97,"low":0.62,"high":1.58}},
  "suspect": {"nvidia":{"fps":23.4,"tests":97,"reached":0.99,"low":0.73,"high":1.27},"amd":{"fps":29.2,"tests":19,"reached":0.95,"low":0.76,"high":1.21}},
  "tequila": {"nvidia":{"fps":23.3,"tests":9,"reached":0.9,"low":0.85,"high":1.35}},
  "vodka": {"nvidia":{"fps":26.1,"tests":161,"reached":0.99,"low":0.71,"high":1.21},"amd":{"fps":29.4,"tests":41,"reached":1,"low":0.81,"high":1.25}},
};
/** Placa → port → [mediana, relatos]. */
export const PORTWATCH_CARDS: Record<string, Partial<Record<WatchedPort, [fps: number, tests: number]>>> = {
  "RTX 2060": {"lmb":[16,3]},
  "RTX 3060 12GB": {"vodka":[18.2,9],"lmb":[20,9],"suspect":[16.3,5],"mandy":[15,3],"darner":[16.1,3]},
  "RTX 3060 LAPTOP": {"vodka":[22,3]},
  "RTX 3060 TI": {"vodka":[26,4],"lmb":[21,3]},
  "RTX 3070": {"vodka":[22,5]},
  "RTX 3080": {"vodka":[32.3,5]},
  "RTX 3080 TI": {"vodka":[26,3],"lmb":[34,5],"suspect":[21,5]},
  "RTX 3090": {"vodka":[31.9,4],"lmb":[31.1,4]},
  "RTX 4050 LAPTOP": {"lmb":[22,5]},
  "RTX 4060": {"vodka":[25,10],"lmb":[24,9],"darner":[28.5,4]},
  "RTX 4060 LAPTOP": {"vodka":[25,5],"lmb":[13,3]},
  "RTX 4060 TI 8GB": {"lmb":[29,3]},
  "RTX 4060 TI 16GB": {"vodka":[18,3]},
  "RTX 4070": {"vodka":[28,7],"lmb":[29.1,8]},
  "RTX 4070 SUPER": {"vodka":[37,4],"suspect":[30,5],"darner":[34,4]},
  "RTX 4070 TI": {"vodka":[34,3],"lmb":[33,7]},
  "RTX 4070 TI SUPER": {"vodka":[35.5,6],"lmb":[39.3,8]},
  "RTX 4080": {"vodka":[35.6,3],"lmb":[29.1,4],"suspect":[35,3]},
  "RTX 4080 SUPER": {"lmb":[35.9,4],"suspect":[36,5]},
  "RTX 4090": {"vodka":[48.3,4],"lmb":[38,5],"suspect":[45.6,4]},
  "RTX 5050 LAPTOP": {"lmb":[23,3]},
  "RTX 5060": {"vodka":[26,7],"lmb":[25,6],"suspect":[17.8,3],"darner":[27.5,4]},
  "RTX 5060 TI 16GB": {"vodka":[32,3],"bogdy":[29,3],"lmb":[28,9],"suspect":[24.5,4]},
  "RTX 5070": {"vodka":[31,16],"lmb":[34,31],"suspect":[33.7,11],"darner":[33,11]},
  "RTX 5070 TI": {"vodka":[34.5,8],"lmb":[36.5,18],"suspect":[37.8,12],"darner":[32.3,6]},
  "RTX 5070 TI LAPTOP": {"vodka":[24,3]},
  "RTX 5080": {"vodka":[42.8,18],"lmb":[40,25],"suspect":[38.2,7],"mandy":[46,3],"darner":[40,7]},
  "RTX 5090": {"vodka":[45,5],"lmb":[49,5],"suspect":[54,5]},
  "RX 6600": {"clancy":[23.5,10]},
  "RX 6600 XT": {"bogdy":[36,3]},
  "RX 6650 XT": {"clancy":[25,5]},
  "RX 6700 XT": {"bogdy":[28,3]},
  "RX 6750 XT": {"bogdy":[29,3]},
  "RX 6800": {"bogdy":[35,5]},
  "RX 6800 XT": {"bogdy":[28,7]},
  "RX 6900 XT": {"bogdy":[35,3]},
  "RX 7600": {"clancy":[30,13],"lmb":[20,3]},
  "RX 7700 XT": {"vodka":[34,3]},
  "RX 7800 XT": {"vodka":[30.3,5],"clancy":[30,3],"bogdy":[32.4,10]},
  "RX 7900 GRE": {"bogdy":[29,3]},
  "RX 7900 XT": {"bogdy":[37,4]},
  "RX 7900 XTX": {"vodka":[38.8,3],"bogdy":[40,4]},
  "RX 9060 XT 16GB": {"vodka":[28.9,3],"clancy":[20,3],"bogdy":[31.6,18],"suspect":[30,3]},
  "RX 9070": {"lmb":[33,3]},
  "RX 9070 GRE": {"bogdy":[32,3]},
  "RX 9070 XT": {"vodka":[46,17],"clancy":[39,3],"bogdy":[40,17],"lmb":[39.9,7],"suspect":[40,5],"tequila":[44.5,4],"darner":[30,3]},
};
/** Todos os ports do PortWatch juntos. */
export const PORTWATCH_ALL: Record<string, [fps: number, tests: number]> = {
  "RTX 2060": [17,5],
  "RTX 2060 SUPER": [22,6],
  "RTX 2070": [18,6],
  "RTX 3050": [10,6],
  "RTX 3060 12GB": [16,56],
  "RTX 3060 LAPTOP": [22,5],
  "RTX 3060 TI": [21,18],
  "RTX 3070": [23,13],
  "RTX 3080": [29,15],
  "RTX 3080 TI": [25,23],
  "RTX 3090": [32,11],
  "RTX 4050 LAPTOP": [20,10],
  "RTX 4060": [23,38],
  "RTX 4060 LAPTOP": [23,14],
  "RTX 4060 TI 8GB": [29,7],
  "RTX 4060 TI 16GB": [20,6],
  "RTX 4070": [28,29],
  "RTX 4070 LAPTOP": [25,6],
  "RTX 4070 SUPER": [30,19],
  "RTX 4070 TI": [33,13],
  "RTX 4070 TI SUPER": [37,20],
  "RTX 4080": [35,15],
  "RTX 4080 SUPER": [36,18],
  "RTX 4090": [43,26],
  "RTX 5050 LAPTOP": [23,5],
  "RTX 5060": [26,32],
  "RTX 5060 LAPTOP": [30,6],
  "RTX 5060 TI 16GB": [25,27],
  "RTX 5070": [33,88],
  "RTX 5070 TI": [36,68],
  "RTX 5070 TI LAPTOP": [25,17],
  "RTX 5080": [40,89],
  "RTX 5090": [49,25],
  "RTX 5090 LAPTOP": [28,6],
  "RX 6600": [25,33],
  "RX 6600 XT": [31,11],
  "RX 6650 XT": [25,9],
  "RX 6700": [25,5],
  "RX 6700 XT": [29,24],
  "RX 6750 XT": [30,16],
  "RX 6800": [33,12],
  "RX 6800 XT": [32,26],
  "RX 6900 XT": [35,15],
  "RX 7600": [30,31],
  "RX 7700 XT": [32,16],
  "RX 7800 XT": [35,41],
  "RX 7900 GRE": [29,7],
  "RX 7900 XT": [42,25],
  "RX 7900 XTX": [43,30],
  "RX 9060 XT 16GB": [31,56],
  "RX 9070": [41,24],
  "RX 9070 XT": [44,158],
};
