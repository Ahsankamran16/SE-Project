import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ownerApi, money } from '../../api/ownerApi';
import Notice from '../../components/Notice';
import Loading from '../../components/Loading';

const STATUS_LABEL = { draft: 'Draft', paid: 'Paid', submitted: 'Waiting for a reviewer', in_review: 'In review', released: 'Report released', rejected: 'Rejected' };

// FR-DASH-02: assessments done and in process, pending payment, revenue, customers.
export default function OwnerDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    ownerApi.dashboard().then((r) => setData(r.dashboard)).catch(setError);
  }, []);

  if (error) return <Notice error={error} />;
  if (!data) return <Loading />;

  const stats = [
    ['Assessments done', data.assessments_done],
    ['In process', data.assessments_in_process],
    ['Awaiting submission', data.awaiting_submission],
    ['Customers', data.total_customers],
    ['Payments confirmed', data.payments_confirmed],
    ['Revenue (test payments)', money(data.revenue_cents)],
    ['Average reviewer score', data.average_reviewer_score ?? '—'],
  ];
  const total = Object.values(data.by_status).reduce((a, b) => a + b, 0);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Business dashboard</h1>
          <p className="muted">Workload, revenue and assessment results at a glance.</p>
        </div>
        <Link to="/owner/score-config" className="btn btn-cta">Score configuration</Link>
      </div>

      <div className="stats">
        {stats.map(([label, value]) => (
          <div className="stat" key={label}>
            <div className="stat-value">{value}</div>
            <div className="stat-label">{label}</div>
          </div>
        ))}
      </div>

      <section className="card">
        <h2>Applications by status</h2>
        {total === 0 ? <p className="muted">No applications yet. This fills in once customers apply.</p> : (
          <div className="status-bars">
            {Object.entries(data.by_status).map(([status, n]) => (
              <div className="status-row" key={status}>
                <span>{STATUS_LABEL[status] ?? status}</span>
                <div className="bar" role="img" aria-label={`${STATUS_LABEL[status] ?? status}: ${n}`}>
                  <span style={{ width: `${(n / total) * 100}%` }} />
                </div>
                <strong>{n}</strong>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
