/** "O que está acontecendo?": para cada sintoma, as correções que o VIceStation aplica sozinho, da mais leve à mais pesada. */
import type { DiagnosisAction, SymptomHelp } from '../shared/types';
import { clearCacheAction, reinstallAction, rtOffAction, safeAction, seriesSAction, viceMenuOffAction, zipLogsAction } from './diagnose';
import type { Profile } from '../shared/types';
import type { SettingsPort } from '../shared/larp/port-settings';
import { T } from './i18n';

export interface SymptomContext {
  port: SettingsPort;
  values: Record<string, string>;
  profile: Profile | null;
  viceMenu: boolean;
  /** Notebook com placa integrada e dedicada; null = não se aplica. */
  gpuHighPerformance: boolean | null;
}

export function symptomHelp(ctx: SymptomContext): SymptomHelp[] {
  // Nenhuma destas correções existe no CNF, que só se ajusta no menu dele.
  if (ctx.port === 'cnf') return [];
  const rt = rtOffAction(ctx.port, ctx.values);
  const safe = safeAction(ctx.port, ctx.values);
  const seriesS = seriesSAction(ctx.profile);
  const gpu: DiagnosisAction[] =
    ctx.gpuHighPerformance === null
      ? []
      : [{ id: 'gpu-high-performance', label: T('Usar a GPU de alto desempenho'), description: T('Grava a preferência do Windows para o larp.exe.'), done: ctx.gpuHighPerformance }];
  const resolution: DiagnosisAction = {
    id: 'reset-resolution',
    label: T('Voltar a resolução para o padrão'),
    description: T('Grava resolution = default no settings.ini.'),
    done: (ctx.values.resolution ?? 'default') === 'default',
  };
  return [
    { id: 'closes', title: T('O jogo fecha sozinho'), actions: [rt, safe, seriesS, viceMenuOffAction(ctx.viceMenu), clearCacheAction(), zipLogsAction()] },
    { id: 'wont-open', title: T('O jogo não abre'), actions: [...gpu, resolution, viceMenuOffAction(ctx.viceMenu), clearCacheAction(), reinstallAction(), zipLogsAction()] },
    { id: 'slow', title: T('Está lento ou engasgando'), actions: [...gpu, rt, seriesS] },
    { id: 'picture', title: T('A imagem está com defeito'), actions: [rt, safe, resolution, clearCacheAction()] },
  ];
}
