const express = require('express');
const path = require('node:path');
const fs = require('node:fs');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');
const { parseTrustProxy } = require('./config');
const { csrfProtection } = require('./middleware/csrf');
const { requestLogger } = require('./middleware/requestLogger');
const { notFoundHandler, errorHandler } = require('./middleware/errors');
const authRoutes = require('./routes/auth');
const accountRoutes = require('./routes/account');
const applicationRoutes = require('./routes/applications');
const dsaRoutes = require('./routes/dsa');
const resumeRoutes = require('./routes/resumes');
const questionRoutes = require('./routes/questions');
const storyRoutes = require('./routes/stories');
const mockRoundRoutes = require('./routes/mockRounds');
const calendarRoutes = require('./routes/calendar');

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
  app.use(requestLogger);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          workerSrc: ["'self'"],
        },
      },
    })
  );
  // Allow larger JSON payloads on resumes (30k chars) and applications (20k JD)
  // while keeping the strict 10kb limit on auth and all other routes.
  app.use('/api/resumes', express.json({ limit: '100kb' }));
  app.use('/api/applications', express.json({ limit: '200kb' }));
  app.use('/api/dsa', express.json({ limit: '200kb' }));
  app.use('/api/stories', express.json({ limit: '32kb' }));
  app.use('/api/mock-rounds', express.json({ limit: '48kb' }));
  app.use('/api/import', express.json({ limit: '2mb' }));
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
  app.use('/api', accountRoutes);
  app.use('/api/applications', applicationRoutes);
  app.use('/api/dsa', dsaRoutes);
  app.use('/api/resumes', resumeRoutes);
  app.use('/api/questions', questionRoutes);
  app.use('/api/stories', storyRoutes);
  app.use('/api/mock-rounds', mockRoundRoutes);
  app.use('/api/calendar', calendarRoutes);

  if (process.env.NODE_ENV === 'production') {
    const clientDistDir = path.resolve(__dirname, '../../client/dist');
    const indexHtmlPath = path.join(clientDistDir, 'index.html');
    if (fs.existsSync(clientDistDir) && fs.existsSync(indexHtmlPath)) {
      app.use(express.static(clientDistDir));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api')) {
          return next();
        }
        return res.sendFile(indexHtmlPath);
      });
    }
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();
app.createApp = createApp;

module.exports = app;
