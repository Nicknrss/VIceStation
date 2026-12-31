import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameSettingsInfo } from '../../shared/types';
import { PORT_NAMES, type LarpPort } from '../../shared/types';
import { settingsByKeyFor } from '../../shared/larp/port-settings';
import { rtLevel, rtPatch, RT_LEVELS, rtTurnsOff, type RtLevel } from '../../shared/raytracing';
import { api, errorMessage } from '../api';
import { choiceLabel, settingAbout, settingLabel } from '../i18n/larpSettings';
import { useApp } from '../state/AppContext';
import { useGameStatus } from '../state/useGame';

/** O que mais muda a imagem e o desempenho; cada port mostra só os que tem. */
const QUICK_KEYS = ['picture_mode', 'upscaler', 'upscaler_mode', 'frame_generation', 'display_mode', 'borderless', 'resolution', 'frame_rate', 'vsync'];

/**
 * Meu jogo › Ajustes rápidos: ray tracing e os ajustes principais do port instalado, gravados na hora no arquivo
 * dele. É o que antes só dava para mudar no launcher de cada port ou no F10.
 */
export function QuickSettings({ port, onOpenAll }: { port: LarpPort; onOpenAll(): void }) {
  const { t, settings, locale } = useApp();
  const running = !!useGameStatus()?.running;
  const [info, setInfo] = useState<GameSettingsInfo | null>(null);
  // O valor muda na hora e a lista não é travada ao gravar: travada, ela perderia o foco do teclado e do controle.
  const last = useRef(0);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const refresh = useCallback(async () => {
    try {
      setInfo(await api.getGameSettings());
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    }
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh, settings.larpDir, running]);
  useEffect(() => api.onLarpFilesChanged(files => void (files.includes('settings.ini') && refresh())), [refresh]);

  async function save(patch: Record<string, string>) {
    const mine = ++last.current;
    setInfo(cur => cur && { ...cur, values: { ...cur.values, ...patch } });
    setMsg(null);
    try {
      const r = await api.setGameSettings(patch);
      if (mine !== last.current) return;
      if (r.ok && r.data) {
        setInfo(r.data);
        setMsg({ ok: true, text: t('ctlSaved') });
      } else {
        await refresh();
        setMsg({ ok: false, text: r.error ?? '' });
      }
    } catch (e) {
      await refresh();
      setMsg({ ok: false, text: errorMessage(e) });
    }
  }

  if (!info) return msg ? <div className="inline-result error">{msg.text}</div> : null;
  const defs = settingsByKeyFor(info.port);
  const level = rtLevel(info.port, info.values);
  const lowest = t(rtTurnsOff(info.port) ? 'ctlOff' : 'rtOff');
  const name = (l: RtLevel) => (l === 'off' ? lowest : t(l === 'light' ? 'rtLight' : 'rtFull'));
  const disabled = running;
  return (
    <article className="settings-card" data-testid="quick-settings">
      <h2>{t('quickTitle')}</h2>
      <p className="muted-note">{t('quickText', { port: PORT_NAMES[port] })}</p>
      {running && <div className="inline-result error">{t('gameRunningBlock')}</div>}
      {msg && (
        <div className={`inline-result ${msg.ok ? 'ok' : 'error'}`} data-testid="quick-result">
          {msg.text}
        </div>
      )}
      <div className="gs-list">
        <div className="gs-row quick-rt">
          <div className="gs-text">
            <strong id="quick-rt-label">{t('quickRt')}</strong>
            <small>{t('quickRtHint', { port: PORT_NAMES[port], level: lowest })}</small>
          </div>
          <div className="quick-levels" role="radiogroup" aria-labelledby="quick-rt-label" data-testid="quick-rt" data-level={level ?? 'custom'}>
            {RT_LEVELS.map(l => (
              <button key={l} type="button" role="radio" aria-checked={level === l} className={`button ${level === l ? 'primary' : 'secondary'}`} disabled={disabled} onClick={() => void save(rtPatch(info.port, l))} data-testid={`quick-rt-${l}`}>
                {name(l)}
              </button>
            ))}
            {level === null && <small className="muted-note">{t('rtCustom')}</small>}
          </div>
        </div>
        {QUICK_KEYS.filter(k => defs[k]).map(k => {
          const value = info.values[k] ?? 'default';
          const by = info.overriddenBy[k];
          const choices = ['default', ...defs[k].choices.filter(c => c !== 'default')];
          if (!choices.includes(value)) choices.push(value);
          return (
            <div className="gs-row" key={k}>
              <div className="gs-text">
                <strong>{settingLabel(k, locale)}</strong>
                <small>{by ? t('gsOverridden', { by }) : settingAbout(k, locale)}</small>
              </div>
              <select className="select-control" value={value} disabled={disabled || !!by} aria-label={settingLabel(k, locale)} onChange={e => void save({ [k]: e.target.value })} data-testid={`quick-${k}`}>
                {choices.map(c => (
                  <option key={c} value={c}>
                    {c === 'default' ? t('gsDefault') : choiceLabel(k, c, locale)}
                  </option>
                ))}
              </select>
            </div>
          );
        })}
      </div>
      <div className="button-row">
        <button className="button secondary" onClick={onOpenAll} data-testid="quick-all">
          {t('quickAll')}
        </button>
      </div>
    </article>
  );
}
