import { useState } from 'react';
import { ownerApi, STAFF_ROLES } from '../../api/ownerApi';
import Notice from '../../components/Notice';

// FR-AUTH-05: reviewer and owner accounts are created by the Business Owner, never by public signup.
export default function Staff() {
  const empty = { name: '', email: '', password: '', role: 'reviewer' };
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [created, setCreated] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true); setError(null); setCreated(null);
    try {
      const { user } = await ownerApi.createStaff(form);
      setCreated(user);
      setForm(empty);
    } catch (err) { setError(err); } finally { setBusy(false); }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Staff accounts</h1>
          <p className="muted">Create reviewer and owner accounts. Share the password with the person securely; they can use it to log in.</p>
        </div>
      </div>
      <form className="card form narrow-form" onSubmit={onSubmit} noValidate>
        <label>Full name
          <input value={form.name} onChange={set('name')} maxLength={100} autoComplete="off" />
        </label>
        <label>Email
          <input type="email" value={form.email} onChange={set('email')} autoComplete="off" />
        </label>
        <label>Temporary password
          <input type="password" value={form.password} onChange={set('password')} autoComplete="new-password" />
          <span className="hint">8 to 72 characters.</span>
        </label>
        <label>Role
          <select value={form.role} onChange={set('role')}>
            {STAFF_ROLES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
        </label>
        <Notice error={error} />
        <Notice kind="ok">{created && `Created ${created.role === 'reviewer' ? 'reviewer' : 'owner'} account for ${created.name} (${created.email}).`}</Notice>
        <div className="btn-row">
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
        </div>
      </form>
    </>
  );
}
