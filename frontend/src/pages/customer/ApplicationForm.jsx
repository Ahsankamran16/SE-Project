import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { EDUCATION_LEVELS, LANGUAGE_LEVELS, customerApi, getProfile } from '../../api/customerApi';
import Notice from '../../components/Notice';
import Loading from '../../components/Loading';

const EMPTY = {
  title: '', full_name: '', age: '', nationality: '', current_country: '',
  education_level: 'bachelor', years_experience: '', occupation: '', language_level: 'intermediate', savings_usd: '',
};

// Used for both "new" (/customer/apply) and "edit" (/customer/applications/:id/edit).
export default function ApplicationForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(Boolean(id));
  const [locked, setLocked] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    customerApi.get(id)
      .then(({ application }) => {
        if (!['draft', 'paid'].includes(application.status)) setLocked(true);
        const p = getProfile(application);
        setForm({ ...EMPTY, title: application.title ?? '', ...Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v ?? ''])) });
      })
      .catch(setError)
      .finally(() => setLoading(false));
  }, [id]);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  // Same limits as the server rules (design.md section 8) so users see problems before submitting.
  function validate() {
    const e = {};
    const text = (key, label, max) => {
      const v = String(form[key]).trim();
      if (!v) e[key] = `Enter ${label}.`;
      else if (v.length > max) e[key] = `Use ${max} characters or fewer.`;
    };
    text('title', 'a title', 120);
    text('full_name', 'your full name', 100);
    text('nationality', 'your nationality', 60);
    text('current_country', 'your current country', 60);
    text('occupation', 'your occupation', 80);
    const num = (key, label, min, max) => {
      const raw = String(form[key]).trim();
      const n = Number(raw);
      if (raw === '' || Number.isNaN(n)) e[key] = `Enter ${label}.`;
      else if (n < min || (max !== undefined && n > max)) e[key] = max !== undefined ? `Must be between ${min} and ${max}.` : `Must be ${min} or more.`;
    };
    num('age', 'your age', 16, 80);
    num('years_experience', 'your years of experience', 0, 60);
    num('savings_usd', 'your savings in USD', 0);
    return e;
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError(null);
    const v = validate();
    setFieldErrors(v);
    if (Object.keys(v).length) return;
    const profile = {
      full_name: form.full_name.trim(),
      age: Number(form.age),
      nationality: form.nationality.trim(),
      current_country: form.current_country.trim(),
      education_level: form.education_level,
      years_experience: Number(form.years_experience),
      occupation: form.occupation.trim(),
      language_level: form.language_level,
      savings_usd: Number(form.savings_usd),
    };
    setBusy(true);
    try {
      const app = id
        ? await customerApi.update(id, { title: form.title.trim(), profile })
        : await customerApi.create({ title: form.title.trim(), profile });
      navigate(`/customer/applications/${app.id}`, { state: { notice: id ? 'Changes saved.' : 'Application created. Next: add documents and pay.' } });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Loading />;
  if (locked) {
    return (
      <>
        <Notice kind="warn">This application has been submitted, so it can no longer be edited.</Notice>
        <Link to={`/customer/applications/${id}`}>Back to application</Link>
      </>
    );
  }

  const field = (key, label, props = {}) => (
    <label>
      {label}
      <input value={form[key]} onChange={set(key)} aria-invalid={!!fieldErrors[key]} {...props} />
      {fieldErrors[key] && <span className="field-error">{fieldErrors[key]}</span>}
    </label>
  );
  const select = (key, label, options) => (
    <label>
      {label}
      <select value={form[key]} onChange={set(key)}>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  );

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{id ? 'Edit application' : 'New application'}</h1>
          <p className="muted">Tell us about yourself. You can add documents and pay on the next screen.</p>
        </div>
      </div>
      <form className="card form" onSubmit={onSubmit} noValidate>
        <fieldset className="form-section">
          <legend>Application</legend>
          {field('title', 'Title', { maxLength: 120, placeholder: 'e.g. Relocation assessment 2027' })}
        </fieldset>

        <fieldset className="form-section">
          <legend>About you</legend>
          <div className="form-grid">
            {field('full_name', 'Full name', { maxLength: 100, autoComplete: 'name' })}
            {field('age', 'Age', { type: 'number', min: 16, max: 80, inputMode: 'numeric' })}
            {field('nationality', 'Nationality', { maxLength: 60 })}
            {field('current_country', 'Current country', { maxLength: 60 })}
          </div>
        </fieldset>

        <fieldset className="form-section">
          <legend>Skills and funds</legend>
          <div className="form-grid">
            {select('education_level', 'Education level', EDUCATION_LEVELS)}
            {select('language_level', 'Language level', LANGUAGE_LEVELS)}
            {field('occupation', 'Occupation', { maxLength: 80 })}
            {field('years_experience', 'Years of experience', { type: 'number', min: 0, max: 60, inputMode: 'numeric' })}
            {field('savings_usd', 'Savings (USD)', { type: 'number', min: 0, inputMode: 'numeric' })}
          </div>
        </fieldset>

        <Notice error={error} />
        <div className="btn-row">
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : id ? 'Save changes' : 'Create application'}</button>
          <Link className="btn" to={id ? `/customer/applications/${id}` : '/customer/applications'}>Cancel</Link>
        </div>
      </form>
    </>
  );
}
