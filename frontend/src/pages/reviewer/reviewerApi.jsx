// Reviewer endpoints (design.md section 5, T-E3).
import { api } from '../../api/client';

export const reviewerApi = {
  queue: (scope) => api.get(`/reviewer/queue?scope=${encodeURIComponent(scope)}`),
  review: (id) => api.get(`/applications/${id}/review`),
  claim: (id) => api.post(`/applications/${id}/claim`),
  saveAssessment: (id, body) => api.put(`/applications/${id}/assessment`, body),
  reject: (id, reason) => api.post(`/applications/${id}/reject`, { reason }),
  generateReport: (id) => api.post(`/applications/${id}/report/generate`),
  releaseReport: (id) => api.post(`/applications/${id}/report/release`),
  aiDraft: (id) => api.get(`/applications/${id}/ai-draft`),
  generateAiDraft: (id) => api.post(`/applications/${id}/ai-draft`),
  downloadDocument: (doc) => api.download(`/documents/${doc.id}/download`, doc.original_name),
};

export const STATUS_LABEL = {
  submitted: 'Waiting',
  in_review: 'In review',
  released: 'Released',
  rejected: 'Rejected',
};

export function StatusBadge({ status }) {
  return <span className={`badge badge-${status}`}>{STATUS_LABEL[status] || status}</span>;
}

/** "2026-12-13 10:15:00" (UTC from SQLite) -> local date and time */
export function formatDate(sqlDate) {
  if (!sqlDate) return '–';
  const d = new Date(`${sqlDate.replace(' ', 'T')}Z`);
  return Number.isNaN(d.getTime()) ? sqlDate : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}
