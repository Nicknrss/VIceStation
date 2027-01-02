import { useCallback, useEffect, useState } from 'react';
import { INPUT_MODES, PORT_NAMES, type ControlsInfo, type ControlsPatch } from '../../../shared/types';
import { vodkaActionGroups, vodkaActionLabel } from '../../../shared/vodka/controls';
import type { StringKey } from '../../i18n';
import { api, errorMessage } from '../../api';
import { GamepadTester } from '../../components/GamepadTester';
import { SelfManaged } from '../../components/SelfManaged';
import { ACTION_GROUPS, actionAbout, actionGroupTitle, actionLabel, keyFromEvent, keyFromMouse, prettyKeys } from '../../i18n/larpControls';
import { useApp } from '../../state/AppContext';
import { useGameStatus } from '../../state/useGame';
import { askConfirm } from '../../components/ConfirmDialog';

type Choice = [value: string, label: StringKey];
type Tab = 'general' | 'keys' | 'dualsense' | 'tester';
const TAB_KEY = 'vice:controls-tab';

const MODE: Choice[] = [
  ['auto', 'ctlAuto'],
  ['mnk', 'ctlModeMnk'],
  ['pad', 'ctlModePad'],
];
const PROMPTS: Choice[] = [
  ['auto', 'ctlAuto'],
  ['xbox', 'ctlPromptsXbox'],
  ['playstation', 'ctlPromptsPs'],
  ['keys', 'ctlPromptsKeys'],
];
const TABS: { id: Tab; label: StringKey | null }[] = [
  { id: 'general', label: 'ctlTabGeneral' },
  { id: 'keys', label: 'ctlKeysTitle' },
  { id: 'dualsense', label: null },
  { id: 'tester', label: 'ctlTester' },
];
const ON_OFF: Choice[] = [
  ['1', 'ctlOn'],
  ['0', 'ctlOff'],
];
/** A lista com o valor do arquivo, se ele não estiver nela (editado à mão ou no jogo). */
const withCurrent = (value: string | undefined, list: string[]) => [...new Set([value, ...list].filter((v): v is string => !!v))].sort((a, b) => Number(a) - Number(b));
const ON_OFF_AUTO: Choice[] = [
  ['auto', 'ctlAuto'],
  ['1', 'ctlOn'],
  ['0', 'ctlOff'],
];

/**
 * Controles dos três ports, como o F10 → Controles os grava: modo teclado/controle, ícones dos
 * botões, mouse, teclas do teclado e mouse, DualSense e um teste do controle.
 * O LARP City guarda em controls.ini + menu_style.ini; o Vodka Continued, em bindings.ini
 * (na pasta do jogo) + menu_style.ini — a tela é a mesma, quem muda é o arquivo gravado.
 */
export function ControlsPage() {
  return <ControlsEditor />;
}

/** Controle ou mouse: uma escolha só, para o port em uso e os que vierem. */
function InputModeCard() {
  const { t, settings, update } = useApp();
  return (
    <article className="settings-card" data-testid="input-mode">
      <h2>{t('inputTitle')}</h2>
      <p className="muted-note">{t('inputText')}</p>
      <div className="larp-answers" role="radiogroup" aria-label={t('inputTitle')}>
        {INPUT_MODES.map(m => (
          <button key={m} type="button" role="radio" aria-checked={settings.inputMode === m} className={`larp-answer port-option${settings.inputMode === m ? ' active' : ''}`} onClick={() => void update({ inputMode: m })} data-testid={`input-${m}`}>
            <strong>{t(m === 'auto' ? 'inputAuto' : m === 'pad' ? 'inputPad' : 'inputPort')}</strong>
            <span>{t(m === 'auto' ? 'inputAutoHint' : m === 'pad' ? 'inputPadHint' : 'inputPortHint')}</span>
          </button>
        ))}
      </div>
      <p className="muted-note">{t('inputWhere')}</p>
    </article>
  );
}

function ControlsEditor() {
  const { t, settings, locale } = useApp();
  const status = useGameStatus();
  const running = !!status?.running;
  const [info, setInfo] = useState<ControlsInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [capture, setCapture] = useState<{ key: string; append: boolean } | null>(null);
  // Uma aba por vez (menos rolagem); a última aberta volta ao reabrir a página.
  const [tab, setTabState] = useState<Tab>(() => (sessionStorage.getItem(TAB_KEY) as Tab | null) ?? 'general');
  const setTab = (next: Tab) => {
    sessionStorage.setItem(TAB_KEY, next);
    setTabState(next);
  };
  const [group, setGroup] = useState<string>(ACTION_GROUPS[0]?.id ?? '');

  const refresh = useCallback(async () => {
    try {
      setInfo(await api.getControls());
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh, settings.larpDir, running]);

  useEffect(
    () =>
      api.onLarpFilesChanged(files => {
        if (files.includes('controls.ini') || files.includes('menu_style.ini')) void refresh();
      }),
    [refresh],
  );

  const save = useCallback(async (patch: ControlsPatch, okText?: string) => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api.setControls(patch);
      if (r.ok && r.data) {
        setInfo(r.data);
        setMsg({ ok: true, text: okText ?? t('ctlSaved') });
      } else setMsg({ ok: false, text: r.error ?? '' });
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }, [t]);

  // Captura da próxima tecla ou botão do mouse para a ação escolhida.
  useEffect(() => {
    if (!capture || !info) return;
    const apply = (name: string) => {
      const current = info.bindings[capture.key] ?? 'none';
      const list = capture.append && !/^(none|unbound)$/i.test(current) ? [...new Set([...current.split(',').map(s => s.trim().toUpperCase()), name])].slice(0, 3) : [name];
      setCapture(null);
      void save({ bindings: { [capture.key]: list.join(', ') } });
    };
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const name = keyFromEvent(e.code);
      if (name) apply(name);
      else setMsg({ ok: false, text: t('ctlKeyUnsupported', { key: e.code || e.key }) });
    };
    const onMouse = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest('[data-capture-cancel]')) return;
      e.preventDefault();
      e.stopPropagation();
      const name = keyFromMouse(e.button);
      if (name) apply(name);
    };
    const noMenu = (e: Event) => e.preventDefault();
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('mousedown', onMouse, true);
    window.addEventListener('contextmenu', noMenu, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('mousedown', onMouse, true);
      window.removeEventListener('contextmenu', noMenu, true);
    };
  }, [capture, info, save, t]);

  if (!settings.larpDir) {
    return (
      <div data-testid="controls-page">
        <article className="settings-card">
          <p>{t('gsNoLarp')}</p>
        </article>
        <article className="settings-card">
          <h2>{t('ctlTester')}</h2>
          <GamepadTester />
        </article>
      </div>
    );
  }

  if (info?.port === 'cnf') {
    return (
      <div data-testid="controls-page">
        <InputModeCard />
        <SelfManaged port="cnf" what="selfControls" />
        <article className="settings-card">
          <h2>{t('ctlTester')}</h2>
          <GamepadTester />
        </article>
      </div>
    );
  }

  const disabled = busy || running || !info;
  // VIctory Bogdy: o mesmo formato de bindings.ini do VODKA; o DualSense dele fica em Ajustes do jogo (settings.ini).
  const bogdy = info?.port === 'bogdy' || info?.port === 'tequila' || info?.port === 'darner';
  // LARP More Better: tudo no lmb.toml; ícones dos botões e DualSense ficam em Ajustes do jogo.
  const suspect = info?.port === 'suspect';
  // O Suspect Nativo tem o controls.ini, e o modo teclado/controle passa na abertura.
  const suspectNative = suspect && !/\.toml$/i.test(info?.controlsFile ?? '');
  const lmb = info?.port === 'lmb' || (suspect && !suspectNative);
  const isVodka = !!info && (info.port === 'vodka' || info.port === 'vodka-rdna' || bogdy);
  const tabs = TABS.filter(tb => !(bogdy || lmb || suspect) || tb.id !== 'dualsense');
  const groups = isVodka ? vodkaActionGroups(!!info?.extended) : ACTION_GROUPS;
  const labelOf = (key: string) => (isVodka ? vodkaActionLabel(key) : actionLabel(key, locale));
  const sensitivityChoices = isVodka
    ? [...new Set([info?.options.sensitivity, '0.045', '0.09', '0.135', '0.25', '0.5', '0.75', '1', '1.5', '2', '3'].filter(Boolean) as string[])].sort((a, b) => Number(a) - Number(b))
    : ['1', '0.25', '0.5', '0.75', '1.25', '1.5', '2', '3'];
  const select = (field: 'menu' | 'options', key: string, choices: Choice[] | string[], testId?: string) => (
    <select
      value={info?.[field][key] ?? ''}
      disabled={disabled}
      data-testid={testId}
      onChange={e => void save({ [field]: { [key]: e.target.value } })}
    >
      {choices.map(c => {
        const [value, label] = Array.isArray(c) ? c : [c, null];
        return (
          <option key={value} value={value}>
            {label ? t(label) : value}
          </option>
        );
      })}
    </select>
  );
  const row = (title: string, hint: string, control: React.ReactNode) => (
    <div className="gs-row">
      <div className="gs-text">
        <strong>{title}</strong>
        {hint && <small>{hint}</small>}
      </div>
      {control}
    </div>
  );
  const profileLabel = !info ? '…' : isVodka ? PORT_NAMES[info.port] : t(info.profile === 'classic' ? 'ctlProfileClassic' : info.profile === 'modern' ? 'ctlProfileModern' : 'ctlProfileCustom');

  return (
    <div data-testid="controls-page">
      <article className="settings-card">
        <p className="path-line">{info ? (bogdy || lmb ? info.controlsFile : `${info.controlsFile} · ${info.menuFile}`) : '…'}</p>
        {isVodka && (
          <p className="muted-note">
            <kbd>F10</kbd> {info ? t('vodkaKeyF10').replace('Vodka Continued', PORT_NAMES[info.port]) : t('vodkaKeyF10')}
            {!bogdy && (
              <>
                {' '}· <kbd>F9</kbd> {t('vodkaKeyF9')} · <kbd>F6</kbd> {t('vodkaKeyF6')} · <kbd>Alt</kbd>+<kbd>Enter</kbd> {t('vodkaKeyAltEnter')}
              </>
            )}
          </p>
        )}
        {running && <div className="inline-result error">{t('ctlRunning')}</div>}
        {msg && (
          <div className={`inline-result ${msg.ok ? 'ok' : 'error'}`} data-testid="ctl-result">
            {msg.text}
          </div>
        )}
      </article>

      <nav className="gs-tabs ctl-tabs" role="tablist" aria-label={t('controls')} data-testid="ctl-tabs">
        {tabs.map(tb => (
          <button key={tb.id} type="button" role="tab" aria-selected={tab === tb.id} className={`gs-tab${tab === tb.id ? ' active' : ''}`} onClick={() => setTab(tb.id)} data-testid={`ctl-tab-${tb.id}`}>
            <span>{tb.label ? t(tb.label) : 'DualSense'}</span>
          </button>
        ))}
      </nav>

      {tab === 'general' && (
        <div className="ctl-general">
          <InputModeCard />
          {!lmb && <article className="settings-card">
            <h2>{t('ctlModeTitle')}</h2>
            <div className="gs-list">
              {!bogdy && row(t('ctlMode'), t('ctlModeHint'), select('menu', 'controls', MODE, 'ctl-mode'))}
              {!suspectNative && row(t('ctlPrompts'), t('ctlPromptsHint'), select('menu', 'prompts', PROMPTS, 'ctl-prompts'))}
            </div>
            {info?.launchOverride && <div className="muted-note" data-testid="ctl-launch-note">{t('ctlLaunchOverride')}</div>}
            <div className="muted-note">{t('ctlNextStart')}</div>
          </article>}

          <article className="settings-card">
            <h2>{t('ctlMouseTitle')}</h2>
            <div className="gs-list">
              {row(t('ctlSensitivity'), t('ctlSensitivityHint'), select('options', 'sensitivity', sensitivityChoices, 'ctl-sensitivity'))}
              {row(t('ctlInvertY'), t('ctlInvertYHint'), select('options', 'invert_y', [['0', 'ctlOff'], ['1', 'ctlOn']]))}
              {!isVodka && row(t('ctlWheelInvert'), t('ctlWheelInvertHint'), select('options', 'wheel_invert', [['0', 'ctlOff'], ['1', 'ctlOn']]))}
              {row(t('ctlKeyboardDriving'), t('ctlKeyboardDrivingHint'), select('options', 'keyboard_driving', [['1', 'ctlOn'], ['0', 'ctlOff']]))}
              {row(t('ctlAutoCenter'), t('ctlAutoCenterHint'), select('options', 'vehicle_auto_center', [['1', 'ctlOn'], ['auto', 'ctlAuto'], ['0', 'ctlOff']]))}
              {info?.extended && (
                <>
                  {row(t('ctlNativeAim'), t('ctlNativeAimHint'), select('options', 'native_aim', ON_OFF))}
                  {row(t('ctlAimSensitivity'), '', select('options', 'aim_sensitivity', withCurrent(info.options.aim_sensitivity, ['0.0005', '0.001', '0.0015', '0.002', '0.003', '0.005', '0.01']), 'ctl-aim-sensitivity'))}
                  {row(t('ctlMenuMouse'), '', select('options', 'menu_mouse', ON_OFF))}
                  {row(t('ctlWheelWeapons'), '', select('options', 'wheel_weapon_switch', ON_OFF))}
                </>
              )}
            </div>
          </article>

          {info?.extended && (
            <article className="settings-card" data-testid="ctl-extended">
              <h2>{t('ctlVcTitle')}</h2>
              <div className="gs-list">
                {row(t('ctlSprintMode'), '', select('options', 'sprint_mode', [['tap', 'ctlSprintTap'], ['holda', 'ctlSprintHoldA'], ['click', 'ctlSprintClick'], ['hold', 'ctlSprintHoldLs']], 'ctl-sprint'))}
                {row(t('ctlGasRamp'), t('ctlGasRampHint'), select('options', 'gas_rise_ms', withCurrent(info.options.gas_rise_ms, ['0', '300', '500', '700', '1000', '1500']), 'ctl-gas-ramp'))}
                {row(t('ctlPcKeys'), t('ctlPcKeysHint'), select('options', 'native_actions', ON_OFF))}
                {row(t('ctlPadLayout'), t('ctlPadLayoutHint'), select('options', 'auto_pad_layout', ON_OFF))}
                {row(t('ctlBumperYaw'), t('ctlBumperYawHint'), select('options', 'aircraft_bumper_yaw', ON_OFF, 'ctl-bumper-yaw'))}
                {row(t('ctlTenkeyless'), t('ctlTenkeylessHint'), select('options', 'aircraft_tenkeyless', ON_OFF))}
              </div>
            </article>
          )}
        </div>
      )}

      {tab === 'keys' && (
        <article className="settings-card">
          <div className="ts-head">
            <div>
              <h2>{t('ctlKeysTitle')}</h2>
              <div className="muted-note">{t('ctlKeysHint', { profile: profileLabel })}</div>
            </div>
            {!isVodka && (
              <div className="button-row">
                <button className="button secondary" disabled={disabled || info?.profile === 'classic'} onClick={async () => (await askConfirm(t('ctlPresetConfirm', { name: t('ctlProfileClassic') }))) && void save({ profile: 'classic' })} data-testid="ctl-classic">
                  {t('ctlProfileClassic')}
                </button>
                <button className="button text" disabled={disabled || info?.profile === 'modern'} onClick={async () => (await askConfirm(t('ctlPresetConfirm', { name: t('ctlProfileModern') }))) && void save({ profile: 'modern' })}>
                  {t('ctlProfileModern')}
                </button>
              </div>
            )}
          </div>
          {capture && (
            <div className="inline-result ok capture-banner" data-testid="ctl-capturing">
              {t('ctlPressKey', { action: labelOf(capture.key) })}
              <button className="button text" data-capture-cancel onClick={() => setCapture(null)}>
                {t('ctlCancel')}
              </button>
            </div>
          )}
          {/* Um grupo de ações por vez, escolhido nos chips; as linhas ficam em duas colunas em telas largas. */}
          <div className="gs-subtabs" role="radiogroup" aria-label={t('ctlKeysTitle')}>
            {groups.map(g => (
              <button key={g.id} type="button" role="radio" aria-checked={group === g.id} className={`gs-chip${group === g.id ? ' active' : ''}`} onClick={() => setGroup(g.id)} data-testid={`ctl-group-${g.id}`}>
                {actionGroupTitle(g.id, locale)} <span className="gs-chip-n">{g.keys.length}</span>
              </button>
            ))}
          </div>
          {groups.filter(g => g.id === group).map(g => (
            <div key={g.id} className="gs-list bind-grid">
              {g.keys.map(k => (
                <div key={k} className={`gs-row bind-row${capture?.key === k ? ' dirty' : ''}`} data-testid={`bind-${k}`}>
                  <div className="gs-text" title={actionAbout(k)}>
                    <strong>{labelOf(k)}</strong>
                    <span className="gs-meta">
                      <code>{k}</code>
                    </span>
                  </div>
                  <div className="bind-controls">
                    <span className="keycap" data-testid={`bind-value-${k}`}>
                      {info ? prettyKeys(info.bindings[k] ?? 'none', locale) : '…'}
                    </span>
                    <button className="button secondary" disabled={disabled || !!capture} onClick={() => setCapture({ key: k, append: false })} data-testid={`bind-change-${k}`}>
                      {t('ctlChange')}
                    </button>
                    <button className="button text" disabled={disabled || !!capture} title={t('ctlAddKeyHint')} onClick={() => setCapture({ key: k, append: true })}>
                      +
                    </button>
                    <button className="button text" disabled={disabled || !!capture} title={t('ctlClearHint')} onClick={() => void save({ bindings: { [k]: 'none' } })}>
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ))}
          <div className="muted-note">{t('ctlKeysLive')}</div>
        </article>
      )}

      {tab === 'dualsense' && !bogdy && (
        <article className="settings-card">
          <h2>DualSense / DualShock 4</h2>
          <div className="gs-list">
            {row(t('ctlDsTriggers'), t('ctlDsTriggersHint'), select('menu', 'ds_triggers', ON_OFF_AUTO))}
            {row(t('ctlDsStrength'), '', select('menu', 'ds_trigger_strength', [['strong', 'ctlStrong'], ['medium', 'ctlMedium'], ['weak', 'ctlWeak'], ['off', 'ctlOff']]))}
            {row(t('ctlDsLightbar'), '', select('menu', 'ds_lightbar', [['dynamic', 'ctlDynamic'], ['off', 'ctlOff'], ['blue', 'ctlBlue'], ['red', 'ctlRed'], ['amber', 'ctlAmber'], ['magenta', 'ctlMagenta'], ['white', 'ctlWhite']]))}
            {row(t('ctlDsHaptics'), '', select('menu', 'ds_haptics', ON_OFF_AUTO))}
            {row(t('ctlDsGain'), '', select('menu', 'haptics_gain', ['0', '4', '6', '8', '10', '12', '14']))}
          </div>
        </article>
      )}

      {tab === 'tester' && (
        <article className="settings-card">
          <h2>{t('ctlTester')}</h2>
          <div className="muted-note">{t('ctlTesterHint')}</div>
          <GamepadTester
            autoCapture
            onExit={() => {
              setTab('general');
              requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-testid="ctl-tab-general"]')?.focus());
            }}
          />
          <div className="muted-note">{t('ctlNoPadRemap')}</div>
        </article>
      )}
    </div>
  );
}
