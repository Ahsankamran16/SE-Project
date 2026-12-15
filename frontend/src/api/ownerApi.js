// Business Owner endpoints (design.md section 5): dashboard, score configuration, staff accounts.
import { api } from './client';

export const ownerApi = {
  dashboard: () => api.get('/dashboard'),
  scoreConfig: () => api.get('/score-config'),
  saveCriteria: (criteria) => api.put('/score-config/criteria', { criteria }),
  createPathway: (body) => api.post('/score-config/pathways', body),
  updatePathway: (id, body) => api.patch(`/score-config/pathways/${id}`, body),
  createStaff: (body) => api.post('/users', body),
};

export const STAFF_ROLES = [['reviewer', 'Reviewer'], ['business_owner', 'Business Owner']];

export const money = (cents, currency = 'USD') =>
  (Number(cents || 0) / 100).toLocaleString(undefined, { style: 'currency', currency });
