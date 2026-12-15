import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { HOME_BY_ROLE } from '../../components/Layout';
import { api } from '../../api/client';
import Notice from '../../components/Notice';

// Public signup is for customers only. We never send a role, so the backend uses its default (customer).
export default function Signup() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={HOME_BY_ROLE[user.role]} replace />;

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  function validate() {
    const e = {};
    const name = form.name.trim();
    if (!name) e.name = 'Enter your full name.';
    else if (name.length > 100) e.name = 'Name must be 100 characters or fewer.';
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) e.email = 'Enter a valid email address.';
    if (form.password.length < 8) e.password = 'Use at least 8 characters.';
    else if (form.password.length > 72) e.password = 'Use 72 characters or fewer.';
    if (form.confirm !== form.password) e.confirm = 'Passwords do not match.';
    return e;
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError(null);
    const v = validate();
    setFieldErrors(v);
    if (Object.keys(v).length) return;
    setBusy(true);
    try {
      await api.post('/auth/signup', { name: form.name.trim(), email: form.email.trim(), password: form.password });
      const u = await login(form.email.trim(), form.password); // sign in right after signup
      navigate(HOME_BY_ROLE[u.role], { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card narrow">
      <h1>Create your account</h1>
      <p className="muted">Start a relocation assessment in a few minutes.</p>
      <form onSubmit={onSubmit} className="form" noValidate>
        <label>
          Full name
          <input value={form.name} onChange={set('name')} autoComplete="name" maxLength={100} aria-invalid={!!fieldErrors.name} />
          {fieldErrors.name && <span className="field-error">{fieldErrors.name}</span>}
        </label>
        <label>
          Email
          <input type="email" value={form.email} onChange={set('email')} autoComplete="email" aria-invalid={!!fieldErrors.email} />
          {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
        </label>
        <label>
          Password
          <input type="password" value={form.password} onChange={set('password')} autoComplete="new-password" aria-invalid={!!fieldErrors.password} />
          <span className="hint">8 to 72 characters.</span>
          {fieldErrors.password && <span className="field-error">{fieldErrors.password}</span>}
        </label>
        <label>
          Confirm password
          <input type="password" value={form.confirm} onChange={set('confirm')} autoComplete="new-password" aria-invalid={!!fieldErrors.confirm} />
          {fieldErrors.confirm && <span className="field-error">{fieldErrors.confirm}</span>}
        </label>
        <Notice error={error} />
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
      </form>
      <p className="muted small">Already have an account? <Link to="/login">Log in</Link></p>
    </section>
  );
}
