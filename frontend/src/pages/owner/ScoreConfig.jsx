import { useEffect, useState } from 'react';
import { ownerApi } from '../../api/ownerApi';
import { EDUCATION_LEVELS, LANGUAGE_LEVELS } from '../../api/customerApi';
import Notice from '../../components/Notice';
import Loading from '../../components/Loading';

// FR-SCORE (Business Owner only, BR-05). Changes apply to reports generated afterwards; released reports keep their content.

const BLANK = { country: '', name: '', description: '', ageMin: '25', ageMax: '40', education: 'bachelor', experience: '2', language: 'intermediate', funds: '10000', keywords: '' };

const toForm = (p) => ({
  country: p.country, name: p.name, description: p.description || '',
  ageMin: String(p.requirements.ideal_age[0]), ageMax: String(p.requirements.ideal_age[1]),
  education: p.requirements.education, experience: String(p.requirements.experience_years),
  language: p.requirements.language, funds: String(p.requirements.funds_usd),
  keywords: p.requirements.in_demand.join(', '),
});
const toBody = (f) => ({
  country: f.country.trim(), name: f.name.trim(), description: f.description.trim(),
  requirements: {
    ideal_age: [Number(f.ageMin), Number(f.ageMax)], education: f.education, experience_years: Number(f.experience),
    language: f.language, funds_usd: Number(f.funds),
    in_demand: f.keywords.split(',').map((k) => k.trim()).filter(Boolean),
  },
});

function PathwayForm({ initial, submitLabel, onSubmit, onCancel }) {
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError(null);
    try { await onSubmit(toBody(form)); } catch (err) { setError(err); setBusy(false); }
  }
  const select = (key, label, options) => (
    <label>{label}
      <select value={form[key]} onChange={set(key)}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
    </label>
  );
  return (
    <form className="form pathway-form" onSubmit={submit} noValidate>
      <div className="form-grid">
        <label>Country<input value={form.country} onChange={set('country')} maxLength={80} /></label>
        <label>Pathway name<input value={form.name} onChange={set('name')} maxLength={120} /></label>
      </div>
      <label>Description<input value={form.description} onChange={set('description')} maxLength={1000} /></label>
      <div className="form-grid">
        <label>Ideal age from<input type="number" value={form.ageMin} onChange={set('ageMin')} min={16} max={80} /></label>
        <label>Ideal age to<input type="number" value={form.ageMax} onChange={set('ageMax')} min={16} max={80} /></label>
        {select('education', 'Minimum education', EDUCATION_LEVELS)}
        {select('language', 'Minimum language level', LANGUAGE_LEVELS)}
        <label>Years of experience needed<input type="number" value={form.experience} onChange={set('experience')} min={0} max={60} /></label>
        <label>Funds needed (USD)<input type="number" value={form.funds} onChange={set('funds')} min={0} /></label>
      </div>
      <label>Occupations in demand
        <input value={form.keywords} onChange={set('keywords')} placeholder="software, nurse, engineer" />
        <span className="hint">Comma-separated keywords, matched against the customer's occupation.</span>
      </label>
      <Notice error={error} />
      <div className="btn-row">
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
        <button type="button" className="btn" onClick={onCancel} disabled={busy}>Cancel</button>
      </div>
    </form>
  );
}

export default function ScoreConfig() {
  const [data, setData] = useState(null);
  const [rows, setRows] = useState([]);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [adding, setAdding] = useState(false);

  const load = () => ownerApi.scoreConfig().then((d) => {
    setData(d);
    setRows(d.criteria.map((c) => ({ ...c, weight: String(c.weight) })));
  }).catch(setError);
  useEffect(() => { load(); }, []);

  if (error && !data) return <Notice error={error} />;
  if (!data) return <Loading />;

  const total = rows.filter((r) => r.active).reduce((s, r) => s + (Number(r.weight) || 0), 0);
  const share = (r) => (r.active && total > 0 ? Math.round(((Number(r.weight) || 0) / total) * 100) : 0);
  const setRow = (key, patch) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  async function saveCriteria() {
    setSaving(true); setError(null); setNotice(null);
    try {
      const res = await ownerApi.saveCriteria(rows.map((r) => ({ key: r.key, weight: Number(r.weight), label: r.label, active: r.active })));
      setData((d) => ({ ...d, criteria: res.criteria }));
      setRows(res.criteria.map((c) => ({ ...c, weight: String(c.weight) })));
      setNotice('Weights saved. They apply to reports generated from now on.');
    } catch (err) { setError(err); } finally { setSaving(false); }
  }

  // Switches at once so the click feels instant; rolls back if the server refuses.
  async function togglePathway(p) {
    setError(null); setNotice(null);
    const setActive = (active) => setData((d) => ({ ...d, pathways: d.pathways.map((x) => (x.id === p.id ? { ...x, active } : x)) }));
    setActive(!p.active);
    try {
      const { pathway } = await ownerApi.updatePathway(p.id, { active: !p.active });
      setData((d) => ({ ...d, pathways: d.pathways.map((x) => (x.id === p.id ? pathway : x)) }));
    } catch (err) { setActive(p.active); setError(err); }
  }

  async function savePathway(id, body) {
    const { pathway } = await ownerApi.updatePathway(id, body);
    setData((d) => ({ ...d, pathways: d.pathways.map((x) => (x.id === id ? pathway : x)) }));
    setEditingId(null);
    setNotice(`Saved ${pathway.country}: ${pathway.name}.`);
  }
  async function addPathway(body) {
    const { pathway } = await ownerApi.createPathway(body);
    setData((d) => ({ ...d, pathways: [...d.pathways, pathway] }));
    setAdding(false);
    setNotice(`Added ${pathway.country}: ${pathway.name}.`);
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Score configuration</h1>
          <p className="muted">Set how much each factor counts and which pathways are scored. Changes apply to reports generated afterwards; released reports do not change.</p>
        </div>
      </div>
      <Notice error={error} />
      <Notice kind="ok">{notice}</Notice>

      <section className="card">
        <h2>Criteria weights</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Criterion</th><th>Label</th><th>Weight</th><th>Share</th><th>Used in scoring</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key}>
                  <td><code>{r.key}</code></td>
                  <td><input aria-label={`Label for ${r.key}`} value={r.label} maxLength={60} onChange={(e) => setRow(r.key, { label: e.target.value })} /></td>
                  <td><input aria-label={`Weight for ${r.label}`} type="number" min={0} max={1000} value={r.weight} onChange={(e) => setRow(r.key, { weight: e.target.value })} className="num-input" /></td>
                  <td>{share(r)}%</td>
                  <td><input aria-label={`Use ${r.label} in scoring`} type="checkbox" checked={r.active} onChange={(e) => setRow(r.key, { active: e.target.checked })} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="hint">Weights are relative: only their share of the total matters. At least one criterion must stay active with a weight above 0.</p>
        <div className="btn-row"><button type="button" className="btn btn-primary" onClick={saveCriteria} disabled={saving}>{saving ? 'Saving…' : 'Save weights'}</button></div>
      </section>

      <section className="card">
        <div className="page-head" style={{ marginBottom: '0.5rem' }}>
          <h2>Pathways</h2>
          {!adding && <button type="button" className="btn" onClick={() => { setAdding(true); setEditingId(null); }}>Add pathway</button>}
        </div>
        {adding && <div className="subcard"><h3>New pathway</h3><PathwayForm initial={BLANK} submitLabel="Add pathway" onSubmit={addPathway} onCancel={() => setAdding(false)} /></div>}
        <div className="table-wrap">
          <table>
            <thead><tr><th>Country</th><th>Pathway</th><th>Scored</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
            <tbody>
              {data.pathways.map((p) => (
                <FragmentRow key={p.id} p={p} editing={editingId === p.id}
                  onToggle={() => togglePathway(p)} onEdit={() => { setEditingId(p.id); setAdding(false); }}
                  onSave={(body) => savePathway(p.id, body)} onCancel={() => setEditingId(null)} />
              ))}
            </tbody>
          </table>
        </div>
        <p className="hint">Pathways are never deleted. Turn one off to stop scoring it.</p>
      </section>
    </>
  );
}

function FragmentRow({ p, editing, onToggle, onEdit, onSave, onCancel }) {
  return (
    <>
      <tr className={p.active ? undefined : 'row-off'}>
        <td>{p.country}</td>
        <td>{p.name}</td>
        <td><input type="checkbox" checked={p.active} onChange={onToggle} aria-label={`Score ${p.country}: ${p.name}`} /></td>
        <td><button type="button" className="btn" onClick={onEdit} aria-label={`Edit ${p.country}: ${p.name}`}>Edit</button></td>
      </tr>
      {editing && (
        <tr><td colSpan={4}><PathwayForm initial={toForm(p)} submitLabel="Save pathway" onSubmit={onSave} onCancel={onCancel} /></td></tr>
      )}
    </>
  );
}
