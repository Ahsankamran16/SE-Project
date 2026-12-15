// Reviewer: one application (T-E4, FR-REV). Customer data, checks, documents, score, report, release, reject.
// Buttons follow the `actions` the API returns, so the page never offers a step the server would refuse.
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { reviewerApi, StatusBadge, formatDate } from './reviewerApi';

const PROFILE_FIELDS = [
  ['full_name', 'Full name'],
  ['age', 'Age'],
  ['nationality', 'Nationality'],
  ['current_country', 'Current country'],
  ['education_level', 'Education'],
  ['years_experience', 'Years of experience'],
  ['occupation', 'Occupation'],
  ['language_level', 'Language level'],
  ['savings_usd', 'Savings (USD)'],
];
const DOC_LABEL = {
  passport: 'Passport',
  education_certificate: 'Education certificate',
  employment_letter: 'Employment letter',
  bank_statement: 'Bank statement',
  language_certificate: 'Language certificate',
  other: 'Other',
};

const humanize = (v) => (typeof v === 'string' ? v.replace(/_/g, ' ') : v);
const formatValue = (key, v) => {
  if (v === undefined || v === null || v === '') return <span className="muted">Not provided</span>;
  if (key === 'savings_usd' && typeof v === 'number') return v.toLocaleString(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  return humanize(String(v));
};
const formatSize = (bytes) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
const fieldErrors = (err) => Object.fromEntries((err?.details || []).map((d) => [d.field, d.message]));

export default function ReviewDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [notice, setNotice] = useState(null); // { kind: 'ok' | 'error', text }
  const [busy, setBusy] = useState(''); // name of the running action

  const load = useCallback(async () => {
    try {
      setData(await reviewerApi.review(id));
      setLoadError(null);
    } catch (err) {
      setLoadError(err);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  /** Run an action, show the result, reload the page data. Returns true on success. */
  async function run(name, fn, okText) {
    setBusy(name);
    setNotice(null);
    try {
      await fn();
      setNotice({ kind: 'ok', text: okText });
      await load();
      return true;
    } catch (err) {
      setNotice({ kind: 'error', text: err.message, err });
      await load();
      return false;
    } finally {
      setBusy('');
    }
  }

  if (loadError) {
    return (
      <section className="card">
        <h1>Application not available</h1>
        <p className="error">{loadError.status === 404 ? 'This application does not exist or is not open for review.' : loadError.message}</p>
        <Link to="/reviewer" className="btn">Back to queue</Link>
      </section>
    );
  }
  if (!data) return <p className="muted">Loading…</p>;

  const { application: app, documents, payment, assessment, report, checks, actions } = data;
  const claimedByOther = app.status === 'in_review' && !actions.can_assess;

  return (
    <>
      <Link to="/reviewer" className="back-link">← Back to queue</Link>
      <header className="detail-head">
        <div>
          <h1>{app.title} <span className="muted">#{app.id}</span></h1>
          <p className="muted">
            {app.customer_name} · {app.customer_email} · submitted {formatDate(app.submitted_at)}
          </p>
        </div>
        <StatusBadge status={app.status} />
      </header>

      {notice && <p className={`notice notice-${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'}>{notice.text}</p>}

      {actions.can_claim && (
        <div className="notice notice-warn claim-bar">
          <span>This application is waiting. Claim it to start the review, or save a score to claim it automatically.</span>
          <button type="button" className="btn btn-primary" disabled={Boolean(busy)}
            onClick={() => run('claim', () => reviewerApi.claim(app.id), 'Application claimed. It is now in your reviews.')}>
            {busy === 'claim' ? 'Claiming…' : 'Claim'}
          </button>
        </div>
      )}
      {claimedByOther && <p className="notice notice-warn">Another reviewer is working on this application. You can view it but not change it.</p>}
      {app.status === 'rejected' && (
        <p className="notice notice-error"><strong>Rejected.</strong> Reason given to the customer: {app.rejection_reason}</p>
      )}
      {app.status === 'released' && <p className="notice notice-ok">The report was released to the customer. The assessment is final.</p>}

      <div className="detail-grid">
        <div>
          <section className="card">
            <h2>Customer profile</h2>
            <table className="kv">
              <tbody>
                {PROFILE_FIELDS.map(([key, label]) => (
                  <tr key={key}><th scope="row">{label}</th><td>{formatValue(key, app.profile[key])}</td></tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="card">
            <h2>Validation checks</h2>
            <ul className="checks">
              <Check ok={checks.payment_confirmed} text={checks.payment_confirmed
                ? `Payment confirmed${payment ? ` (${payment.reference}, ${formatDate(payment.created_at)})` : ''}`
                : 'No confirmed payment'} />
              <Check ok={checks.profile_complete} text={checks.profile_complete ? 'Profile complete and valid' : 'Profile has problems'} />
              {checks.profile_issues.map((i) => (
                <li key={i.field} className="check-sub">{humanize(i.field)}: {i.message}</li>
              ))}
              <Check ok={checks.document_count > 0}
                text={`${checks.document_count} document${checks.document_count === 1 ? '' : 's'}: ${checks.document_types.map((t) => DOC_LABEL[t] || t).join(', ') || 'none'}`} />
            </ul>
          </section>

          <section className="card">
            <h2>Supporting documents</h2>
            {documents.length === 0 ? <p className="muted">No documents uploaded.</p> : (
              <ul className="docs">
                {documents.map((d) => (
                  <li key={d.id}>
                    <div>
                      <strong>{DOC_LABEL[d.doc_type] || d.doc_type}</strong>
                      <div className="muted small">{d.original_name} · {formatSize(d.size_bytes)} · {formatDate(d.uploaded_at)}</div>
                    </div>
                    <button type="button" className="btn"
                      onClick={() => reviewerApi.downloadDocument(d).catch((err) => setNotice({ kind: 'error', text: err.message }))}>
                      Download
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div>
          <AssessmentForm
            key={assessment?.updated_at || 'new'}
            assessment={assessment}
            canEdit={actions.can_assess}
            busy={busy}
            lastError={notice?.err}
            onSave={(body) => run('assess', () => reviewerApi.saveAssessment(app.id, body), 'Assessment saved.')}
          />

          <ReportPanel
            report={report}
            assessment={assessment}
            actions={actions}
            status={app.status}
            busy={busy}
            onGenerate={() => run('generate', () => reviewerApi.generateReport(app.id), report ? 'Report regenerated.' : 'Report generated. The customer cannot see it until you release it.')}
            onRelease={() => {
              if (!window.confirm('Release this report to the customer? The score and report can no longer be changed.')) return;
              run('release', () => reviewerApi.releaseReport(app.id), 'Report released to the customer.');
            }}
          />

          <AiDraftPanel appId={app.id} canDraft={actions.can_generate_report} />

          {actions.can_reject && (
            <RejectForm busy={busy} onReject={(reason) => run('reject', () => reviewerApi.reject(app.id, reason), 'Application rejected. The customer can see your reason.')} />
          )}
        </div>
      </div>
    </>
  );
}

/** Optional AI draft (FR-AI). Labelled as a draft; it never sets the score, never releases the report, and customers never see it. */
function AiDraftPanel({ appId, canDraft }) {
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let live = true;
    reviewerApi.aiDraft(appId).then((r) => live && setDraft(r.draft)).catch(() => {});
    return () => { live = false; };
  }, [appId]);

  async function generate() {
    setBusy(true);
    setError(null);
    try { setDraft((await reviewerApi.generateAiDraft(appId)).draft); } catch (err) { setError(err); } finally { setBusy(false); }
  }

  if (!canDraft && !draft) return null;
  const list = (items) => (items.length ? <ul>{items.map((t, i) => <li key={i}>{t}</li>)}</ul> : <p className="muted">None.</p>);
  return (
    <section className="card" aria-label="AI draft">
      <h2>AI draft (optional)</h2>
      <p className="hint">A drafting aid only. It does not set the score or release the report, and the customer never sees it.</p>
      {canDraft && (
        <div className="btn-row">
          <button type="button" className="btn" onClick={generate} disabled={busy}>{busy ? 'Drafting…' : draft ? 'Draft again' : 'Draft with AI'}</button>
        </div>
      )}
      {error && <p className="error" role="alert">{error.message}</p>}
      {draft && (
        <div className="ai-draft">
          <div className="notice notice-warn" role="note"><strong>{draft.label}</strong></div>
          <h3>Summary</h3>
          <p>{draft.summary}</p>
          <h3>Strengths</h3>
          {list(draft.strengths)}
          <h3>Gaps</h3>
          {list(draft.gaps)}
          <h3>Suggested recommendation</h3>
          <p>{draft.recommendation}</p>
          <p className="muted small">
            {draft.source === 'ai' ? `Written by ${draft.model}.` : 'Built from the system template.'}
            {draft.fallback_reason ? ` The AI service was not used (${draft.fallback_reason}).` : ''}
          </p>
        </div>
      )}
    </section>
  );
}

function Check({ ok, text }) {
  return (
    <li className={ok ? 'check-ok' : 'check-bad'}>
      <span aria-hidden="true">{ok ? '✓' : '✗'}</span> <span className="visually-hidden">{ok ? 'Passed:' : 'Problem:'}</span> {text}
    </li>
  );
}

function AssessmentForm({ assessment, canEdit, busy, lastError, onSave }) {
  const [score, setScore] = useState(assessment ? String(assessment.score) : '');
  const [comments, setComments] = useState(assessment?.comments || '');
  const [recommendation, setRecommendation] = useState(assessment?.recommendation || '');
  const [localError, setLocalError] = useState('');
  const serverErrors = fieldErrors(lastError);

  function onSubmit(e) {
    e.preventDefault();
    const n = Number(score);
    if (score.trim() === '' || !Number.isFinite(n) || n < 0 || n > 100) {
      setLocalError('Enter a score from 0 to 100.');
      return;
    }
    setLocalError('');
    onSave({ score: n, comments, recommendation });
  }

  return (
    <section className="card">
      <h2>Assessment</h2>
      {assessment && (
        <p className="muted small">Last saved by {assessment.reviewer_name}, {formatDate(assessment.updated_at)}</p>
      )}
      <form className="form" onSubmit={onSubmit} noValidate>
        <label>
          Score (0-100)
          <input type="number" inputMode="decimal" min="0" max="100" step="0.1" value={score} disabled={!canEdit}
            aria-invalid={Boolean(localError || serverErrors.score)} onChange={(e) => setScore(e.target.value)} />
          {(localError || serverErrors.score) && <span className="field-error">{localError || `Score ${serverErrors.score}`}</span>}
        </label>
        <label>
          Comments
          <span className="hint">Evidence checked, missing or mismatched items.</span>
          <textarea maxLength={2000} value={comments} disabled={!canEdit} onChange={(e) => setComments(e.target.value)} />
          {serverErrors.comments && <span className="field-error">Comments {serverErrors.comments}</span>}
        </label>
        <label>
          Recommendation
          <span className="hint">Shown to the customer with the released report.</span>
          <textarea maxLength={2000} value={recommendation} disabled={!canEdit} onChange={(e) => setRecommendation(e.target.value)} />
          {serverErrors.recommendation && <span className="field-error">Recommendation {serverErrors.recommendation}</span>}
        </label>
        {canEdit && (
          <div className="btn-row">
            <button type="submit" className="btn btn-primary" disabled={Boolean(busy)}>
              {busy === 'assess' ? 'Saving…' : assessment ? 'Update assessment' : 'Save assessment'}
            </button>
          </div>
        )}
      </form>
    </section>
  );
}

function ReportPanel({ report, assessment, actions, status, busy, onGenerate, onRelease }) {
  const places = report?.content?.top_places || [];
  const missing = [!report && 'generate the report', !assessment && 'save a score'].filter(Boolean);
  return (
    <section className="card">
      <h2>Report: top 3 places</h2>
      {!report ? (
        <p className="muted">No report yet. Generate it to see the 3 best places for this profile.</p>
      ) : (
        <>
          <p className="muted small">
            Generated {formatDate(report.generated_at)}
            {report.released_at ? ` · released ${formatDate(report.released_at)}` : ' · draft, hidden from the customer'}
          </p>
          <ol className="places">
            {places.map((p) => (
              <li key={p.rank}>
                <div className="place-head">
                  <strong>{p.country}</strong>
                  <span className="place-score">{p.score}</span>
                </div>
                <div>{p.pathway}</div>
                {p.gaps?.length > 0 && <div className="muted small">Gaps: {p.gaps.join(', ')}</div>}
              </li>
            ))}
          </ol>
        </>
      )}
      {(actions.can_generate_report || actions.can_release) && (
        <div className="btn-row">
          {actions.can_generate_report && (
            <button type="button" className="btn" disabled={Boolean(busy)} onClick={onGenerate}>
              {busy === 'generate' ? 'Generating…' : report ? 'Regenerate report' : 'Generate report'}
            </button>
          )}
          <button type="button" className="btn btn-primary" disabled={Boolean(busy) || !actions.can_release} onClick={onRelease}>
            {busy === 'release' ? 'Releasing…' : 'Approve and release'}
          </button>
        </div>
      )}
      {status === 'in_review' && actions.can_generate_report && !actions.can_release && missing.length > 0 && (
        <p className="hint">To release: {missing.join(' and ')}.</p>
      )}
    </section>
  );
}

function RejectForm({ busy, onReject }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const tooShort = reason.trim().length < 10;

  if (!open) {
    return (
      <section className="card">
        <button type="button" className="btn btn-ghost danger-text" onClick={() => setOpen(true)}>Reject application…</button>
      </section>
    );
  }
  return (
    <section className="card">
      <h2>Reject application</h2>
      <form className="form" onSubmit={async (e) => {
        e.preventDefault();
        if (tooShort) return;
        if (!window.confirm('Reject this application? The customer will not get a report.')) return;
        if (await onReject(reason.trim())) setOpen(false);
      }}>
        <label>
          Reason for the customer
          <span className="hint">At least 10 characters. The customer sees this text.</span>
          <textarea maxLength={2000} value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
        <div className="btn-row">
          <button type="submit" className="btn btn-danger" disabled={Boolean(busy) || tooShort}>{busy === 'reject' ? 'Rejecting…' : 'Reject'}</button>
          <button type="button" className="btn" onClick={() => setOpen(false)}>Cancel</button>
        </div>
      </form>
    </section>
  );
}
