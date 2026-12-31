/**
 * Aviso de conquista sobre o jogo ("overlay"), no estilo da Steam: janela transparente, sem foco e por cima de
 * tudo, que sobe no canto inferior direito do monitor do jogo com o ícone, o nome e a descrição da conquista.
 *
 * Até a 3.3.2 o som tocava, mas o aviso não aparecia: a janela ficava no nível 'floating', que o Windows põe
 * atrás de um jogo em tela cheia, e ia sempre para o monitor principal. Agora ela usa o nível 'screen-saver'
 * (o mais alto), é trazida para a frente a cada aviso e vai para o monitor onde o jogo abriu.
 *
 * Trazer para a frente uma vez só não bastava: um jogo que volta ao topo logo depois cobria o aviso, e só o som chegava.
 * Enquanto ele está na tela, a janela volta para a frente a cada RAISE_MS.
 *
 * O jogo em tela cheia "exclusiva" de verdade não deixa nenhuma janela por cima; os ports usam tela cheia sem
 * borda (ou o Windows a trata assim), e é nela que o aviso aparece.
 *
 * A detecção continua sendo a de achievement-watch.ts (save, achievements.txt, play.log): o atraso de alguns
 * segundos é aceito em troca de não tocar no jogo. Desligável em Configurações › Jogar (achievementOverlay,
 * padrão ligado); sem o jogo aberto, o aviso só aparece se a janela do VIceStation estiver minimizada (com
 * ela visível, quem avisa é o toast interno).
 */
import { execFile } from 'node:child_process';
import { BrowserWindow, screen, type Display } from 'electron';
import { ACHIEVEMENTS, type AchievementDef } from '../shared/achievements';
import { achievementSvg, TIER_COLORS, tierOf } from '../shared/achievement-glyphs';
import { achievementDescription, achievementName } from '../shared/achievement-texts';
import { achievementImage } from './achievement-images';
import { log } from './logger';

import { mainLocale, T } from './i18n';

export interface OverlayToast {
  id?: string;
  /** Nome da conquista no idioma do VIceStation. */
  name: string;
  /** Descrição no idioma do VIceStation (vazia se não houver). */
  description?: string;
  /** "Conquista desbloqueada" no idioma do VIceStation. */
  subtitle: string;
  gamerscore: number;
  mythic?: boolean;
  /** A imagem da conquista, em data:. */
  image?: string;
}

/** Conquistas recém-desbloqueadas viram avisos do overlay, na ordem em que foram detectadas. */
export function overlayPayloads(result: { newly: string[] }): OverlayToast[] {
  const byId = new Map(ACHIEVEMENTS.map(a => [a.id, a]));
  const locale = mainLocale();
  const out: OverlayToast[] = [];
  for (const id of result.newly) {
    const def: AchievementDef | undefined = byId.get(id);
    if (!def) continue;
    out.push({
      id: def.id,
      name: achievementName(def.id, def.name, locale),
      description: achievementDescription(def.id, def.description, locale),
      subtitle: def.mythic ? T('Conquista Mítica desbloqueada') : T('Conquista desbloqueada'),
      gamerscore: def.gamerscore,
      mythic: !!def.mythic,
    });
  }
  return out;
}

export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export const OVERLAY_HEIGHT = 96;
const MARGIN = 24;

/** Retângulo do aviso: canto inferior direito do monitor, com margem (como a Steam). */
export function overlayRect(area: { x: number; y: number; width: number; height: number }): { x: number; y: number; width: number; height: number } {
  const width = Math.max(240, Math.min(360, area.width - MARGIN * 2));
  return { x: area.x + area.width - width - MARGIN, y: area.y + area.height - OVERLAY_HEIGHT - MARGIN, width, height: OVERLAY_HEIGHT };
}

export const SHOW_MS = 6000;
const RAISE_MS = 250;

/** HTML estático do aviso (sem script nenhum): cartão escuro que sobe, ícone da conquista, nome e descrição. */
export function toastHtml(toast: OverlayToast): string {
  const chip = toast.gamerscore > 0 ? `<span class="g">${toast.gamerscore}G</span>` : '';
  const color = toast.id ? TIER_COLORS[tierOf(toast.id)] : TIER_COLORS.gold;
  const icon = toast.id ? achievementSvg(toast.id, 30) : achievementSvg('', 30);
  const desc = toast.description ? `<div class="desc">${escapeHtml(toast.description)}</div>` : '';
  const out = SHOW_MS - 450;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<style>
  html,body{margin:0;padding:0;background:transparent;overflow:hidden;font-family:"Segoe UI",system-ui,sans-serif}
  .card{display:flex;align-items:center;gap:14px;height:${OVERLAY_HEIGHT}px;box-sizing:border-box;padding:14px 16px 14px 14px;
    background:linear-gradient(180deg,rgba(32,36,44,.96),rgba(16,18,24,.96));border:1px solid rgba(255,255,255,.12);border-radius:8px;color:#fff;
    box-shadow:0 8px 28px rgba(0,0,0,.55);animation:in .35s cubic-bezier(.2,.8,.2,1),out .45s ease-in ${out}ms forwards}
  .card.mythic{border-color:rgba(159,216,255,.55)}
  @keyframes in{from{opacity:0;transform:translateY(${OVERLAY_HEIGHT}px)}to{opacity:1;transform:none}}
  @keyframes out{to{opacity:0;transform:translateY(${OVERLAY_HEIGHT}px)}}
  .icon{flex:0 0 auto;width:60px;height:60px;border-radius:28%;display:grid;place-items:center;color:${color};
    background:radial-gradient(circle at 30% 25%,${color}4d,${color}14 70%);border:1.5px solid ${color}b3}
  .icon.art{width:68px;height:68px;border:0;border-radius:10px;background:none;object-fit:cover}
  .text{min-width:0;flex:1}
  .sub{font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#c7d0dc;font-weight:600}
  .name{font-size:16px;font-weight:600;line-height:1.25;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .desc{font-size:12px;color:#aeb7c2;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .g{align-self:flex-start;flex:0 0 auto;font-size:12px;font-weight:700;color:#0d0d0d;background:#f5d27a;border-radius:999px;padding:2px 8px}
</style></head>
<body><div class="card${toast.mythic ? ' mythic' : ''}" data-testid="overlay-card">
  ${toast.image ? `<img class="icon art" src="${escapeHtml(toast.image)}" alt="">` : `<div class="icon">${icon}</div>`}
  <div class="text"><div class="sub">${escapeHtml(toast.subtitle)}</div><div class="name">${escapeHtml(toast.name)}</div>${desc}</div>
  ${chip}
</div></body></html>`;
}

/** Janela única do overlay, criada sob demanda e reutilizada (carrega um aviso por vez, em fila). */
export class AchievementOverlay {
  private win: BrowserWindow | null = null;
  private queue: OverlayToast[] = [];
  private timer: NodeJS.Timeout | null = null;
  private raise: NodeJS.Timeout | null = null;
  private showing = false;
  /** Monitor do jogo, anotado ao abrir (o escolhido, o do VIceStation ou o principal). */
  private displayId: number | null = null;
  /** Último aviso mostrado (para os testes e o log). */
  lastShown: { toast: OverlayToast; bounds: Electron.Rectangle; alwaysOnTop: boolean } | null = null;

  /** Monitor onde o jogo está; o aviso aparece nele. */
  setDisplay(display: Display | null): void {
    this.displayId = display?.id ?? null;
  }

  private display(): Display {
    return (this.displayId !== null && screen.getAllDisplays().find(d => d.id === this.displayId)) || screen.getPrimaryDisplay();
  }

  /**
   * Cria a janela escondida na abertura do jogo: criar BrowserWindow (processo GPU) no meio da
   * partida é o momento de maior risco de engasgo; pronta antes, o aviso só carrega e mostra.
   */
  prepare(display?: Display | null): void {
    if (display !== undefined) this.setDisplay(display);
    try {
      const win = this.ensureWindow();
      win.setBounds(overlayRect(this.display().bounds));
      void win.loadURL('data:text/html;charset=utf-8,').catch(() => {});
    } catch (error) {
      log('warn', 'Não foi possível preparar o overlay de conquistas:', error);
    }
  }

  show(toasts: OverlayToast[]): void {
    if (!toasts.length) return;
    this.queue.push(...toasts);
    log('info', `Overlay de conquista: ${toasts.length} aviso(s) na fila.`);
    void this.pump();
  }

  private ensureWindow(): BrowserWindow {
    if (this.win && !this.win.isDestroyed()) return this.win;
    const win = new BrowserWindow({
      width: 360,
      height: OVERLAY_HEIGHT,
      frame: false,
      transparent: true,
      resizable: false,
      minimizable: false,
      maximizable: false,
      closable: false,
      focusable: false,
      movable: false,
      skipTaskbar: true,
      hasShadow: false,
      show: false,
      alwaysOnTop: true,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
    });
    win.setAlwaysOnTop(true, 'screen-saver');
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    win.setIgnoreMouseEvents(true);
    win.on('closed', () => {
      this.win = null;
      this.showing = false;
    });
    this.win = win;
    return win;
  }

  private async pump(): Promise<void> {
    if (this.showing) return;
    const toast = this.queue.shift();
    if (!toast) return;
    this.showing = true;
    try {
      // Quase sempre já está no PC; se não estiver, o aviso não espera mais que isto.
      const image = toast.id ? await achievementImage(toast.id, 2500) : null;
      if (image) toast.image = `data:image/png;base64,${image.toString('base64')}`;
      const win = this.ensureWindow();
      const bounds = overlayRect(this.display().bounds);
      win.setBounds(bounds);
      await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(toastHtml(toast))}`);
      if (!win.isDestroyed()) {
        // O jogo pode ter subido para o topo depois que a janela foi criada: reafirma o nível e traz para a frente.
        win.setAlwaysOnTop(true, 'screen-saver');
        win.showInactive();
        win.moveTop();
        if (this.raise) clearInterval(this.raise);
        this.raise = setInterval(() => !win.isDestroyed() && win.isVisible() && win.moveTop(), RAISE_MS);
        this.lastShown = { toast, bounds: win.getBounds(), alwaysOnTop: win.isAlwaysOnTop() };
      }
    } catch (error) {
      log('warn', 'Não foi possível mostrar o overlay de conquista:', error);
    }
    this.timer = setTimeout(() => {
      this.showing = false;
      if (this.raise) clearInterval(this.raise);
      this.raise = null;
      if (this.win && !this.win.isDestroyed()) this.win.hide();
      void this.pump();
    }, SHOW_MS);
  }

  destroy(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (this.raise) clearInterval(this.raise);
    this.raise = null;
    this.queue = [];
    if (this.win && !this.win.isDestroyed()) this.win.destroy();
    this.win = null;
  }
}

/** Há um jogo em tela cheia exclusiva? Só o Windows sabe dizer; sem resposta, vale não. */
export function exclusiveFullscreen(): Promise<boolean> {
  const script = `Add-Type -Namespace V -Name N -MemberDefinition '[DllImport("shell32.dll")] public static extern int SHQueryUserNotificationState(out int s);'; $s = 0; [void][V.N]::SHQueryUserNotificationState([ref]$s); $s`;
  return new Promise(resolve => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')], { windowsHide: true, timeout: 15000 }, (error, stdout) => resolve(!error && stdout.trim() === '3'));
  });
}
