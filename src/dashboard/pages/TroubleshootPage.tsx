import { useCallback, useEffect, useState } from 'react';
import type { Diagnosis, DiagnosisAction, LogReport, SymptomHelp, TroubleshootCheck } from '../../../shared/types';
import { api, errorMessage } from '../../api';
import { useApp } from '../../state/AppContext';
import { useGameStatus } from '../../state/useGame';
import { askConfirm } from '../../components/ConfirmDialog';
import { TunePc } from '../../components/TunePc';

/**
 * Diagnóstico: lê o último fechamento (código de saída + play.log + crashes.log) e confere no PC os
 * problemas conhecidos do guia do LARP City. Cada correção é um botão; nada é alterado sem clique.
 */
export function TroubleshootPage({ onNavigate }: { onNavigate: (page: 'updates' | 'gameSettings') => void }) {
  const { t, locale } = useApp();
  const status = useGameStatus();
  const running = !!status?.running;
  const [diag, setDiag] = useState<Diagnosis | null>(null);
  const [checks, setChecks] = useState<TroubleshootCheck[] | null>(null);
  const [logReport, setLogReport] = useState<LogReport | null>(null);
  const [symptoms, setSymptoms] = useState<SymptomHelp[]>([]);
  const [symptom, setSymptom] = useState<SymptomHelp['id'] | null>(null);
  const [showMinor, setShowMinor] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const lastExitAt = status?.lastExit?.at;

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [d, c, l, s] = await Promise.all([api.diagnoseLastExit(), api.troubleshootChecks(), api.scanGameLog(), api.symptomHelp()]);
      setSymptoms(s);
      setDiag(d);
      setChecks(c);
      setLogReport(l);
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh, lastExitAt]);

  async function act(a: DiagnosisAction) {
    if (a.confirm && !(await askConfirm(a.confirm))) return;
    setBusy(a.id);
    setMsg(null);
    try {
      const r = await api.runDiagnosisAction(a.id);
      if (r.ok && r.data) setMsg({ ok: true, text: r.data });
      else if (!r.ok) setMsg({ ok: false, text: r.error ?? '' });
      if (a.id === 'open-updates' || a.id === 'enable-test-builds') onNavigate('updates');
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy(null);
      void refresh();
    }
  }

  const button = (a: DiagnosisAction, primary = false) => (
    <button
      key={a.id}
      className={`button ${a.done ? 'text' : primary || a.id === 'nv-profile' ? 'primary' : 'secondary'}`}
      disabled={!!busy || (running && a.id !== 'open-logs' && a.id !== 'open-game-folder') || a.done}
      title={a.description}
      onClick={() => void act(a)}
      data-testid={`ts-action-${a.id}`}
    >
      {busy === a.id ? t('tsRunning') : a.done ? `✓ ${a.label} · ${t('tsDone')}` : a.label}
    </button>
  );
  const actions = (list: DiagnosisAction[]) => list.length > 0 && <div className="button-row ts-actions">{list.map(a => button(a))}</div>;
  /** A primeira correção ainda não aplicada em destaque, com o que ela faz; as outras embaixo, na ordem. */
  const guided = (list: DiagnosisAction[]) => {
    const first = list.find(a => !a.done);
    const rest = list.filter(a => a !== first);
    return (
      <>
        {first && (
          <div className="ts-first" data-testid="ts-first">
            <strong>{t('tsDoFirst')}</strong>
            <p>{first.description}</p>
            {button(first, true)}
          </div>
        )}
        {rest.length > 0 && (
          <div className="ts-others">
            <strong>{t('tsOther')}</strong>
            {rest.map(a => (
              <div className="ts-option" key={a.id}>
                <div>
                  <small>{a.description}</small>
                </div>
                {button(a)}
              </div>
            ))}
          </div>
        )}
      </>
    );
  };
  const picked = symptoms.find(s => s.id === symptom);
  const okChecks = checks?.filter(c => c.status === 'ok') ?? [];
  const openChecks = checks?.filter(c => c.status !== 'ok') ?? [];

  const badge = (s: TroubleshootCheck['status']) => {
    const label = s === 'ok' ? t('tsOk') : s === 'warn' ? t('tsWarn') : s === 'problem' ? t('tsProblem') : t('tsInfo');
    return <span className={`badge ts-${s}`}>{label}</span>;
  };

  return (
    <div data-testid="troubleshoot-page">
      {msg && (
        <div className={`inline-result ${msg.ok ? 'ok' : 'error'}`} data-testid="ts-result">
          {msg.text}
        </div>
      )}
      {running && <div className="inline-result error">{t('gameRunningBlock')}</div>}
      <TunePc issues={checks ? openChecks.filter(c => c.status !== 'info').length : null} onUpdates={() => onNavigate('updates')} />

      <article className="settings-card" data-testid="ts-last-exit">
        <h2>{t('tsLastExit')}</h2>
        {!diag && <p>{t('tsNoExit')}</p>}
        {diag && (
          <div className="ts-diag" data-diagnosis={diag.id}>
            <h3>{diag.title}</h3>
            <div className="muted-note">{diag.at ? new Date(diag.at).toLocaleString(locale) : ''}</div>
            <p>{diag.cause}</p>
            {guided(diag.actions)}
              <details className="ts-evidence" data-testid="ts-tech">
                <summary>{t('tsTech')}</summary>
                <p>
                  {diag.code} ({diag.codeHex})
                </p>
                <strong>{t('tsSteps')}</strong>
                <ol className="ts-steps">
                  {diag.steps.map(s => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
                {diag.evidence.length > 0 && <strong>{t('tsEvidence')}</strong>}
                <ul>
                  {diag.evidence.map(e => (
                    <li key={e}>
                      <code>{e}</code>
                    </li>
                  ))}
                </ul>
              </details>
          </div>
        )}
      </article>

      {symptoms.length > 0 && (
        <article className="settings-card" data-testid="ts-symptoms">
          <h2>{t('tsSymptoms')}</h2>
          <div className="muted-note">{t('tsSymptomsHint')}</div>
          <div className="ts-symptoms" role="radiogroup" aria-label={t('tsSymptoms')}>
            {symptoms.map(s => (
              <button key={s.id} type="button" role="radio" aria-checked={symptom === s.id} className={`button ${symptom === s.id ? 'primary' : 'secondary'}`} onClick={() => setSymptom(symptom === s.id ? null : s.id)} data-testid={`ts-symptom-${s.id}`}>
                {s.title}
              </button>
            ))}
          </div>
          {picked && <div data-testid="ts-symptom-help">{guided(picked.actions)}</div>}
        </article>
      )}

      <article className="settings-card" data-testid="ts-checks">
        <div className="ts-head">
          <div>
            <h2>{t('tsChecks')}</h2>
            <div className="muted-note">{t('tsChecksHint')}</div>
          </div>
          <button className="button secondary" onClick={() => void refresh()} disabled={loading || !!busy} data-testid="ts-recheck">
            {loading ? t('tsChecking') : t('tsRecheck')}
          </button>
        </div>
        {checks && checks.length > 0 && checks.every(c => c.status === 'ok') && <div className="inline-result ok">{t('tsAllOk')}</div>}
        <ul className="ts-checks">
          {openChecks.map(c => (
            <li key={c.id} data-testid={`ts-check-${c.id}`} data-status={c.status}>
              <div className="ts-check-title">
                {badge(c.status)}
                <strong>{c.title}</strong>
              </div>
              <p>{c.detail}</p>
              {actions(c.actions)}
            </li>
          ))}
        </ul>
        {okChecks.length > 0 && (
          <details data-testid="ts-checks-ok">
            <summary>{t('tsOkCount', { n: okChecks.length })}</summary>
            <ul className="ts-checks">
              {okChecks.map(c => (
                <li key={c.id} data-testid={`ts-check-${c.id}`} data-status={c.status}>
                  <div className="ts-check-title">
                    {badge(c.status)}
                    <strong>{c.title}</strong>
                  </div>
                  <p>{c.detail}</p>
                </li>
              ))}
            </ul>
          </details>
        )}
      </article>

      {logReport && (
        <article className="settings-card" data-testid="ts-log">
          <div className="ts-head">
            <div>
              <h2>{t('tsLogTitle')}</h2>
              <div className="muted-note">
                {logReport.at ? t('tsLogWhen', { date: new Date(logReport.at).toLocaleString(locale) }) : t('tsLogNone')}
              </div>
            </div>
            <button className="button secondary" onClick={() => void refresh()} disabled={loading || !!busy}>
              {loading ? t('tsChecking') : t('tsRecheck')}
            </button>
          </div>
          {logReport.findings.length === 0 && logReport.at && <div className="inline-result ok">{t('tsLogClean')}</div>}
          {logReport.findings.length > 0 && (
            <div className="ts-log-summary" data-testid="ts-log-summary">
              {(['crash', 'problem', 'info'] as const).map(sv => {
                const n = logReport.findings.filter(f => f.severity === sv).length;
                return (
                  n > 0 && (
                    <span key={sv} className={`ts-log-pill ts-log-${sv}`}>
                      {t(sv === 'crash' ? 'tsLogCrash' : sv === 'problem' ? 'tsLogProblem' : 'tsLogInfo')} · {n}
                    </span>
                  )
                );
              })}
            </div>
          )}
          <ul className="ts-checks ts-log-list">
            {logReport.findings
              .filter(f => showMinor || f.severity !== 'info')
              .map(f => (
                <li key={f.id} data-testid={`ts-log-${f.id}`} data-severity={f.severity}>
                  <div className="ts-check-title">
                    <span className={`badge ts-log-${f.severity}`}>{t(f.severity === 'crash' ? 'tsLogCrash' : f.severity === 'problem' ? 'tsLogProblem' : 'tsLogInfo')}</span>
                    <strong>{f.title}</strong>
                    <span className="ts-log-count">{t('tsLogTimes', { n: f.count })}</span>
                  </div>
                  <p>{f.text}</p>
                  <details className="ts-evidence">
                    <summary>{t('tsLogLines')}</summary>
                    <ul>
                      {f.samples.map(x => (
                        <li key={x}>
                          <code>{x}</code>
                        </li>
                      ))}
                    </ul>
                  </details>
                </li>
              ))}
          </ul>
          {logReport.findings.some(f => f.severity === 'info') && (
            <button className="link-button" onClick={() => setShowMinor(!showMinor)} data-testid="ts-log-minor">
              {showMinor ? t('tsLogHideMinor') : t('tsLogShowMinor', { n: logReport.findings.filter(f => f.severity === 'info').length })}
            </button>
          )}
        </article>
      )}

      <div className="muted-note">{t('tsNotOfficial')}</div>
    </div>
  );
}
