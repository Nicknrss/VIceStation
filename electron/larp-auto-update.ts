/**
 * Atualização automática do LARP City.
 *
 * Ao abrir o VIceStation (e a cada 6 horas), procura uma versão FULL mais nova para o fabricante da
 * build instalada e a instala na própria pasta da instalação atual, com os saves e as opções. Passa
 * pelas mesmas verificações da instalação manual (SHA-256, BUILD.txt); a versão anterior vira uma
 * cópia leve em "Larp backups" (larp-backups.ts). Com o jogo aberto, espera ele fechar.
 *
 * Desde a 1.5.0, com "perguntar antes" (padrão), só avisa ('available') e a interface pergunta se quer
 * atualizar; o "Atualizar" chama approveAndRun(), que instala aquela versão. Sem perguntar, instala
 * sozinho se autoUpdateLarp estiver ligado, como antes.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { InstallProgress, LarpAutoUpdateState, LarpVariant } from '../shared/types';
import { compareVersions, pickFull } from '../shared/versions';
import { inspectLarp } from './larp';
import { installLarp, isInstalling } from './larp-install';
import { fetchReleases } from './larp-releases';
import { log } from './logger';

import { T } from './i18n';
export interface AutoUpdateDeps {
  settings(): { larpDir: string | null; autoUpdateLarp: boolean; askBeforeUpdate: boolean; includePrereleases: boolean };
  releasesCache: string;
  detectedVendor(): LarpVariant | null;
  gameRunning(): Promise<boolean>;
  onInstalled(larpDir: string): void;
  onState(s: LarpAutoUpdateState): void;
  onProgress(p: InstallProgress): void;
}

let state: LarpAutoUpdateState = { status: 'idle', version: null, message: null, at: null };
let busy = false;
/** Versão que o usuário aceitou instalar pelo aviso. */
let approved: string | null = null;

export function getAutoUpdateState(): LarpAutoUpdateState {
  return state;
}

function set(deps: AutoUpdateDeps, next: Partial<LarpAutoUpdateState>) {
  state = { ...state, ...next, at: new Date().toISOString() };
  deps.onState(state);
}

/** Uma rodada: procura e, se houver versão nova, instala. Devolve o estado final. */
export async function runAutoUpdate(deps: AutoUpdateDeps): Promise<LarpAutoUpdateState> {
  const s = deps.settings();
  if (!s.larpDir || busy || isInstalling()) return state;
  if (!fs.existsSync(path.join(s.larpDir, 'BUILD.txt'))) return state;
  busy = true;
  try {
    set(deps, { status: 'checking', message: null });
    const info = await inspectLarp(s.larpDir, deps.detectedVendor());
    const installed = info.build?.version;
    const vendor = info.build?.vendor;
    if (!installed || !vendor || info.build?.kind !== 'FULL') {
      set(deps, { status: 'idle', message: null });
      return state;
    }
    const releases = await fetchReleases(deps.releasesCache);
    // Sem internet, o cache pode estar velho: não instala nada a partir dele.
    if (releases.error) {
      set(deps, { status: 'error', message: T('Não foi possível consultar o GitHub: {v0}', { v0: releases.error }) });
      return state;
    }
    const pick = pickFull(releases.releases, vendor, s.includePrereleases);
    if (!pick || compareVersions(pick.release.tag, installed) <= 0) {
      set(deps, { status: 'up-to-date', version: null, message: null });
      return state;
    }
    // Perguntando antes (ou com a atualização automática desligada): só avisa; instala depois do "Atualizar".
    const allowed = approved === pick.release.tag || (s.autoUpdateLarp && !s.askBeforeUpdate);
    if (!allowed) {
      set(deps, { status: 'available', version: pick.release.tag, message: null });
      return state;
    }
    if (await deps.gameRunning()) {
      set(deps, { status: 'waiting-game', version: pick.release.tag, message: null });
      return state;
    }
    log('info', `Atualização automática do LARP: ${installed} → ${pick.release.tag} em ${s.larpDir}`);
    set(deps, { status: 'installing', version: pick.release.tag, message: null });
    const result = await installLarp({
      asset: pick.asset,
      version: pick.release.tag,
      parentDir: path.dirname(s.larpDir),
      targetDir: s.larpDir,
      migrateFrom: s.larpDir,
      detectedVendor: deps.detectedVendor(),
      onProgress: deps.onProgress,
    });
    approved = null;
    if (result.ok && result.larpDir) {
      deps.onInstalled(result.larpDir);
      set(deps, { status: 'done', message: result.message });
    } else {
      set(deps, { status: 'error', message: result.message });
    }
    return state;
  } catch (error) {
    log('error', 'Atualização automática do LARP falhou:', error);
    set(deps, { status: 'error', message: error instanceof Error ? error.message : String(error) });
    return state;
  } finally {
    busy = false;
  }
}

/** O usuário aceitou a versão anunciada: instala agora, ou quando o jogo fechar. */
export async function approveAndRun(deps: AutoUpdateDeps): Promise<LarpAutoUpdateState> {
  if (state.status !== 'available' || !state.version) return state;
  approved = state.version;
  return runAutoUpdate(deps);
}

/** Apenas para testes. */
export function resetAutoUpdateState(): void {
  state = { status: 'idle', version: null, message: null, at: null };
  busy = false;
  approved = null;
}
