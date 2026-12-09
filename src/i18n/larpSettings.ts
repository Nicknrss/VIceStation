/**
 * Nomes e descrições em português dos ajustes principais do LARP City (menu F10), traduzidos das
 * descrições oficiais em shared/larp/catalog.ts. Em outros idiomas vale o texto original em inglês.
 */
import type { Locale } from '../../shared/types';
import { LARP_SETTINGS_BY_KEY } from '../../shared/larp/catalog';

export const SETTING_GROUPS: { id: string; pt: string; en: string; keys: string[] }[] = [
  { id: 'upscaling', pt: 'Upscaler e geração de quadros', en: 'Upscaler and frame generation', keys: ['upscaler', 'upscaler_mode', 'upscaler_sharpening', 'frame_generation', 'frame_generator', 'reflex'] },
  { id: 'image', pt: 'Imagem e texturas', en: 'Image and textures', keys: ['resolution', 'frame_rate', 'scaling_mode', 'texture_detail', 'taa', 'sync_interval'] },
  { id: 'effects', pt: 'Efeitos e cor', en: 'Effects and color', keys: ['motion_blur', 'motion_blur_limit', 'motion_blur_scale', 'gamma', 'exposure'] },
  { id: 'interface', pt: 'Interface e câmera', en: 'Interface and camera', keys: ['language', 'hud_placement', 'hud_scale', 'first_person'] },
  { id: 'advanced', pt: 'Avançado', en: 'Advanced', keys: ['nvapi_cvv', 'keep_graphics_pipelines'] },
];

const PT: Record<string, [string, string]> = {
  language: ['Idioma do menu do LARP', 'Idioma do menu F10, do painel de desempenho e do assistente do LARP.'],
  resolution: ['Resolução', 'Tamanho da imagem de saída (janela e buffers do jogo). Vale ao abrir o jogo.'],
  upscaler: ['Upscaler', 'Quem amplia a imagem: NVIDIA DLSS, AMD FSR (FSR 4 nas placas AMD compatíveis, senão FSR 3.1) ou DittoSR. "Desligado" usa o do próprio jogo, que renderiza a 2/3 da resolução.'],
  upscaler_mode: ['Modo do upscaler', 'Resolução interna enquanto o upscaler trabalha: nativo 1, ultra qualidade 0,77, qualidade 0,667, equilibrado 0,58, desempenho 0,5 e ultra desempenho 0,333 de cada lado.'],
  upscaler_sharpening: ['Nitidez do upscaler', 'Nitidez da imagem ampliada: a do próprio FSR no FSR e a do NVIDIA Image Scaling no DLSS. Sem efeito com o upscaler do jogo.'],
  frame_generation: ['Geração de quadros', 'Quadros gerados entre os do jogo, de 2x a 6x (FSR e DittoSR geram um). Exige DLSS, FSR ou DittoSR como upscaler.'],
  frame_generator: ['Gerador de quadros', 'Quem gera os quadros extras: DLSS (NVIDIA), FSR (AMD), MVFG (do próprio LARP, qualquer placa, até 6x) ou DittoSR.'],
  reflex: ['NVIDIA Reflex', 'Diminui a latência entre o controle e a tela. "Boost" também mantém a placa no clock máximo. Só placas NVIDIA.'],
  texture_detail: ['Detalhe das texturas', 'Texturas um ou dois níveis abaixo do que o jogo pede, em todas as distâncias. Cada nível economiza cerca de 3/4 da memória das texturas mais próximas: use quando a VRAM enche.'],
  nvapi_cvv: ['NVAPI CPU-Visible VRAM (CVV)', 'Opcional para placas NVIDIA com Resizable BAR quando o D3D12 GPU_UPLOAD não está disponível (por exemplo RTX 20, ou Windows 10 e versões anteriores ao 24H2). Vale na próxima abertura.'],
  first_person: ['Visão em primeira pessoa', 'Câmera nos olhos do personagem, a pé e dirigindo. F7 também alterna. Só na versão 1.0.2.1 do jogo.'],
  scaling_mode: ['Escala de renderização do jogo', 'Resolução interna do próprio jogo como fração da saída. Com DLSS ou FSR ligados, vale a deles.'],
  taa: ['Anti-aliasing temporal (TAA)', 'O TAA do próprio jogo: 0 desliga. Com DLSS, FSR ou DittoSR, deixe no padrão.'],
  motion_blur: ['Desfoque de movimento', 'O motion blur do jogo.'],
  motion_blur_limit: ['Limite do desfoque', 'Comprimento máximo do motion blur (padrão do jogo: 16).'],
  motion_blur_scale: ['Intensidade do desfoque', 'Multiplica o comprimento do motion blur (padrão do jogo: 1).'],
  gamma: ['Gamma', 'Gamma da imagem; o padrão do jogo é 15 (gamma 2,4).'],
  exposure: ['Exposição (EV)', 'Brilho da imagem final, de -2 a +2 EV.'],
  sync_interval: ['Intervalo de sincronização', 'Atualizações da tela por quadro. Só define o FPS quando o limite de FPS é 0.'],
  hud_placement: ['Posição do HUD', 'Experimental: posição do radar em monitores ultrawide.'],
  hud_scale: ['Tamanho do HUD', 'Experimental: tamanho do radar, preso ao canto inferior esquerdo.'],
  keep_graphics_pipelines: ['Manter pipelines na memória', 'Mantém os pipelines gráficos já compilados na RAM. Só para PCs com 64 GB de RAM ou mais. Vale na próxima abertura.'],
  frame_rate: ['Limite de FPS', 'Quadros por segundo que o jogo busca.'],
};

const CHOICES_PT: Record<string, string> = {
  off: 'Desligado',
  on: 'Ligado',
  boost: 'Boost',
  full: 'Completo',
  '1 level down': '1 nível abaixo',
  '2 levels down': '2 níveis abaixo',
  centered: 'Centralizado',
  'screen edges': 'Bordas da tela',
  native: 'Nativo',
  'ultra quality': 'Ultra qualidade',
  quality: 'Qualidade',
  balanced: 'Equilibrado',
  performance: 'Desempenho',
  'ultra performance': 'Ultra desempenho',
  low: 'Baixo',
  medium: 'Médio',
  high: 'Alto',
  ultra: 'Ultra',
  dlss: 'DLSS (NVIDIA)',
  fsr: 'FSR (AMD)',
  dittosr: 'DittoSR',
  mvfg: 'MVFG (LARP, qualquer placa)',
  ditto: 'DittoSR',
};

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  de: 'Deutsch',
  fr: 'Français',
  pl: 'Polski',
  tr: 'Türkçe',
  'zh-CN': '简体中文',
  'zh-TW': '繁體中文',
  es: 'Español',
  'pt-BR': 'Português (Brasil)',
  ru: 'Русский',
  it: 'Italiano',
};

const isPt = (locale: Locale) => locale.startsWith('pt');

export function settingLabel(key: string, locale: Locale): string {
  return (isPt(locale) && PT[key]?.[0]) || LARP_SETTINGS_BY_KEY[key]?.label || key;
}

export function settingAbout(key: string, locale: Locale): string {
  return (isPt(locale) && PT[key]?.[1]) || LARP_SETTINGS_BY_KEY[key]?.about || '';
}

export function choiceLabel(key: string, choice: string, locale: Locale): string {
  if (key === 'language') return LANGUAGE_NAMES[choice] ?? choice;
  if (isPt(locale) && CHOICES_PT[choice]) return CHOICES_PT[choice];
  if (choice === 'dlss') return 'DLSS (NVIDIA)';
  if (choice === 'fsr') return 'FSR (AMD)';
  return choice;
}
