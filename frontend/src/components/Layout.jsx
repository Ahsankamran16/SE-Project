import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const HOME_BY_ROLE = { customer: '/customer', reviewer: '/reviewer', business_owner: '/owner' };
const ROLE_LABEL = { customer: 'Customer', reviewer: 'Reviewer', business_owner: 'Business Owner' };

/** Route guard: must be logged in and have one of `roles`. Wrong role goes to its own home. */
export function RequireRole({ roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <p className="muted pad">Loading…</p>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!roles.includes(user.role)) return <Navigate to={HOME_BY_ROLE[user.role] || '/login'} replace />;
  return <Outlet />;
}

export function Layout() {
  const { user, logout } = useAuth();
  return (
    <div className="app">
      <header className="topbar">
        <Link to={user ? HOME_BY_ROLE[user.role] : '/login'} className="brand">Relocation Assessment</Link>
        {user && (
          <div className="topbar-user">
            <span>{user.name} <span className="muted">· {ROLE_LABEL[user.role]}</span></span>
            <button type="button" className="btn btn-ghost" onClick={logout}>Log out</button>
          </div>
        )}
      </header>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}

/** Shown for role areas another teammate owns that are not built yet. */
export function Placeholder({ title }) {
  return (
    <section className="card">
      <h1>{title}</h1>
      <p className="muted">This area is not built yet.</p>
    </section>
  );
}
