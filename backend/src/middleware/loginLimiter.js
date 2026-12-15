// In-memory limiter for failed logins (DEF-10). Counts only failures; a successful login clears the account counter.
// Two limits: per account+IP (slows guessing one account) and per IP (slows trying many accounts).
// State is per process: fine for one server. Use a shared store (e.g. Redis) if the API is ever scaled out.
const { HttpError } = require('./errors');

function createLoginLimiter({ windowMs = 15 * 60 * 1000, maxPerAccount = 5, maxPerIp = 30, now = Date.now } = {}) {
  const fails = new Map(); // key -> array of timestamps

  const recent = (key) => {
    const cutoff = now() - windowMs;
    const list = (fails.get(key) || []).filter((t) => t > cutoff);
    if (list.length) fails.set(key, list); else fails.delete(key);
    return list;
  };
  const keys = (req) => {
    const email = String(req.body?.email ?? '').trim().toLowerCase().slice(0, 200);
    return { account: `a|${req.ip}|${email}`, ip: `i|${req.ip}` };
  };
  const sweep = () => { if (fails.size > 5000) for (const k of [...fails.keys()]) recent(k); };

  return {
    /** Middleware: reject with 429 while the caller is over a limit. */
    check(req, res, next) {
      const k = keys(req);
      const worst = Math.max(recent(k.account).length - maxPerAccount + 1, recent(k.ip).length - maxPerIp + 1);
      if (worst > 0) {
        const oldest = Math.min(...[...recent(k.account), ...recent(k.ip)]);
        res.set('Retry-After', String(Math.max(1, Math.ceil((oldest + windowMs - now()) / 1000))));
        throw new HttpError(429, 'TOO_MANY_ATTEMPTS', 'Too many failed login attempts. Try again later.');
      }
      next();
    },
    fail(req) {
      sweep();
      const k = keys(req);
      for (const key of [k.account, k.ip]) fails.set(key, [...recent(key), now()]);
    },
    succeed(req) { fails.delete(keys(req).account); },
  };
}

module.exports = { createLoginLimiter };
