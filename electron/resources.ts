import { app } from 'electron';
import path from 'node:path';

/**
 * Pasta de um recurso que vai fora do app.asar (extraResources no package.json): executáveis e o pacote
 * do mapa. No app instalado fica em resources\<nome>; rodando do código, em assets\<nome>.
 */
export function resourceDir(name: string): string {
  return app.isPackaged ? path.join(process.resourcesPath, name) : path.join(__dirname, '..', '..', 'assets', name);
}
