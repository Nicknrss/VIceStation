/**
 * Ray tracing num só controle, para qualquer port: cada nível é um conjunto de ajustes do próprio port.
 *
 * Só o VIctory Bogdy tem um "desligado" de verdade (ray_tracing e host_ray_tracing). Nos outros, o nível "off" é
 * o mais leve que o port permite, e a interface o chama de Mínimo.
 */
import { isBogdyNative, settingsByKeyFor, type SettingsPort } from './larp/port-settings';

export type RtLevel = 'off' | 'light' | 'full';
export const RT_LEVELS: RtLevel[] = ['off', 'light', 'full'];

const BOGDY: Record<RtLevel, Record<string, string>> = {
  off: { ray_tracing: 'off', host_ray_tracing: 'off' },
  light: { ray_tracing: 'lite', host_ray_tracing: 'hardware' },
  full: { ray_tracing: 'default', host_ray_tracing: 'default' },
};
/** O motor nativo não tem "lite": o leve é o ray tracing da placa com as sombras no mínimo. */
const DELUXE: Record<RtLevel, Record<string, string>> = {
  off: { ray_tracing: 'off' },
  light: { ray_tracing: 'hardware', rt_directional_shadows: 'medium', rt_local_shadows: 'low' },
  full: { ray_tracing: 'default', rt_directional_shadows: 'default', rt_local_shadows: 'default' },
};
const LARP: Record<RtLevel, Record<string, string>> = {
  off: { bvh_quality: 'low', rt_directional_shadows: 'low', rt_local_shadows: 'low', rt_lod_light_shadows: 'off', rt_dynamic_shadows: 'off', rt_ultra: 'off' },
  light: { bvh_quality: 'default', rt_directional_shadows: 'medium', rt_local_shadows: 'low', rt_lod_light_shadows: 'off', rt_dynamic_shadows: 'default', rt_ultra: 'default' },
  full: { bvh_quality: 'default', rt_directional_shadows: 'default', rt_local_shadows: 'default', rt_lod_light_shadows: 'default', rt_dynamic_shadows: 'default', rt_ultra: 'default' },
};

/** O port desliga o ray tracing por completo? */
export const rtTurnsOff = (port: SettingsPort): boolean => port === 'bogdy' || isBogdyNative(port);

/** Os ajustes que o nível grava ("default" tira a chave), só com as opções que o port tem. */
export function rtPatch(port: SettingsPort, level: RtLevel): Record<string, string> {
  const defs = settingsByKeyFor(port);
  return Object.fromEntries(Object.entries((port === 'bogdy' ? BOGDY : isBogdyNative(port) ? DELUXE : LARP)[level]).filter(([k]) => defs[k]));
}

/** O nível que os ajustes gravados formam; null quando foram mudados um a um. */
export function rtLevel(port: SettingsPort, values: Record<string, string>): RtLevel | null {
  const now = (k: string) => {
    const v = values[k] ?? 'default';
    // Nestes dois, o padrão do port já é o desligado ou o completo.
    if (k === 'rt_ultra' && v === 'default') return 'off';
    if (isBogdyNative(port)) return k === 'ray_tracing' && (v === 'hardware' || v === 'software') ? 'default' : v;
    if ((k === 'ray_tracing' && v === 'full') || (k === 'host_ray_tracing' && v === 'hardware')) return 'default';
    return v;
  };
  const want = (k: string, v: string) => (k === 'rt_ultra' && v === 'default' ? 'off' : isBogdyNative(port) && k === 'ray_tracing' && v === 'hardware' ? 'default' : k === 'host_ray_tracing' && v === 'hardware' ? 'default' : v);
  return RT_LEVELS.find(level => Object.entries(rtPatch(port, level)).every(([k, v]) => now(k) === want(k, v))) ?? null;
}

/** Ray tracing no nível mais leve e sem geração de quadros: para saber se um fechamento vem dos gráficos. */
export function safePatch(port: SettingsPort): Record<string, string> {
  return { ...rtPatch(port, 'off'), ...(settingsByKeyFor(port).frame_generation ? { frame_generation: 'off' } : {}) };
}

export const applied = (values: Record<string, string>, patch: Record<string, string>): boolean => Object.entries(patch).every(([k, v]) => (values[k] ?? 'default') === v);
