import { api } from './client';

export const EDUCATION_LEVELS = [
  ['high_school', 'High school'], ['diploma', 'Diploma'], ['bachelor', 'Bachelor'], ['master', 'Master'], ['phd', 'PhD'],
];
export const LANGUAGE_LEVELS = [
  ['none', 'None'], ['basic', 'Basic'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced'], ['native', 'Native'],
];
export const DOC_TYPES = [
  ['passport', 'Passport'], ['education_certificate', 'Education certificate'], ['employment_letter', 'Employment letter'],
  ['bank_statement', 'Bank statement'], ['language_certificate', 'Language certificate'], ['other', 'Other'],
];
export const PAYMENT_METHODS = [['card', 'Card'], ['bank_transfer', 'Bank transfer'], ['wallet', 'Wallet']];

export const labelOf = (list, value) => list.find(([v]) => v === value)?.[1] ?? value ?? '—';

/** Profile may come back as an object or as a JSON string (profile_json). */
export function getProfile(app) {
  let p = app?.profile ?? app?.profile_json ?? {};
  if (typeof p === 'string') { try { p = JSON.parse(p); } catch { p = {}; } }
  return p || {};
}

/** Report content may be in report.content or report.content_json (object or string). */
export function getReportContent(report) {
  let c = report?.content ?? report?.content_json ?? report ?? {};
  if (typeof c === 'string') { try { c = JSON.parse(c); } catch { c = {}; } }
  return c || {};
}

export function formatDate(v) {
  const d = v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—';
}

/** Turn an ApiError into a list of readable lines (message first, then validation details). */
export function errorLines(err) {
  const lines = [err?.message || 'Something went wrong.'];
  const d = err?.details;
  if (Array.isArray(d)) d.forEach((x) => lines.push(typeof x === 'string' ? x : x?.message || JSON.stringify(x)));
  else if (d && typeof d === 'object') Object.values(d).forEach((x) => lines.push(String(x)));
  return lines;
}

/** What should the customer do next with this application? */
export function nextAction(app) {
  const base = `/customer/applications/${app.id}`;
  switch (app.status) {
    case 'draft': return { label: 'Pay now', to: `${base}/pay` };
    case 'paid': return { label: 'Add documents and submit', to: base };
    case 'released': return { label: 'View report', to: `${base}/report` };
    case 'rejected': return { label: 'See reason', to: base };
    default: return { label: 'View status', to: base };
  }
}

export const customerApi = {
  list: () => api.get('/applications').then((d) => d.applications),
  get: (id) => api.get(`/applications/${id}`),
  create: (body) => api.post('/applications', body).then((d) => d.application),
  update: (id, body) => api.patch(`/applications/${id}`, body).then((d) => d.application),
  pay: (id, body) => api.post(`/applications/${id}/payment`, body),
  submit: (id) => api.post(`/applications/${id}/submit`),
  report: (id) => api.get(`/applications/${id}/report`),
  uploadDocument(id, file, docType) {
    const fd = new FormData();
    fd.append('doc_type', docType); // text field first, file last
    fd.append('file', file);
    return api.upload(`/applications/${id}/documents`, fd);
  },
  deleteDocument: (docId) => api.del(`/documents/${docId}`),
  downloadDocument: (doc) => api.download(`/documents/${doc.id}/download`, doc.original_name || `document-${doc.id}`),
};
