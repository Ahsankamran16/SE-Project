const jwt = require('jsonwebtoken');
const { unauthorized, forbidden } = require('./errors');

const ROLES = ['customer', 'business_owner', 'reviewer'];

function signToken(user, config) {
  return jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
}

/** Requires a valid Bearer token and loads the user. Sets req.user = {id,name,email,role}. */
function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw unauthorized();
  let payload;
  try {
    payload = jwt.verify(token, req.app.locals.config.jwtSecret);
  } catch {
    throw unauthorized('Invalid or expired token');
  }
  const user = req.app.locals.models.users.findById(payload.sub);
  if (!user) throw unauthorized('Account no longer exists');
  req.user = { id: user.id, name: user.name, email: user.email, role: user.role };
  next();
}

/** Role guard: use after authenticate. */
const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) throw forbidden(`Requires role: ${roles.join(' or ')}`);
  next();
};

module.exports = { ROLES, signToken, authenticate, requireRole };
