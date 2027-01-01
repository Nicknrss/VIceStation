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
import { isImportOnly, isUniversalPort, type InstallProgress, type LarpAutoUpdateState, type LarpVariant } from '../shared/types';
import { compareVersions, coreVersion, pickFull, releaseMode } from '../shared/versions';
import { inspectLarp, installedBuild } from './larp';
import { installLarp, isInstalling } from './larp-install';
import { fetchReleases } from './larp-releases';
import { log } from './logger';

import { T } from './i18n';
export interface AutoUpdateDeps {
  settings(): { larpDir: string | null; autoUpdateLarp: boolean; askBeforeUpdate: boolean; includePrereleases: boolean; larpHoldVersion?: string | null };
  releasesCache: string;
  detectedVendor(): LarpVariant | null;
  gameRunning(): Promise<boolean>;
  /** Antes de trocar a versão da pasta. */
  beforeInstall?(larpDir: string, version: string | null): void;
  /** `updatedTo`: a versão nova, quando foi uma atualização (não na reinstalação). */
  onInstalled(larpDir: string, updatedTo?: string): void;
  onState(s: LarpAutoUpdateState): void;
  /** Marca da placa principal: decide quais componentes de terceiros o port baixa. */
  cardVendor?(): string | null;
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
    // Clancy, VIctory Bogdy e os outros de pacote único, sem fabricante no BUILD.txt; vale a placa detectada só para escolher o pacote.
    const vendor = info.build?.vendor ?? (isUniversalPort(info.build?.port) ? (deps.detectedVendor() ?? 'NVIDIA') : null);
    if (!installed || !vendor || info.build?.kind !== 'FULL') {
      set(deps, { status: 'idle', message: null });
      return state;
    }
    if (isImportOnly(info.build?.port)) {
      set(deps, { status: 'idle', version: null, message: null });
      return state;
    }
    const releases = await fetchReleases(deps.releasesCache);
    // Sem internet, o cache pode estar velho: não instala nada a partir dele.
    if (releases.error) {
      set(deps, { status: 'error', message: T('Não foi possível consultar o GitHub: {v0}', { v0: releases.error }) });
      return state;
    }
    // Cada port se atualiza com as releases dele (LARP City ou VODKA).
    const port = info.build?.port ?? 'larpcity';
    const pick = pickFull(releases.releases, vendor, s.includePrereleases, port, info.build?.mode);
    if (!pick || compareVersions(pick.release.tag, installed) <= 0) {
      set(deps, { status: 'up-to-date', version: null, message: null });
      return state;
    }
    // Versão anterior escolhida pelo usuário: nada de aviso nem instalação até ele liberar em Atualizações.
    if (s.larpHoldVersion && coreVersion(s.larpHoldVersion) === coreVersion(installed)) {
      set(deps, { status: 'held', version: pick.release.tag, message: null });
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
    log('info', `Atualização automática do ${installedBuild(s.larpDir).name}: ${installed} → ${pick.release.tag} em ${s.larpDir}`);
    set(deps, { status: 'installing', kind: 'update', version: pick.release.tag, message: null });
    deps.beforeInstall?.(s.larpDir, installed);
    const result = await installLarp({
      asset: pick.asset,
      version: pick.release.tag,
      parentDir: path.dirname(s.larpDir),
      mode: releaseMode(pick.release),
      targetDir: s.larpDir,
      migrateFrom: s.larpDir,
      detectedVendor: deps.detectedVendor(),
      nvidia: deps.cardVendor?.() === undefined ? undefined : deps.cardVendor() === 'NVIDIA',
      cardVendor: deps.cardVendor?.(),
      onProgress: deps.onProgress,
    });
    approved = null;
    if (result.ok && result.larpDir) {
      deps.onInstalled(result.larpDir, pick.release.tag);
      set(deps, { status: 'done', message: result.message });
    } else {
      set(deps, { status: 'error', message: result.message });
    }
    return state;
  } catch (error) {
    log('error', `Atualização automática do ${installedBuild(deps.settings().larpDir).name} falhou:`, error);
    set(deps, { status: 'error', message: error instanceof Error ? error.message : String(error) });
    return state;
  } finally {
    busy = false;
  }
}

/**
 * Reinstalação limpa (Diagnóstico, código 0x80000003): baixa de novo a build FULL da versão instalada
 * (ou a mais recente, se ela não estiver mais publicada) na mesma pasta, trazendo só os saves.
 * Opções, controles, ajustes do F10 e o cache de shaders voltam ao padrão. A versão atual vira uma cópia
 * em "Larp backups"; a data\ antiga fica em "(vX anterior)" porque não vem inteira (nada de saves é apagado).
 */
export async function runCleanReinstall(deps: AutoUpdateDeps): Promise<LarpAutoUpdateState> {
  const s = deps.settings();
  if (!s.larpDir || !fs.existsSync(path.join(s.larpDir, 'BUILD.txt'))) throw new Error(T('Nenhuma instalação do {port} configurada.'));
  if (busy || isInstalling()) throw new Error(T('Já existe uma instalação em andamento.'));
  if (await deps.gameRunning()) throw new Error(T('Feche o jogo antes: os saves podem estar sendo gravados.'));
  const info = await inspectLarp(s.larpDir, deps.detectedVendor());
  const vendor = info.build?.vendor ?? deps.detectedVendor();
  if (!vendor) throw new Error(T('Não foi possível saber o fabricante da build instalada.'));
  const releases = await fetchReleases(deps.releasesCache);
  if (releases.error && !releases.releases.length) throw new Error(T('Não foi possível consultar o GitHub: {v0}', { v0: releases.error }));
  const installed = info.build?.version ? coreVersion(info.build.version) : null;
  const port = info.build?.port ?? 'larpcity';
  const same = installed
    ? releases.releases
        .filter(r => (r.port ?? 'larpcity') === port && coreVersion(r.tag) === installed && (!info.build?.mode || !releaseMode(r) || releaseMode(r) === info.build.mode))
        .map(r => ({ release: r, asset: r.assets.find(a => a.kind === 'FULL' && (a.universal || a.variant === vendor)) }))
        .find(x => x.asset)
    : undefined;
  const pick = same?.asset ? { release: same.release, asset: same.asset } : pickFull(releases.releases, vendor, s.includePrereleases, port, info.build?.mode);
  if (!pick) throw new Error(T('Nenhuma build FULL do {port} para {v0} foi encontrada.', { v0: vendor }));
  busy = true;
  const larpDir = s.larpDir;
  const buildName = installedBuild(larpDir).name;
  log('info', `Reinstalação limpa do ${buildName} (só saves): ${pick.release.tag} em ${larpDir}`);
  set(deps, { status: 'installing', kind: 'reinstall', version: pick.release.tag, message: null });
  void (async () => {
    try {
      const result = await installLarp({
        asset: pick.asset,
        version: pick.release.tag,
        parentDir: path.dirname(larpDir),
        mode: releaseMode(pick.release),
        targetDir: larpDir,
        migrateFrom: larpDir,
        migrateMode: 'saves-only',
        detectedVendor: deps.detectedVendor(),
        nvidia: deps.cardVendor?.() === undefined ? undefined : deps.cardVendor() === 'NVIDIA',
        cardVendor: deps.cardVendor?.(),
        onProgress: deps.onProgress,
      });
      if (result.ok && result.larpDir) {
        deps.onInstalled(result.larpDir);
        set(deps, { status: 'done', message: result.message });
      } else {
        set(deps, { status: 'error', message: result.message });
      }
    } catch (error) {
      log('error', `Reinstalação limpa do ${buildName} falhou:`, error);
      set(deps, { status: 'error', message: error instanceof Error ? error.message : String(error) });
    } finally {
      busy = false;
    }
  })();
  return state;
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
