/**
 * Log de diagnóstico em arquivo: %APPDATA%/vice-station/logs/vice-station.log.
 * Rotação simples: ao passar de 1 MB o arquivo atual vira vice-station.1.log.
 */
import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';

const MAX_BYTES = 1024 * 1024;
let logFile = '';

export type LogLevel = 'info' | 'warn' | 'error';

export function initLogger(): string {
  const dir = path.join(app.getPath('userData'), 'logs');
  fs.mkdirSync(dir, { recursive: true });
  logFile = path.join(dir, 'vice-station.log');
  try {
    if (fs.existsSync(logFile) && fs.statSync(logFile).size > MAX_BYTES) {
      fs.renameSync(logFile, path.join(dir, 'vice-station.1.log'));
    }
  } catch {
    /* rotação é opcional: se falhar, continuamos anexando ao arquivo atual */
  }
  return logFile;
}

export function getLogFile(): string {
  return logFile;
}

function format(value: unknown): string {
  if (value instanceof Error) return `${value.message}\n${value.stack ?? ''}`;
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

export function log(level: LogLevel, ...parts: unknown[]): void {
  const line = `${new Date().toISOString()} [${level.toUpperCase()}] ${parts.map(format).join(' ')}\n`;
  if (level === 'error') console.error(line.trimEnd());
  else console.log(line.trimEnd());
  if (!logFile) return;
  try {
    fs.appendFileSync(logFile, line, 'utf8');
  } catch {
    /* sem log em arquivo não há onde registrar a falha; o console já recebeu a linha */
  }
}

export function readTail(lines: number): string {
  if (!logFile || !fs.existsSync(logFile)) return '';
  const content = fs.readFileSync(logFile, 'utf8');
  const all = content.split(/\r?\n/).filter(Boolean);
  return all.slice(-Math.max(1, Math.min(lines, 2000))).join('\n');
}
