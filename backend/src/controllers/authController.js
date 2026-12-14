const bcrypt = require('bcryptjs');
const { badRequest, forbidden, conflict, unauthorized } = require('../middleware/errors');
const { ROLES, signToken } = require('../middleware/auth');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function signup(req, res) {
  const { models, config } = req.app.locals;
  const { name, email, password, role = 'customer' } = req.body || {};
  const errors = [];
  if (typeof name !== 'string' || name.trim().length < 2) errors.push({ field: 'name', message: 'must be at least 2 characters' });
  if (typeof email !== 'string' || !EMAIL_RE.test(email.trim())) errors.push({ field: 'email', message: 'must be a valid email' });
  if (typeof password !== 'string' || password.length < 8) errors.push({ field: 'password', message: 'must be at least 8 characters' });
  if (!ROLES.includes(role)) errors.push({ field: 'role', message: `must be one of: ${ROLES.join(', ')}` });
  if (errors.length) throw badRequest('Validation failed', errors);
  if (role !== 'customer' && !config.allowRoleSignup) throw forbidden('Only customer accounts can be created through signup');

  const normalized = email.trim().toLowerCase();
  if (models.users.findByEmail(normalized)) throw conflict('An account with this email already exists', 'EMAIL_TAKEN');

  const user = models.users.create({ name: name.trim(), email: normalized, passwordHash: bcrypt.hashSync(password, 10), role });
  res.status(201).json({ token: signToken(user, config), user: models.users.publicUser(user) });
}

function login(req, res) {
  const { models, config } = req.app.locals;
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string') throw badRequest('Email and password are required');
  const user = models.users.findByEmail(email.trim().toLowerCase());
  // Same message for unknown email and wrong password (no account enumeration).
  if (!user || !bcrypt.compareSync(password, user.password_hash)) throw unauthorized('Invalid email or password');
  res.json({ token: signToken(user, config), user: models.users.publicUser(user) });
}

function me(req, res) {
  res.json({ user: req.user });
}

module.exports = { signup, login, me };
