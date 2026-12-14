const { loadConfig } = require('./config/env');
const { openDb } = require('./config/db');
const { seedDefaults, DEMO_PASSWORD } = require('./config/seed');
const { createApp } = require('./app');

const config = loadConfig();
const db = openDb(config.dbPath);
seedDefaults(db, config);
const app = createApp({ db, config });

app.listen(config.port, () => {
  console.log(`API listening on http://localhost:${config.port}/api`);
  if (config.seedDemo) console.log(`Demo accounts (password "${DEMO_PASSWORD}"): customer@demo.com, reviewer@demo.com, owner@demo.com`);
  if (config.jwtSecret === 'dev-only-insecure-secret') console.warn('WARNING: using the default JWT secret. Set JWT_SECRET in .env');
});
