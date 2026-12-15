const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const createModels = require('./models');
const { createLoginLimiter } = require('./middleware/loginLimiter');
const buildRouter = require('./routes');
const { notFoundHandler, errorHandler } = require('./middleware/errors');

function createApp({ db, config }) {
  const app = express();
  app.disable('x-powered-by');
  // Behind a proxy req.ip is the proxy unless told how many hops to trust; the login limiter needs the real client IP.
  if (config.trustProxy) app.set('trust proxy', config.trustProxy);
  app.locals.config = config;
  app.locals.models = createModels(db);
  app.locals.loginLimiter = createLoginLimiter();
  // API only: allow the React app (another origin) to read responses; keep the other helmet defaults.
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json({ limit: '1mb' }));
  app.use('/api', buildRouter(config));
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
