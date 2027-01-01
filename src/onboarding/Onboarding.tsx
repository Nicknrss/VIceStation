/**
 * Assistente de primeira execução. Cada escolha é gravada no settings.json assim que é feita;
 * "Abrir VIceStation" grava onboarding.completed e só então o App troca para o painel.
 */
import { gpuSupport, primaryGpu } from '../../shared/gpu';
import { useEffect, useRef, useState } from 'react';
import { LOCALES, type Locale } from '../../shared/types';
import { api, errorMessage } from '../api';
import { HardwareGrid } from '../components/HardwareGrid';
import { LarpPicker, ProfilePicker } from '../components/LarpPicker';
import { ImportBuildButton } from '../components/ImportBuild';
import { InstallLarp } from '../components/InstallLarp';
import { PortChoice } from '../components/PortChoice';
import { isUniversalPort, PORT_NAMES } from '../../shared/types';
import { ModeChoice } from '../components/ModeChoice';
import { usePerformance } from '../state/usePerformance';
import { LogoMark } from '../components/Logo';
import { useReleases } from '../state/useReleases';
import { gpuVendor, recommendedProfile, useLarpInfo } from '../state/useGame';
import { completeness, LANGUAGE_NAMES, type StringKey } from '../i18n';
import { useApp } from '../state/AppContext';

const STEPS: StringKey[] = ['stepWelcome', 'stepLanguage', 'stepGame', 'stepSystem', 'stepCompat', 'stepFinish'];

type Msg = { ok: boolean; text: string } | null;

function Lines({ text }: { text: string }) {
  return <span className="pre-line">{text}</span>;
}

export function Onboarding() {
  const { t, settings, update, setSettings, locale, systemLocale, theme } = useApp();
  const [step, setStep] = useState(0);
  const [exeMsg, setExeMsg] = useState<Msg>(null);
  const [verifying, setVerifying] = useState(false);
  const [detect, setDetect] = useState<'idle' | 'running' | 'done' | 'failed'>(settings.systemInfo ? 'done' : 'idle');
  const [detectError, setDetectError] = useState('');
  const [finishing, setFinishing] = useState(false);
  const [finishError, setFinishError] = useState('');
  const detectStarted = useRef(false);
  const larp = useLarpInfo();
  const larpInstalledPort = larp.info?.build?.port ?? null;
  const releases = useReleases(larpInstalledPort, larp.info?.build?.mode);
  const perf = usePerformance(releases.loading);
  // Antes de baixar ou selecionar, a pergunta: o usuário já tem o LARP? (null = ainda não respondeu)
  const [larpMode, setLarpMode] = useState<'download' | 'existing' | null>(settings.larpDir ? 'existing' : null);

  const go = (n: number) => setStep(Math.max(0, Math.min(STEPS.length - 1, n)));

  async function runDetect() {
    setDetect('running');
    setDetectError('');
    const r = await api.detectSystem().catch(e => ({ ok: false as const, error: errorMessage(e), data: undefined }));
    if (r.ok && r.data) {
      await update({ systemInfo: r.data });
      setDetect('done');
    } else {
      setDetectError(r.error ?? '');
      setDetect('failed');
    }
  }

  useEffect(() => {
    if (step === 3 && !settings.systemInfo && !detectStarted.current) {
      detectStarted.current = true;
      void runDetect();
    }
    // runDetect é estável o suficiente para este efeito; disparamos só ao entrar na etapa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  async function chooseExe() {
    const r = await api.chooseGameExe();
    if (!r) return;
    if (r.ok && r.path) {
      await update({ gameExePath: r.path });
      setExeMsg(null);
    } else setExeMsg({ ok: false, text: r.message });
  }

  async function verifyExe() {
    if (!settings.gameExePath) return;
    setVerifying(true);
    try {
      const r = await api.inspectGameExe(settings.gameExePath);
      setExeMsg({ ok: r.ok, text: r.message });
      if (r.ok) {
        if (r.path && r.path !== settings.gameExePath) await update({ gameExePath: r.path });
        go(3);
      }
    } catch (e) {
      setExeMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setVerifying(false);
    }
  }

  async function chooseLanguage(l: Locale) {
    await update({ language: l, languageChosen: true });
  }

  async function finish() {
    setFinishing(true);
    setFinishError('');
    try {
      if (!settings.languageChosen) await update({ language: locale, languageChosen: true });
      // Grava primeiro; a troca para o painel acontece quando o App recebe o settings atualizado.
      setSettings(await api.completeOnboarding());
    } catch (e) {
      setFinishError(t('saveFailed', { error: errorMessage(e) }));
      setFinishing(false);
    }
  }

  const pct = Math.round(((step + 1) / STEPS.length) * 100);
  const vendor = gpuVendor(settings.systemInfo, settings.larpBuildVendor);

  return (
    <div className="wizard-shell" data-testid="wizard">
      <main className="wizard-main">
        <header className="wizard-top">
          <span className="top-caption">
            VIceStation <b> / </b> <span>{t(STEPS[step]).toLocaleUpperCase(locale)}</span>
          </span>
          <button
            className="theme-button"
            aria-label={t('changeTheme')}
            title={t('changeTheme')}
            onClick={() => void update({ themeMode: theme === 'dark' ? 'light' : 'dark' })}
          >
            {theme === 'dark' ? '☼' : '☾'}
          </button>
        </header>

        <div className="wizard-content">
          {step === 0 && (
            <section className="wizard-page welcome" data-testid="step-welcome">
              <div className="hero-symbol">
                <LogoMark size={44} />
              </div>
              <div className="welcome-brand">VIceStation</div>
              <div className="welcome-credit" data-testid="welcome-credit">{t('madeByShort')}</div>
              <div className="eyebrow">{t('welcomeEyebrow')}</div>
              <h1>
                <Lines text={t('welcomeTitle')} />
              </h1>
              <p className="lead">{t('welcomeText')}</p>
              <div className="feature-strip">
                {(['featureOne', 'featureTwo', 'featureThree'] as const).map((k, i) => (
                  <div key={k}>
                    <b>0{i + 1}</b>
                    <span>{t(k)}</span>
                  </div>
                ))}
              </div>
              <div className="actions">
                <button className="button primary" onClick={() => go(1)} data-testid="next-welcome">
                  <span>{t('getStarted')}</span>
                  <span>→</span>
                </button>
                <button className="button text" onClick={() => void finish()} disabled={finishing} data-testid="skip-setup">
                  {t('setupLater')}
                </button>
              </div>
              {finishError && <div className="inline-result error">{finishError}</div>}
            </section>
          )}

          {step === 1 && (
            <section className="wizard-page" data-testid="step-language">
              <div className="eyebrow">{t('languageEyebrow')}</div>
              <h1>{t('languageTitle')}</h1>
              <p className="lead">{t('languageText')}</p>
              <div className="detected-note">
                <span className="detected-icon">文</span>
                <div>
                  <small>{t('detectedLanguage')}</small>
                  <strong>{LANGUAGE_NAMES[systemLocale]}</strong>
                </div>
                <span className="detected-badge">{t('suggested')}</span>
              </div>
              <label className="field-label" htmlFor="language-select">
                {t('languageLabel')}
              </label>
              <LanguageSelect id="language-select" value={locale} onChange={l => void chooseLanguage(l)} />
              <div className="actions">
                <button className="button secondary" onClick={() => go(0)}>
                  ← {t('back')}
                </button>
                <button
                  className="button primary"
                  data-testid="next-language"
                  onClick={async () => {
                    if (!settings.languageChosen) await chooseLanguage(locale);
                    go(2);
                  }}
                >
                  <span>{t('continue')}</span>
                  <span>→</span>
                </button>
              </div>
            </section>
          )}

          {step === 2 && (
            <section className="wizard-page" data-testid="step-game">
              <div className="eyebrow">{t('gameEyebrow')}</div>
              <h1>
                <Lines text={t('gameTitle')} />
              </h1>
              <p className="lead">{t('gameText')}</p>
              <div className="folder-picker">
                <div className="folder-icon">▣</div>
                <div className="folder-copy">
                  <strong>{settings.gameExePath ? 'Game_Scarlett_Master.exe' : t('noExe')}</strong>
                  <span title={settings.gameExePath ?? undefined}>{settings.gameExePath ?? t('exeHint')}</span>
                </div>
                <button className="button secondary" onClick={() => void chooseExe()}>
                  {t('browseExe')}
                </button>
              </div>
              {exeMsg && <div className={`inline-result ${exeMsg.ok ? 'ok' : 'error'}`}>{exeMsg.text}</div>}
              <div className="info-box">
                <span>ⓘ</span>
                <p>{t('gameNotice')}</p>
              </div>
              <div className="actions">
                <button className="button secondary" onClick={() => go(1)}>
                  ← {t('back')}
                </button>
                <button className="button primary" disabled={!settings.gameExePath || verifying} onClick={() => void verifyExe()}>
                  <span>{verifying ? t('verifying') : t('verifyContinue')}</span>
                  <span>→</span>
                </button>
              </div>
            </section>
          )}

          {step === 3 && (
            <section className="wizard-page" data-testid="step-system">
              <div className="eyebrow">{t('systemEyebrow')}</div>
              <h1>{t('systemTitle')}</h1>
              <p className="lead">{t('systemText')}</p>
              <div className="detect-card">
                {detect === 'running' && <div className="detect-spinner" />}
                <div>
                  <strong>
                    {detect === 'running' || detect === 'idle' ? t('detecting') : detect === 'done' ? t('detectDone') : t('detectFailed')}
                  </strong>
                  <span>{detect === 'running' || detect === 'idle' ? t('detectWait') : detect === 'done' ? t('detectDoneDetail') : detectError}</span>
                </div>
                {(detect === 'failed' || detect === 'done') && (
                  <button className="button secondary small" onClick={() => void runDetect()}>
                    {detect === 'failed' ? t('retry') : t('redetect')}
                  </button>
                )}
              </div>
              {settings.systemInfo && detect !== 'running' && <HardwareGrid info={settings.systemInfo} />}
              <div className="actions">
                <button className="button secondary" onClick={() => go(2)}>
                  ← {t('back')}
                </button>
                <button className="button primary" disabled={detect === 'running' || detect === 'idle'} onClick={() => go(4)} data-testid="next-system">
                  <span>{t('continue')}</span>
                  <span>→</span>
                </button>
              </div>
            </section>
          )}

          {step === 4 && (
            <section className="wizard-page" data-testid="step-compat">
              <div className="eyebrow">{t('compatEyebrow')}</div>
              <h1>
                <Lines text={t('compatTitle')} />
              </h1>
              <p className="lead">{t('compatText')}</p>
              <div className="detected-note">
                <span className="detected-icon">{vendor === 'AMD' ? 'A' : vendor === 'NVIDIA' ? 'N' : vendor === 'Intel' ? 'I' : '?'}</span>
                <div>
                  <small>{t('recommendedBuild')}</small>
                  <strong>
                    {vendor
                      ? releases.port !== 'larpcity'
                        ? `${PORT_NAMES[releases.port]} · ${releases.port === 'vodka' ? 'NVIDIA RTX' : isUniversalPort(releases.port) ? t('universalBuild') : 'AMD Radeon'}`
                        : t('buildForVendor', { vendor })
                      : t('vendorUnknown')}
                    {releases.recommended ? ` · ${releases.recommended.release.tag}` : ''}
                  </strong>
                </div>
                {primaryGpu(settings.systemInfo?.gpuDetails) && <span className="detected-badge">{primaryGpu(settings.systemInfo?.gpuDetails)!.name}</span>}
              </div>
              {gpuSupport(primaryGpu(settings.systemInfo?.gpuDetails)).status === 'unsupported' && (
                <div className="inline-result error" data-testid="gpu-unsupported">
                  {t('gpuUnsupported', { gpu: primaryGpu(settings.systemInfo?.gpuDetails)!.name, family: gpuSupport(primaryGpu(settings.systemInfo?.gpuDetails)).family ?? '' })}
                </div>
              )}
              <div className="larp-question" data-testid="larp-question">
                <h2 id="larp-question-title">{t('larpQuestion')}</h2>
                <p className="muted-note">{t('larpQuestionText')}</p>
                <div className="larp-answers" role="radiogroup" aria-labelledby="larp-question-title">
                  <button role="radio" aria-checked={larpMode === 'existing'} className={`larp-answer${larpMode === 'existing' ? ' active' : ''}`} onClick={() => setLarpMode('existing')} data-testid="mode-existing">
                    <span className="larp-answer-icon" aria-hidden="true">📁</span>
                    <strong>{t('larpYes')}</strong>
                    <span>{t('larpYesText')}</span>
                  </button>
                  <button role="radio" aria-checked={larpMode === 'download'} className={`larp-answer${larpMode === 'download' ? ' active' : ''}`} onClick={() => setLarpMode('download')} data-testid="mode-download">
                    <span className="larp-answer-icon" aria-hidden="true">⬇</span>
                    <strong>{t('larpNo')}</strong>
                    <span>{t('installAutoText')}</span>
                  </button>
                </div>
              </div>
              {larpMode === null ? null : larpMode === 'existing' ? (
                <>
                  <h3 className="larp-step-title">{t('larpPickTitle')}</h3>
                  <LarpPicker info={larp.info} onInfo={larp.setInfo} />
                  <div className="button-row">
                    <ImportBuildButton onDone={() => void larp.refresh()} />
                  </div>
                </>
              ) : null}
              {larpMode === 'download' && releases.multi && (
                <PortChoice
                  picks={releases.picks}
                  newest={releases.newest}
                  current={releases.port}
                  installed={larpInstalledPort}
                  loading={releases.loading}
                  offered={releases.offered}
                  onChange={p => void update({ larpPort: p })}
                />
              )}
              {larpMode === 'download' && releases.engine && <ModeChoice note={!releases.multi} port={releases.port} current={releases.engine} state={null} perf={perf} versions={releases.modeVersions ?? undefined} />}
              {larpMode !== 'download' ? null : releases.recommended ? (
                <InstallLarp key={`${releases.port}:${releases.mode ?? ''}`} release={releases.recommended.release} asset={releases.recommended.asset} onInstalled={() => void larp.refresh()} />
              ) : (
                <div className="inline-result error">
                  {releases.loading || !releases.data
                    ? t('checkingReleases')
                    : !vendor
                      ? t('vendorNoGpu')
                      : releases.port === 'vodka' && releases.data.vodkaError
                        ? t('vodkaReleasesError', { error: releases.data.vodkaError })
                        : releases.port === 'vodka-rdna' && releases.data.vodkaRdnaError
                          ? t('vodkaReleasesError', { error: releases.data.vodkaRdnaError })
                          : releases.port === 'clancy' && releases.data.clancyError
                            ? t('clancyReleasesError', { error: releases.data.clancyError })
                          : releases.port === 'bogdy' && releases.data.bogdyError
                            ? t('bogdyReleasesError', { error: releases.data.bogdyError })
                          : releases.port === 'lmb' && releases.data.lmbError
                            ? t('lmbReleasesError', { error: releases.data.lmbError })
                          : releases.port === 'suspect' && releases.data.suspectError
                            ? t('portReleasesError', { port: PORT_NAMES.suspect, error: releases.data.suspectError })
                          : releases.port === 'tequila' && releases.data.tequilaError
                            ? t('portReleasesError', { port: PORT_NAMES.tequila, error: releases.data.tequilaError })
                          : releases.port === 'mandy' && releases.data.mandyError
                            ? t('portReleasesError', { port: PORT_NAMES.mandy, error: releases.data.mandyError })
                          : releases.port === 'darner' && releases.data.darnerError
                            ? t('portReleasesError', { port: PORT_NAMES.darner, error: releases.data.darnerError })
                          : releases.data.error
                            ? t('releasesError', { error: releases.data.error })
                            : releases.port === 'clancy'
                              ? t('noClancyRelease')
                            : releases.port === 'bogdy'
                              ? t('noBogdyRelease')
                            : releases.port === 'lmb'
                              ? t('noLmbRelease')
                            : ['suspect', 'tequila', 'mandy', 'darner'].includes(releases.port)
                              ? t('noPortRelease', { port: PORT_NAMES[releases.port] })
                            : releases.port !== 'larpcity'
                              ? t('noVodkaRelease')
                              : t('noBuildForGpu', { vendor })}
                </div>
              )}
              {larpMode === 'download' && larp.info?.ok && <div className="inline-result ok">{t('larpValid', { title: larp.info.build?.title ?? '' })}</div>}
              <label className="field-label">{t('profileLabel')}</label>
              <ProfilePicker />
              <div className="info-box">
                <span>ⓘ</span>
                <p>{t('compatLater')}</p>
              </div>
              <div className="actions">
                <button className="button secondary" onClick={() => go(3)}>
                  ← {t('back')}
                </button>
                <button
                  className="button primary"
                  data-testid="next-compat"
                  onClick={async () => {
                    if (!settings.profile) await update({ profile: recommendedProfile(settings.systemInfo) ?? 'series-x' });
                    go(5);
                  }}
                >
                  <span>{t('continue')}</span>
                  <span>→</span>
                </button>
              </div>
            </section>
          )}

          {step === 5 && (
            <section className="wizard-page" data-testid="step-finish">
              <div className="complete-mark">✓</div>
              <div className="eyebrow">{t('finishEyebrow')}</div>
              <h1>{t('finishTitle')}</h1>
              <p className="lead">{t('finishText')}</p>
              <div className="summary-card">
                <div>
                  <small>{t('summaryLanguage')}</small>
                  <strong>{LANGUAGE_NAMES[locale]}</strong>
                </div>
                <div>
                  <small>{t('summaryGame')}</small>
                  <strong>{settings.gameExePath ?? t('noExe')}</strong>
                </div>
                <div>
                  <small>{t('summaryGpu')}</small>
                  <strong>{settings.systemInfo?.gpu ?? t('notDetected')}</strong>
                </div>
                <div>
                  <small>{t('summaryLarp')}</small>
                  <strong>{larp.info?.build?.title ?? settings.larpDir ?? t('larpNotConfigured')}</strong>
                </div>
                <div>
                  <small>{t('summaryProfile')}</small>
                  <strong>{settings.profile === 'series-s' ? t('seriesS') : t('seriesX')}</strong>
                </div>
              </div>
              <div className="info-box">
                <span>ⓘ</span>
                <p>{t('finishNotice')}</p>
              </div>
              {finishError && <div className="inline-result error">{finishError}</div>}
              <div className="actions">
                <button className="button secondary" onClick={() => go(4)}>
                  ← {t('back')}
                </button>
                <button className="button primary" onClick={() => void finish()} disabled={finishing} data-testid="finish-setup">
                  <span>{finishing ? t('opening') : t('openStation')}</span>
                  <span>→</span>
                </button>
              </div>
            </section>
          )}
        </div>

        <div className="wizard-bottom">
          <span>{t('stepLabel')}</span> <b>{String(step + 1).padStart(2, '0')}</b>
          <span className="step-name">{t(STEPS[step])}</span>
          <span className="progress-track">
            <i style={{ width: `${pct}%` }} />
          </span>
          <span>{pct}%</span>
        </div>
      </main>
    </div>
  );
}

export function LanguageSelect({ id, value, onChange }: { id: string; value: Locale; onChange(l: Locale): void }) {
  const { t } = useApp();
  return (
    <select id={id} className="select-control" value={value} onChange={e => onChange(e.target.value as Locale)}>
      {LOCALES.map(l => {
        const pct = completeness(l);
        return (
          <option key={l} value={l}>
            {LANGUAGE_NAMES[l]}
            {pct < 100 ? ` — ${t('partialTranslation', { pct })}` : ''}
          </option>
        );
      })}
    </select>
  );
}
