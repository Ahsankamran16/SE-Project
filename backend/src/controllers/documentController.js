const fs = require('fs');
const path = require('path');
const { badRequest, conflict, notFound } = require('../middleware/errors');
const { getVisibleApplication } = require('../services/access');

const DOC_TYPES = ['passport', 'education_certificate', 'employment_letter', 'bank_statement', 'language_certificate', 'other'];
const MAX_DOCS = 15;

function upload(req, res) {
  const { models, config } = req.app.locals;
  const application = req.application; // set by loadEditableApplication middleware
  const discard = () => req.file && fs.promises.unlink(req.file.path).catch(() => {});
  if (!req.file) throw badRequest('A file is required (multipart field "file")');
  const docType = req.body?.doc_type || 'other';
  if (!DOC_TYPES.includes(docType)) { discard(); throw badRequest('Validation failed', [{ field: 'doc_type', message: `must be one of: ${DOC_TYPES.join(', ')}` }]); }
  if (models.documents.countByApplication(application.id) >= MAX_DOCS) { discard(); throw conflict(`At most ${MAX_DOCS} documents per application`, 'TOO_MANY_DOCUMENTS'); }
  const doc = models.documents.add({
    applicationId: application.id, docType, originalName: path.basename(req.file.originalname),
    storedName: req.file.filename, mimeType: req.file.mimetype, sizeBytes: req.file.size,
  });
  const { stored_name, ...publicDoc } = doc;
  res.status(201).json({ document: publicDoc });
}

function list(req, res) {
  const application = getVisibleApplication(req);
  res.json({ documents: req.app.locals.models.documents.listByApplication(application.id) });
}

function loadDocument(req) {
  const { models } = req.app.locals;
  const doc = Number.isInteger(Number(req.params.docId)) ? models.documents.findById(Number(req.params.docId)) : null;
  if (!doc) throw notFound('Document not found');
  const application = getVisibleApplication(req, doc.application_id); // enforces ownership / staff visibility
  return { doc, application };
}

function download(req, res, next) {
  const { config } = req.app.locals;
  const { doc } = loadDocument(req);
  res.download(path.join(config.uploadDir, doc.stored_name), doc.original_name, (err) => err && next(notFound('File is missing on the server')));
}

function remove(req, res) {
  const { models, config } = req.app.locals;
  const { doc, application } = loadDocument(req);
  if (!['draft', 'paid'].includes(application.status)) throw conflict('Documents cannot be removed after submission', 'NOT_EDITABLE');
  models.documents.remove(doc.id);
  fs.promises.unlink(path.join(config.uploadDir, doc.stored_name)).catch(() => {});
  res.status(204).end();
}

module.exports = { upload, list, download, remove, DOC_TYPES };
