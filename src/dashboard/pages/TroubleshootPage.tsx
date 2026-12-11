import { useCallback, useEffect, useState } from 'react';
import type { Diagnosis, DiagnosisAction, LogReport, TroubleshootCheck } from '../../../shared/types';
import { api, errorMessage } from '../../api';
import { useApp } from '../../state/AppContext';
import { useGameStatus } from '../../state/useGame';
import { askConfirm } from '../../components/ConfirmDialog';

/**
 * Diagnóstico: lê o último fechamento (código de saída + play.log + crashes.log) e confere no PC os
 * problemas conhecidos do guia do LARP City. Cada correção é um botão; nada é alterado sem clique.
 */
export function TroubleshootPage({ onNavigate }: { onNavigate: (page: 'updates') => void }) {
  const { t, locale } = useApp();
  const status = useGameStatus();
  const running = !!status?.running;
  const [diag, setDiag] = useState<Diagnosis | null>(null);
  const [checks, setChecks] = useState<TroubleshootCheck[] | null>(null);
  const [logReport, setLogReport] = useState<LogReport | null>(null);
  const [showMinor, setShowMinor] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const lastExitAt = status?.lastExit?.at;

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [d, c, l] = await Promise.all([api.diagnoseLastExit(), api.troubleshootChecks(), api.scanGameLog()]);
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

  const actions = (list: DiagnosisAction[]) =>
    list.length > 0 && (
      <div className="button-row ts-actions">
        {list.map(a => (
          <button
            key={a.id}
            className={`button ${a.done ? 'text' : a.id === 'nv-profile' ? 'primary' : 'secondary'}`}
            disabled={!!busy || (running && a.id !== 'open-logs' && a.id !== 'open-game-folder') || a.done}
            title={a.description}
            onClick={() => void act(a)}
            data-testid={`ts-action-${a.id}`}
          >
            {busy === a.id ? t('tsRunning') : a.done ? `✓ ${a.label} · ${t('tsDone')}` : a.label}
          </button>
        ))}
      </div>
    );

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

      <article className="settings-card" data-testid="ts-last-exit">
        <h2>{t('tsLastExit')}</h2>
        {!diag && <p>{t('tsNoExit')}</p>}
        {diag && (
          <div className="ts-diag" data-diagnosis={diag.id}>
            <h3>{diag.title}</h3>
            <div className="muted-note">
              {diag.at ? new Date(diag.at).toLocaleString(locale) : ''} · {diag.code} ({diag.codeHex})
            </div>
            <p>
              <strong>{t('tsCause')}: </strong>
              {diag.cause}
            </p>
            <strong>{t('tsSteps')}</strong>
            <ol className="ts-steps">
              {diag.steps.map(s => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            {actions(diag.actions)}
            {diag.evidence.length > 0 && (
              <details className="ts-evidence">
                <summary>{t('tsEvidence')}</summary>
                <ul>
                  {diag.evidence.map(e => (
                    <li key={e}>
                      <code>{e}</code>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        )}
      </article>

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
          {checks?.map(c => (
            <li key={c.id} data-testid={`ts-check-${c.id}`} data-status={c.status}>
              <div className="ts-check-title">
                {badge(c.status)}
                <strong>{c.title}</strong>
              </div>
              <p>{c.detail}</p>
              {c.status !== 'ok' && actions(c.actions)}
            </li>
          ))}
        </ul>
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
