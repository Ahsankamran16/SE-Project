import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { CheckCircle2, Circle, Download, Trash2, Upload } from 'lucide-react';
import {
  DOC_TYPES, EDUCATION_LEVELS, LANGUAGE_LEVELS, customerApi, formatDate, getProfile, labelOf,
} from '../../api/customerApi';
import StatusBadge from '../../components/StatusBadge';
import Notice from '../../components/Notice';
import Loading from '../../components/Loading';

const ALLOWED_TYPES = ['application/pdf', 'image/png', 'image/jpeg'];
const MAX_BYTES = 5 * 1024 * 1024;
const PROFILE_ROWS = [
  ['full_name', 'Full name'], ['age', 'Age'], ['nationality', 'Nationality'], ['current_country', 'Current country'],
  ['education_level', 'Education'], ['years_experience', 'Years of experience'], ['occupation', 'Occupation'],
  ['language_level', 'Language level'], ['savings_usd', 'Savings (USD)'],
];

export default function ApplicationDetail() {
  const { id } = useParams();
  const location = useLocation();
  const fileRef = useRef(null);
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [flash, setFlash] = useState(location.state?.notice || '');
  const [docType, setDocType] = useState('passport');
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await customerApi.get(id));
      setLoadError(null);
    } catch (err) {
      setLoadError(err);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (loadError && !data) return (<><Notice error={loadError} /><Link to="/customer/applications">Back to my applications</Link></>);
  if (!data) return <Loading />;

  const { application: app, documents = [], payment } = data;
  const editable = ['draft', 'paid'].includes(app.status);
  const profile = getProfile(app);
  const submitted = ['submitted', 'in_review', 'released', 'rejected'].includes(app.status);
  const paid = app.status !== 'draft' || payment?.status === 'confirmed';
  const canSubmit = app.status === 'paid' && documents.length > 0;

  async function run(key, fn, successMessage) {
    setBusy(key);
    setActionError(null);
    setFlash('');
    try {
      await fn();
      if (successMessage) setFlash(successMessage);
      await load();
    } catch (err) {
      setActionError(err);
    } finally {
      setBusy('');
    }
  }

  function onUpload(e) {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) return setActionError(new Error('Choose a file first.'));
    if (!ALLOWED_TYPES.includes(file.type)) return setActionError(new Error('Only PDF, PNG or JPG files are accepted.'));
    if (file.size > MAX_BYTES) return setActionError(new Error('The file is larger than 5 MB.'));
    run('upload', async () => {
      await customerApi.uploadDocument(id, file, docType);
      fileRef.current.value = '';
    }, 'Document uploaded.');
  }

  const onDelete = (doc) => {
    if (window.confirm(`Delete ${doc.original_name || 'this document'}?`)) {
      run(`del-${doc.id}`, () => customerApi.deleteDocument(doc.id), 'Document deleted.');
    }
  };

  const steps = [
    ['Details saved', true],
    [`Documents uploaded (${documents.length})`, documents.length > 0],
    ['Payment confirmed', paid],
    ['Submitted for review', submitted],
    ['Report released', app.status === 'released'],
  ];

  return (
    <>
      <Link to="/customer/applications" className="back-link">← My applications</Link>
      <div className="page-head">
        <div>
          <h1>{app.title}</h1>
          <p className="muted">Created {formatDate(app.created_at || app.submitted_at)}</p>
        </div>
        <StatusBadge status={app.status} />
      </div>

      <Notice kind="ok">{flash}</Notice>
      <Notice error={actionError} />
      {app.status === 'rejected' && (
        <Notice kind="error">This application was rejected. Reason: {app.rejection_reason || 'No reason was given.'}</Notice>
      )}

      <div className="detail-grid">
        <section className="card">
          <h2>Progress</h2>
          <ul className="checklist">
            {steps.map(([label, done]) => (
              <li key={label} className={done ? 'done' : undefined}>
                {done ? <CheckCircle2 size={18} /> : <Circle size={18} />}{label}
              </li>
            ))}
          </ul>
          <div className="btn-row" style={{ marginTop: '1.1rem' }}>
            {app.status === 'draft' && <Link className="btn btn-primary" to={`/customer/applications/${id}/pay`}>Pay now</Link>}
            {app.status === 'paid' && (
              <button className="btn btn-primary" disabled={!canSubmit || busy === 'submit'}
                onClick={() => run('submit', () => customerApi.submit(id), 'Submitted. A reviewer will pick it up soon.')}>
                {busy === 'submit' ? 'Submitting…' : 'Submit for review'}
              </button>
            )}
            {app.status === 'released' && <Link className="btn btn-primary" to={`/customer/applications/${id}/report`}>View report</Link>}
            {editable && <Link className="btn" to={`/customer/applications/${id}/edit`}>Edit details</Link>}
          </div>
          {app.status === 'paid' && !canSubmit && <p className="hint">Upload at least one document to enable submitting.</p>}
        </section>

        <section className="card">
          <h2>Your details</h2>
          <table className="kv">
            <tbody>
              {PROFILE_ROWS.map(([key, label]) => (
                <tr key={key}>
                  <th>{label}</th>
                  <td>
                    {key === 'education_level' ? labelOf(EDUCATION_LEVELS, profile[key])
                      : key === 'language_level' ? labelOf(LANGUAGE_LEVELS, profile[key])
                      : profile[key] ?? '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      <section className="card">
        <h2>Documents</h2>
        {documents.length === 0 ? <p className="muted">No documents yet.</p> : (
          <ul className="docs">
            {documents.map((d) => (
              <li key={d.id}>
                <span>
                  <strong>{labelOf(DOC_TYPES, d.doc_type)}</strong><br />
                  <span className="muted small">{d.original_name || `Document ${d.id}`}</span>
                </span>
                <span className="btn-row">
                  <button className="btn" onClick={() => run(`dl-${d.id}`, () => customerApi.downloadDocument(d))} aria-label="Download"><Download size={16} /></button>
                  {editable && (
                    <button className="btn" onClick={() => onDelete(d)} disabled={busy === `del-${d.id}`} aria-label="Delete"><Trash2 size={16} /></button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}

        {editable && (
          <form className="form" onSubmit={onUpload} style={{ marginTop: '1rem' }}>
            <div className="upload-row">
              <label>
                Document type
                <select value={docType} onChange={(e) => setDocType(e.target.value)}>
                  {DOC_TYPES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                </select>
              </label>
              <label>
                File
                <input ref={fileRef} type="file" accept="application/pdf,image/png,image/jpeg" />
              </label>
              <button className="btn btn-primary" disabled={busy === 'upload'}><Upload size={16} />{busy === 'upload' ? 'Uploading…' : 'Upload'}</button>
            </div>
            <span className="hint">PDF, PNG or JPG, up to 5 MB.</span>
          </form>
        )}
      </section>
    </>
  );
}
