/**
 * Valores que o launcher do Vodka Continued aceita no launcher-config.json (launcher/src-tauri/src/config.rs, 1.1.2).
 * Um valor fora da lista é trocado pelo padrão quando ele abre: a tela e a gravação só usam estes.
 */
export const VC_DLSS_PRESETS = ['default', 'M', 'L', 'K', 'J'] as const;
export const VC_RR_PRESETS = ['auto', 'F', 'E', 'D', 'default'] as const;
export const VC_INT8_MODES = ['off', 'auto-precision', 'auto-performance', 'm-int8', 'm-perf', 'l-int8', 'l-perf'] as const;
export const VC_RENDERERS = ['normal', 'native'] as const;
export const VC_PREPARE_MODES = ['full', 'balanced', 'fast'] as const;
export const VC_GAME_LANGUAGES = ['auto', 'en-US', 'fr-FR', 'de-DE', 'it-IT', 'es-ES', 'es-MX', 'pt-BR', 'pt-PT', 'ru-RU', 'pl-PL', 'ko-KR', 'zh-CN', 'zh-TW'] as const;
export const VC_TRIGGER_STRENGTHS = ['strong', 'medium', 'weak', 'off'] as const;
export const VC_LIGHTBAR = ['dynamic', 'off', 'blue', 'red', 'amber', 'magenta', 'white'] as const;
/** Menor stream/card budget aceito (MB). */
export const VC_MIN_BUDGET_MB = 512;

/** Nome próprio de cada idioma do jogo. */
export const VC_LANGUAGE_NAMES: Record<string, string> = {
  'en-US': 'English', 'fr-FR': 'Français', 'de-DE': 'Deutsch', 'it-IT': 'Italiano', 'es-ES': 'Español (España)', 'es-MX': 'Español (México)',
  'pt-BR': 'Português (Brasil)', 'pt-PT': 'Português (Portugal)', 'ru-RU': 'Русский', 'pl-PL': 'Polski', 'ko-KR': '한국어', 'zh-CN': '简体中文', 'zh-TW': '繁體中文',
};

/** Os tamanhos que o "automático" pode escolher (AUTO_SIZES do launcher). */
const AUTO_SIZES = ['3840x2400', '3840x2160', '3440x1440', '2560x1600', '2560x1440', '1920x1200', '1920x1080', '1680x1050', '1664x936', '1280x800', '1280x720'];

/** A resolução automática para o monitor em que o jogo abre (hardware::default_resolution do launcher). */
export function autoResolution(console: string, display: { width: number; height: number } | null): string {
  const x = console === 'series-x';
  if (!display) return x ? '3840x2160' : '1920x1080';
  const cap = x ? 3840 * 2400 : 2560 * 1440;
  let best: { same: boolean; area: number; text: string } | null = null;
  for (const text of AUTO_SIZES) {
    const [w, h] = text.split('x').map(Number);
    if (w > display.width || h > display.height || w * h > cap) continue;
    const same = w * display.height === h * display.width;
    if (!best || (same !== best.same ? same : w * h > best.area)) best = { same, area: w * h, text };
  }
  return best?.text ?? '1280x720';
}

/** Por que este PC não roda o renderer nativo (native::refused do launcher), ou null. */
export function nativeRendererBlock(gpuName: string | null | undefined, windowsBuild: number | null): 'gpu' | 'windows' | null {
  if (/\bRX\s*6\d{3}/i.test(gpuName ?? '')) return 'gpu';
  return windowsBuild && windowsBuild < 26100 ? 'windows' : null;
}
