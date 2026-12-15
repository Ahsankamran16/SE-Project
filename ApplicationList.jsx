import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { customerApi, formatDate, nextAction } from '../../api/customerApi';
import StatusBadge from '../../components/StatusBadge';
import Notice from '../../components/Notice';
import Loading from '../../components/Loading';
import EmptyState from '../../components/EmptyState';

const FILTERS = [
  ['all', 'All', null],
  ['open', 'Not submitted', ['draft', 'paid']],
  ['process', 'In process', ['submitted', 'in_review']],
  ['done', 'Completed', ['released', 'rejected']],
];

export default function ApplicationList() {
  const [apps, setApps] = useState(null);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    customerApi.list().then(setApps).catch(setError);
  }, []);

  if (error) return <Notice error={error} />;
  if (!apps) return <Loading />;

  const allowed = FILTERS.find(([key]) => key === filter)[2];
  const shown = allowed ? apps.filter((a) => allowed.includes(a.status)) : apps;

  return (
    <>
      <div className="page-head">
        <h1>My applications</h1>
        <Link to="/customer/apply" className="btn btn-primary">New application</Link>
      </div>

      <div className="chips" role="group" aria-label="Filter by status">
        {FILTERS.map(([key, label]) => (
          <button key={key} type="button" className="chip" aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}</button>
        ))}
      </div>

      {shown.length === 0 ? (
        <EmptyState
          title={apps.length === 0 ? 'No applications yet' : 'Nothing in this view'}
          text={apps.length === 0 ? 'Create an application to get started.' : 'Try a different filter.'}
        />
      ) : (
        <section className="card table-wrap">
          <table>
            <thead><tr><th>Title</th><th>Status</th><th>Created</th><th>Next step</th></tr></thead>
            <tbody>
              {shown.map((a) => {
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
        </section>
      )}
    </>
  );
}
