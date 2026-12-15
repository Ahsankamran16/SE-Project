const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });

const bool = (v, d) => (v === undefined ? d : String(v).toLowerCase() === 'true');

/** Build the runtime config. `overrides` lets tests inject values. */
function loadConfig(overrides = {}) {
  const root = path.join(__dirname, '..', '..');
  const env = process.env;
  const cfg = {
    port: Number(env.PORT) || 4000,
    nodeEnv: env.NODE_ENV || 'development',
    jwtSecret: env.JWT_SECRET || 'dev-only-insecure-secret',
    jwtExpiresIn: env.JWT_EXPIRES_IN || '12h',
    dbPath: env.DB_PATH ? path.resolve(root, env.DB_PATH) : path.join(root, 'data', 'app.db'),
    uploadDir: env.UPLOAD_DIR ? path.resolve(root, env.UPLOAD_DIR) : path.join(root, 'uploads'),
    corsOrigin: (env.CORS_ORIGIN || 'http://localhost:5173').split(','),
    assessmentFeeCents: Number(env.ASSESSMENT_FEE_CENTS) || 9900,
    currency: 'USD',
    // Number of reverse proxies in front of the API (Render, Vercel: 1). 0 = none, so X-Forwarded-For is ignored.
    trustProxy: Number(env.TRUST_PROXY) || 0,
    allowRoleSignup: bool(env.ALLOW_ROLE_SIGNUP, false),
    seedDemo: bool(env.SEED_DEMO, true),
    maxUploadBytes: 5 * 1024 * 1024,
    // Optional AI draft. Without a key the draft is built locally from a template and nothing leaves the server.
    anthropicApiKey: env.ANTHROPIC_API_KEY || '',
    aiModel: env.AI_MODEL || 'claude-sonnet-5-5',
    ...overrides,
  };
  if (cfg.nodeEnv === 'production' && cfg.jwtSecret === 'dev-only-insecure-secret') {
    throw new Error('JWT_SECRET must be set in production');
  }
  return cfg;
}

module.exports = { loadConfig };
