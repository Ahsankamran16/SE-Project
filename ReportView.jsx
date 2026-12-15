import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Printer } from 'lucide-react';
import { customerApi, getReportContent } from '../../api/customerApi';
import Notice from '../../components/Notice';
import Loading from '../../components/Loading';

export default function ReportView() {
  const { id } = useParams();
  const [state, setState] = useState({ status: 'loading' });

  useEffect(() => {
    customerApi.report(id)
      .then((data) => setState({ status: 'ready', data }))
      .catch(async (err) => {
        // 409 APPLICATION_REJECTED: also fetch the application so we can show the reason.
        if (err.code === 'APPLICATION_REJECTED') {
          const d = await customerApi.get(id).catch(() => null);
          return setState({ status: 'rejected', reason: d?.application?.rejection_reason });
        }
        if (err.status === 403) return setState({ status: 'pending' });
        setState({ status: 'error', error: err });
      });
  }, [id]);

  const back = <Link to={`/customer/applications/${id}`} className="back-link no-print">← Back to application</Link>;

  if (state.status === 'loading') return <Loading label="Loading your report…" />;
  if (state.status === 'pending') return (<>{back}<Notice kind="warn">Your report is not released yet. A reviewer must approve it first.</Notice></>);
  if (state.status === 'rejected') return (<>{back}<Notice>This application was rejected, so there is no report. Reason: {state.reason || 'No reason was given.'}</Notice></>);
  if (state.status === 'error') return (<>{back}<Notice error={state.error} /></>);

  const { report, assessment } = state.data;
  const content = getReportContent(report);
  const top = content.top_places ?? [];
  const others = content.other_options ?? [];

  return (
    <>
      {back}
      <div className="page-head">
        <div>
          <h1>Your relocation report</h1>
          <p className="muted">Reviewed and approved by an assessor.</p>
        </div>
        <button className="btn no-print" onClick={() => window.print()}><Printer size={16} />Print or save as PDF</button>
      </div>

      {assessment && (
        <section className="card report-summary">
          <div className="score-big">{assessment.score}<small> / 100</small></div>
          <div>
            <h2>Reviewer assessment</h2>
            {assessment.recommendation && <p style={{ margin: 0 }}><strong>{assessment.recommendation}</strong></p>}
            {assessment.comments && <p className="muted" style={{ margin: '0.25rem 0 0' }}>{assessment.comments}</p>}
          </div>
        </section>
      )}

      <h2 style={{ margin: '1.5rem 0 0.75rem' }}>Your top {top.length || 3} places</h2>
      {top.length === 0 && <Notice kind="warn">This report has no destinations listed.</Notice>}
      {top.map((p, i) => (
        <article className="place-card" key={p.pathway_id ?? i}>
          <div className="rank" aria-label={`Rank ${i + 1}`}>{i + 1}</div>
          <div>
            <div className="place-top">
              <h3>{p.country}<span className="muted" style={{ fontWeight: 500, fontSize: '1rem' }}> · {p.pathway}</span></h3>
              <span className="score">{p.score}<span className="muted small"> match</span></span>
            </div>
            {p.description && <p className="muted" style={{ margin: '0.35rem 0 0' }}>{p.description}</p>}
            {Array.isArray(p.breakdown) && (
              <ul className="bars">
                {p.breakdown.map((b) => (
                  <li className="bar-row" key={b.key}>
                    <span>{b.label}</span>
                    <span className="bar"><span className={b.fit < 60 ? 'low' : undefined} style={{ width: `${Math.max(0, Math.min(100, b.fit))}%` }} /></span>
                    <span className="muted">{b.fit}</span>
                  </li>
                ))}
              </ul>
            )}
            {p.gaps?.length > 0 && <p className="gap-list">Weak points: {p.gaps.join(', ')}</p>}
          </div>
        </article>
      ))}

      {others.length > 0 && (
        <section className="card">
          <h2>Other options</h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Country</th><th>Pathway</th><th>Match</th></tr></thead>
              <tbody>{others.map((o, i) => <tr key={o.pathway_id ?? i}><td>{o.country}</td><td>{o.pathway}</td><td>{o.score}</td></tr>)}</tbody>
            </table>
          </div>
        </section>
      )}

      <p className="muted small">This assessment is guidance only. It is not legal or immigration advice and does not guarantee any visa outcome.</p>
    </>
  );
}
