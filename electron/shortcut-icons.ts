/**
 * Atalhos do próprio usuário para o VIceStation (barra de tarefas e menu Iniciar dele): o instalador não mexe neles, e o
 * Windows mostraria a arte antiga guardada na memória de ícones. Só troca o ícone, e só nos que abrem este programa.
 */
import { shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { log } from './logger';

/** O mesmo arquivo de assets/installer.nsh. Muda de nome a cada arte nova. */
export const APP_ICON = 'vicestation-2.ico';

export function refreshShortcutIcons(appData: string, exe: string, icon: string): number {
  let changed = 0;
  if (!fs.existsSync(icon)) return 0;
  for (const dir of ['Microsoft\\Internet Explorer\\Quick Launch\\User Pinned\\TaskBar', 'Microsoft\\Windows\\Start Menu\\Programs']) {
    const folder = path.join(appData, dir);
    let names: string[] = [];
    try {
      names = fs.readdirSync(folder).filter(n => /^VIceStation.*\.lnk$/i.test(n));
    } catch {
      /* sem a pasta */
    }
    for (const name of names) {
      const file = path.join(folder, name);
      try {
        const link = shell.readShortcutLink(file);
        if (path.resolve(link.target).toLowerCase() !== path.resolve(exe).toLowerCase() || link.icon?.toLowerCase() === icon.toLowerCase()) continue;
        if (shell.writeShortcutLink(file, 'update', { target: link.target, icon, iconIndex: 0 })) changed++;
      } catch (error) {
        log('warn', `Ícone do atalho não atualizado (${name}):`, error);
      }
    }
  }
  if (changed) log('info', `Ícone atualizado em ${changed} atalho(s).`);
  return changed;
}
