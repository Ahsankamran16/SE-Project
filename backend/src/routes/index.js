const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { authenticate, requireRole } = require('../middleware/auth');
const { badRequest, conflict } = require('../middleware/errors');
const { getVisibleApplication } = require('../services/access');
const auth = require('../controllers/authController');
const apps = require('../controllers/applicationController');
const docs = require('../controllers/documentController');
const reports = require('../controllers/reportController');
const dashboard = require('../controllers/dashboardController');
const review = require('../controllers/reviewerController');
const aiDraft = require('../controllers/aiDraftController');
const scoreConfig = require('../controllers/scoreConfigController');

const ALLOWED_TYPES = { 'application/pdf': ['.pdf'], 'image/png': ['.png'], 'image/jpeg': ['.jpg', '.jpeg'] };

function createUpload(config) {
  fs.mkdirSync(config.uploadDir, { recursive: true });
  return multer({
    storage: multer.diskStorage({
      destination: config.uploadDir,
      filename: (req, file, cb) => cb(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`),
    }),
    limits: { fileSize: config.maxUploadBytes, files: 1 },
    fileFilter: (req, file, cb) => {
      const exts = ALLOWED_TYPES[file.mimetype];
      if (!exts || !exts.includes(path.extname(file.originalname).toLowerCase())) return cb(badRequest('Only PDF, PNG and JPG files are allowed'));
      cb(null, true);
    },
  });
}

/** Runs before multer so rejected requests never write a file. */
function loadEditableApplication(req, res, next) {
  const application = getVisibleApplication(req);
  if (!['draft', 'paid'].includes(application.status)) throw conflict('Documents can only be added before submission', 'NOT_EDITABLE');
  req.application = application;
  next();
}

module.exports = function buildRouter(config) {
  const r = express.Router();
  const upload = createUpload(config);
  const customer = requireRole('customer');
  const reviewer = requireRole('reviewer');
  const owner = requireRole('business_owner');

  r.get('/health', (req, res) => res.json({ status: 'ok' }));

  // Auth
  r.post('/auth/signup', auth.signup);
  r.post('/auth/login', (req, res, next) => req.app.locals.loginLimiter.check(req, res, next), auth.login);
  r.get('/auth/me', authenticate, auth.me);

  // Staff accounts: Business Owner only (public signup creates customers)
  r.post('/users', authenticate, requireRole('business_owner'), auth.createStaff);

  // Applications (customer owns; reviewer/owner read)
  r.post('/applications', authenticate, customer, apps.create);
  r.get('/applications', authenticate, apps.list);
  r.get('/applications/:id', authenticate, apps.get);
  r.patch('/applications/:id', authenticate, customer, apps.update);
  r.post('/applications/:id/payment', authenticate, customer, apps.pay);
  r.post('/applications/:id/submit', authenticate, customer, apps.submit);

  // Documents
  r.post('/applications/:id/documents', authenticate, customer, loadEditableApplication, upload.single('file'), docs.upload);
  r.get('/applications/:id/documents', authenticate, docs.list);
  r.get('/documents/:docId/download', authenticate, docs.download);
  r.delete('/documents/:docId', authenticate, customer, docs.remove);

  // Report + release gate
  r.post('/applications/:id/report/generate', authenticate, reviewer, reports.generate);
  r.post('/applications/:id/report/release', authenticate, reviewer, reports.release);
  r.get('/applications/:id/report', authenticate, reports.get);

  // Reviewer (T-E3): queue, claim, review data, assessment score, reject
  const staff = requireRole('reviewer', 'business_owner');
  r.get('/reviewer/queue', authenticate, reviewer, review.queue);
  r.post('/applications/:id/claim', authenticate, reviewer, review.claim);
  r.get('/applications/:id/review', authenticate, staff, review.reviewData);
  r.get('/applications/:id/assessment', authenticate, staff, review.getAssessment);
  r.put('/applications/:id/assessment', authenticate, reviewer, review.saveAssessment);
  r.post('/applications/:id/reject', authenticate, reviewer, review.reject);

  // Optional AI draft for the reviewer (never visible to customers, never scores or releases)
  r.post('/applications/:id/ai-draft', authenticate, reviewer, aiDraft.generate);
  r.get('/applications/:id/ai-draft', authenticate, staff, aiDraft.get);

  // Score configuration (T-B3): Business Owner only
  r.get('/score-config', authenticate, owner, scoreConfig.get);
  r.put('/score-config/criteria', authenticate, owner, scoreConfig.updateCriteria);
  r.post('/score-config/pathways', authenticate, owner, scoreConfig.createPathway);
  r.patch('/score-config/pathways/:id', authenticate, owner, scoreConfig.updatePathway);

  // Dashboards (content depends on the caller's role)
  r.get('/dashboard', authenticate, dashboard.get);

  return r;
};
