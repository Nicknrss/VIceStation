/**
 * Lê os logs do LARP City ou do VODKA (logs\play.log, logs\play.log.err e o crashes.log da sessão) e
 * junta cada aviso e erro na entrada do catálogo (log-catalog.ts), já traduzida.
 *
 * Linha de log (sem as cores):  2026-12-11T18:13:16Z  WARN larp_hle::modules::gameinput: host pads: …
 * Também conta "Error: …" (o LARP para com essa linha) e as falhas do crashes.log.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { LogFinding, LogReport } from '../shared/types';
import { classifyLogLine, type LogSeverity } from './log-catalog';
import { larpPaths } from './larp';
import { titleDir } from './saves';

const MAX_BYTES = 4 * 1024 * 1024;

function readTail(file: string, bytes = MAX_BYTES): string | null {
  try {
    const st = fs.statSync(file);
    const fd = fs.openSync(file, 'r');
    try {
      const len = Math.min(bytes, st.size);
      const buf = Buffer.alloc(len);
      fs.readSync(fd, buf, 0, len, st.size - len);
      return buf.toString('utf8');
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    return null;
  }
}

const TRACING = /^\S*\s*(WARN|ERROR)\s+([A-Za-z_][\w]*(?:::[\w]+)*):\s+(.*)$/;
const BARE_ERROR = /^(?:Error|error):\s+(.*)$/;

export interface ParsedLine {
  level: 'warn' | 'error';
  module: string | null;
  message: string;
  raw: string;
}

/** As linhas de aviso e erro de um texto de log (sem as cores do terminal). */
export function parseLogLines(text: string): ParsedLine[] {
  const out: ParsedLine[] = [];
  for (const rawLine of text.replace(/\x1b\[[0-9;]*m/g, '').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const m = TRACING.exec(line);
    if (m) {
      out.push({ level: m[1] === 'ERROR' ? 'error' : 'warn', module: m[2], message: m[3], raw: line });
      continue;
    }
    const e = BARE_ERROR.exec(line);
    if (e) out.push({ level: 'error', module: null, message: e[1], raw: line });
  }
  return out;
}

const RANK: Record<LogSeverity, number> = { crash: 0, problem: 1, info: 2 };

/** Agrupa as linhas pelo catálogo: as que podem fechar o jogo primeiro, depois as mais frequentes. */
export function groupLogLines(lines: ParsedLine[]): LogFinding[] {
  const map = new Map<string, LogFinding>();
  for (const l of lines) {
    const entry = classifyLogLine(l.module, l.message);
    let f = map.get(entry.id);
    if (!f) {
      f = { id: entry.id, severity: entry.severity, title: entry.title(), text: entry.text(), count: 0, errors: 0, samples: [] };
      map.set(entry.id, f);
    }
    f.count++;
    if (l.level === 'error') f.errors++;
    const sample = l.module ? `${l.module}: ${l.message}` : l.message;
    if (f.samples.length < 3 && !f.samples.includes(sample)) f.samples.push(sample.slice(0, 400));
  }
  return [...map.values()].sort((a, b) => RANK[a.severity] - RANK[b.severity] || b.errors - a.errors || b.count - a.count);
}

export function scanLarpLogs(larpDir: string): LogReport {
  const p = larpPaths(larpDir);
  const files = [path.join(p.logsDir, 'play.log'), path.join(p.logsDir, 'play.log.err'), path.join(titleDir(larpDir), 'crashes.log')];
  const read: string[] = [];
  let at: number | null = null;
  const lines: ParsedLine[] = [];
  for (const f of files) {
    const text = readTail(f);
    if (text === null) continue;
    read.push(f);
    try {
      const m = fs.statSync(f).mtimeMs;
      if (f !== files[2]) at = Math.max(at ?? 0, m);
    } catch {
      /* sumiu */
    }
    lines.push(...parseLogLines(text));
  }
  return { files: read, at: at ? new Date(at).toISOString() : null, lines: lines.length, findings: groupLogLines(lines) };
}
