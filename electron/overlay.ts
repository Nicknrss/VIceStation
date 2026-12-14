/**
 * Aviso de conquista sobre o jogo ("overlay"): janela transparente, sempre por cima e sem foco,
 * que mostra a conquista recém-desbloqueada no canto superior direito da tela — mesmo com o
 * VIceStation minimizado durante a partida (o toast interno do app não aparece nesse momento).
 *
 * A detecção continua sendo a de achievement-watch.ts (play.log/achievements.txt, varredura a
 * cada poucos segundos): o atraso de alguns segundos é aceito em troca de não tocar no jogo.
 * Desligável em Configurações › Jogar (achievementOverlay, padrão ligado); sem o jogo aberto,
 * o aviso só aparece se a janela do VIceStation estiver minimizada — com ela visível, quem avisa
 * é o toast interno.
 */
import { BrowserWindow, screen } from 'electron';
import { ACHIEVEMENTS, type AchievementDef } from '../shared/achievements';
import { log } from './logger';

import { T } from './i18n';

export interface OverlayToast {
  /** Nome da conquista (original em inglês, como na lista pública). */
  name: string;
  /** "Conquista desbloqueada" no idioma do VIceStation. */
  subtitle: string;
  gamerscore: number;
}

/** Conquistas recém-desbloqueadas viram avisos do overlay, na ordem em que foram detectadas. */
export function overlayPayloads(result: { newly: string[] }): OverlayToast[] {
  const byId = new Map(ACHIEVEMENTS.map(a => [a.id, a]));
  const subtitle = T('Conquista desbloqueada');
  const out: OverlayToast[] = [];
  for (const id of result.newly) {
    const def: AchievementDef | undefined = byId.get(id);
    if (!def) continue;
    out.push({ name: def.name, subtitle, gamerscore: def.gamerscore });
  }
  return out;
}

export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Retângulo do aviso: canto superior direito da área útil do monitor, com margem. */
export function overlayRect(area: { x: number; y: number; width: number; height: number }): { x: number; y: number; width: number; height: number } {
  const margin = 14;
  const width = Math.max(240, Math.min(380, area.width - margin * 2));
  return { x: area.x + area.width - width - margin, y: area.y + margin, width, height: 104 };
}

/** HTML estático do aviso (sem script nenhum): cartão escuro, troféu e nome da conquista. */
export function toastHtml(toast: OverlayToast): string {
  const chip = toast.gamerscore > 0 ? `<span class="g">${toast.gamerscore}G</span>` : '';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<style>
  html,body{margin:0;padding:0;background:transparent;overflow:hidden;font-family:"Segoe UI",system-ui,sans-serif}
  .card{display:flex;align-items:center;gap:12px;height:104px;box-sizing:border-box;padding:14px 18px 14px 14px;
    background:rgba(14,14,18,.92);border:1px solid rgba(255,255,255,.16);border-radius:14px;color:#fff;
    box-shadow:0 10px 34px rgba(0,0,0,.5);animation:in .28s ease-out}
  @keyframes in{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:none}}
  .icon{flex:0 0 auto;width:52px;height:52px;border-radius:50%;display:flex;align-items:center;justify-content:center;
    background:linear-gradient(135deg,#107c10,#9bf00b)}
  .icon svg{width:26px;height:26px;fill:#fff}
  .sub{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#9bf00b;font-weight:600}
  .name{font-size:17px;font-weight:600;line-height:1.2;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .g{margin-left:auto;flex:0 0 auto;font-size:13px;font-weight:700;color:#0d0d0d;background:#f5d27a;border-radius:999px;padding:3px 9px}
</style></head>
<body><div class="card">
  <div class="icon"><svg viewBox="0 0 24 24"><path d="M12 2.5l2.95 6.36 6.95.75-5.2 4.66 1.5 6.83L12 17.77l-6.2 3.33 1.5-6.83L2.1 9.61l6.95-.75z"/></svg></div>
  <div><div class="sub">${escapeHtml(toast.subtitle)}</div><div class="name">${escapeHtml(toast.name)}</div></div>
  ${chip}
</div></body></html>`;
}

const SHOW_MS = 4500;

/** Janela única do overlay, criada sob demanda e reutilizada (carrega um toast por vez, em fila). */
export class AchievementOverlay {
  private win: BrowserWindow | null = null;
  private queue: OverlayToast[] = [];
  private timer: NodeJS.Timeout | null = null;
  private showing = false;

  /**
   * Cria a janela escondida na abertura do jogo: criar BrowserWindow (processo GPU) no meio da
   * partida é o momento de maior risco de engasgo; pronta antes, o toast só carrega e mostra.
   */
  prepare(): void {
    try {
      const win = this.ensureWindow();
      win.setBounds(overlayRect(screen.getPrimaryDisplay().workArea));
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
      width: 380,
      height: 104,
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
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
    });
    win.setAlwaysOnTop(true, 'floating');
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
      const win = this.ensureWindow();
      const display = screen.getPrimaryDisplay();
      win.setBounds(overlayRect(display.workArea));
      await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(toastHtml(toast))}`);
      if (!win.isDestroyed()) win.showInactive();
    } catch (error) {
      log('warn', 'Não foi possível mostrar o overlay de conquista:', error);
    }
    this.timer = setTimeout(() => {
      this.showing = false;
      if (this.win && !this.win.isDestroyed()) this.win.hide();
      void this.pump();
    }, SHOW_MS);
  }

  destroy(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.queue = [];
    if (this.win && !this.win.isDestroyed()) this.win.destroy();
    this.win = null;
  }
}
