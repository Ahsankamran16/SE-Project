const bcrypt = require('bcryptjs');
const { badRequest, forbidden, conflict, unauthorized } = require('../middleware/errors');
const { ROLES, signToken } = require('../middleware/auth');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// bcrypt only uses the first 72 bytes of a password, so longer ones are rejected instead of silently cut.
const MAX_PASSWORD_BYTES = 72;

/** Validate account fields; returns the errors list. */
function accountErrors({ name, email, password, role }) {
  const errors = [];
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100) errors.push({ field: 'name', message: 'must be 2 to 100 characters' });
  if (typeof email !== 'string' || email.trim().length > 254 || !EMAIL_RE.test(email.trim())) errors.push({ field: 'email', message: 'must be a valid email (at most 254 characters)' });
  if (typeof password !== 'string' || password.length < 8) errors.push({ field: 'password', message: 'must be at least 8 characters' });
  else if (Buffer.byteLength(password) > MAX_PASSWORD_BYTES) errors.push({ field: 'password', message: `must be at most ${MAX_PASSWORD_BYTES} bytes` });
  if (!ROLES.includes(role)) errors.push({ field: 'role', message: `must be one of: ${ROLES.join(', ')}` });
  return errors;
}

function createAccount(models, { name, email, password, role }) {
  const normalized = email.trim().toLowerCase();
  if (models.users.findByEmail(normalized)) throw conflict('An account with this email already exists', 'EMAIL_TAKEN');
  return models.users.create({ name: name.trim(), email: normalized, passwordHash: bcrypt.hashSync(password, 10), role });
}

function signup(req, res) {
  const { models, config } = req.app.locals;
  const { role = 'customer' } = req.body || {};
  const errors = accountErrors({ ...req.body, role });
  if (errors.length) throw badRequest('Validation failed', errors);
  if (role !== 'customer' && !config.allowRoleSignup) throw forbidden('Only customer accounts can be created through signup');
  const user = createAccount(models, { ...req.body, role });
  res.status(201).json({ token: signToken(user, config), user: models.users.publicUser(user) });
}

/** Business Owner creates reviewer or owner accounts (staff are never self-registered). No token is returned. */
function createStaff(req, res) {
  const { models } = req.app.locals;
  const { role } = req.body || {};
  const errors = accountErrors({ ...req.body, role });
  if (role === 'customer') errors.push({ field: 'role', message: 'staff accounts must be reviewer or business_owner' });
  if (errors.length) throw badRequest('Validation failed', errors);
  res.status(201).json({ user: models.users.publicUser(createAccount(models, { ...req.body, role })) });
}

function login(req, res) {
  const { models, config, loginLimiter } = req.app.locals;
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string') throw badRequest('Email and password are required');
  const user = models.users.findByEmail(email.trim().toLowerCase());
  // Same message for unknown email and wrong password (no account enumeration).
  // Passwords over 72 bytes can never be valid: signup refuses them, and bcrypt would ignore the extra bytes.
  const ok = user && Buffer.byteLength(password) <= MAX_PASSWORD_BYTES && bcrypt.compareSync(password, user.password_hash);
  if (!ok) { loginLimiter.fail(req); throw unauthorized('Invalid email or password'); }
  loginLimiter.succeed(req);
  res.json({ token: signToken(user, config), user: models.users.publicUser(user) });
}

function me(req, res) {
  res.json({ user: req.user });
}

module.exports = { signup, login, me, createStaff };
