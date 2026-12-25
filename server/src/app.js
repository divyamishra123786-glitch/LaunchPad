const express = require('express');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');
const { parseTrustProxy } = require('./config');
const { csrfProtection } = require('./middleware/csrf');
const authRoutes = require('./routes/auth');

/**
 * Create and configure the LaunchPad Express application.
 */
function createApp(options = {}) {
  const app = express();

  const trustProxy =
    options.trustProxy !== undefined
      ? options.trustProxy
      : parseTrustProxy(process.env.TRUST_PROXY);
  app.set('trust proxy', trustProxy);

  app.use(express.json({ limit: '10kb' }));
  app.use(cookieParser());

  // Health check endpoint for uptime and readiness probes
  app.get('/health', (req, res) => {
    const dbConnected = mongoose.connection.readyState === 1;
    res.status(200).json({
      status: 'ok',
      db: dbConnected ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api', csrfProtection);
  app.use('/api/auth', authRoutes);

  return app;
}

const app = createApp();
app.createApp = createApp;

module.exports = app;
