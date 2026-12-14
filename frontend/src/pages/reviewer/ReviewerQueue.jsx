// Reviewer work queue (T-E4, FR-REV): waiting / mine / done tabs.
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { reviewerApi, StatusBadge, formatDate } from './reviewerApi';

const TABS = [
  { scope: 'waiting', label: 'Waiting', empty: 'No applications are waiting for review.' },
  { scope: 'mine', label: 'My reviews', empty: 'You have no applications in review. Claim one from Waiting.' },
  { scope: 'done', label: 'Completed', empty: 'You have not completed any reviews yet.' },
];

export default function ReviewerQueue() {
  const [params, setParams] = useSearchParams();
  const scope = TABS.some((t) => t.scope === params.get('tab')) ? params.get('tab') : 'waiting';
  const tab = TABS.find((t) => t.scope === scope);
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await reviewerApi.queue(scope));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => { load(); }, [load]);

  async function claim(id) {
    setClaiming(id);
    setError('');
    try {
      await reviewerApi.claim(id);
      navigate(`/reviewer/applications/${id}`);
    } catch (err) {
      setError(err.message);
      setClaiming(null);
      load();
    }
  }

  return (
    <>
      <div className="queue-head">
        <h1>Review queue</h1>
        <button type="button" className="btn" onClick={load} disabled={loading}>Refresh</button>
      </div>

      <div className="tabs" role="tablist" aria-label="Queue">
        {TABS.map((t) => (
          <button
            key={t.scope}
            type="button"
            role="tab"
            aria-selected={t.scope === scope}
            className={`tab ${t.scope === scope ? 'tab-active' : ''}`}
            onClick={() => setParams({ tab: t.scope })}
          >
            {t.label}
            {data?.counts && <span className="tab-count">{data.counts[t.scope]}</span>}
          </button>
        ))}
      </div>

      {error && <p className="notice notice-error" role="alert">{error}</p>}

      <section className="card">
        {loading && !data ? (
          <p className="muted">Loading…</p>
        ) : data?.scope === scope && data.applications.length === 0 ? (
          <p className="muted">{tab.empty}</p>
        ) : data?.scope === scope ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Application</th>
                  <th>Customer</th>
                  <th>Submitted</th>
                  <th>Documents</th>
                  <th>Score</th>
                  <th>Report</th>
                  <th>Status</th>
                  <th><span className="visually-hidden">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {data.applications.map((a) => (
                  <tr key={a.id}>
                    <td>{a.id}</td>
                    <td><Link to={`/reviewer/applications/${a.id}`}>{a.title}</Link></td>
                    <td>{a.customer_name}<div className="muted small">{a.customer_email}</div></td>
                    <td>{formatDate(a.submitted_at)}</td>
                    <td>{a.document_count}</td>
                    <td>{a.assessment_score ?? '–'}</td>
                    <td>{a.has_report ? 'Generated' : '–'}</td>
                    <td><StatusBadge status={a.status} /></td>
                    <td>
                      {scope === 'waiting' ? (
                        <button type="button" className="btn btn-primary" disabled={claiming !== null} onClick={() => claim(a.id)}>
                          {claiming === a.id ? 'Claiming…' : 'Claim'}
                        </button>
                      ) : (
                        <Link className="btn" to={`/reviewer/applications/${a.id}`}>{scope === 'mine' ? 'Continue' : 'View'}</Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
    </>
  );
}
