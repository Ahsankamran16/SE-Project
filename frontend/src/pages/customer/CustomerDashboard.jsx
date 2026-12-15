import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { customerApi, formatDate, nextAction } from '../../api/customerApi';
import { useAuth } from '../../context/AuthContext';
import StatusBadge from '../../components/StatusBadge';
import Notice from '../../components/Notice';
import Loading from '../../components/Loading';
import EmptyState from '../../components/EmptyState';

// Stats are counted from GET /applications (the customer only receives their own).
export default function CustomerDashboard() {
  const { user } = useAuth();
  const [apps, setApps] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    customerApi.list().then(setApps).catch(setError);
  }, []);

  if (error) return <Notice error={error} />;
  if (!apps) return <Loading />;

  const count = (...s) => apps.filter((a) => s.includes(a.status)).length;
  const stats = [
    ['Total applications', apps.length],
    ['Not submitted yet', count('draft', 'paid')],
    ['In process', count('submitted', 'in_review')],
    ['Completed', count('released', 'rejected')],
  ];
  const recent = [...apps].sort((a, b) => b.id - a.id).slice(0, 5);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Welcome{user?.name ? `, ${user.name.split(' ')[0]}` : ''}</h1>
          <p className="muted">Track your assessments and open your reports here.</p>
        </div>
        <Link to="/customer/apply" className="btn btn-primary">New application</Link>
      </div>

      <div className="stats">
        {stats.map(([label, value]) => (
          <div className="stat" key={label}>
            <div className="stat-value">{value}</div>
            <div className="stat-label">{label}</div>
          </div>
        ))}
      </div>

      {apps.length === 0 ? (
        <EmptyState title="No applications yet" text="Create your first application to get your top 3 relocation options.">
          <Link to="/customer/apply" className="btn btn-primary">Start an application</Link>
        </EmptyState>
      ) : (
        <section className="card">
          <h2>Recent applications</h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Title</th><th>Status</th><th>Created</th><th>Next step</th></tr></thead>
              <tbody>
                {recent.map((a) => {
                  const next = nextAction(a);
                  return (
                    <tr key={a.id}>
                      <td><Link to={`/customer/applications/${a.id}`}>{a.title}</Link></td>
                      <td><StatusBadge status={a.status} /></td>
                      <td>{formatDate(a.created_at || a.submitted_at)}</td>
                      <td><Link to={next.to}>{next.label}</Link></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
