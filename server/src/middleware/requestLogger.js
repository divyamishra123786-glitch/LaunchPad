const crypto = require('node:crypto');

/**
 * Assigns a unique request ID and emits a compact structured log line
 * without recording request bodies, cookies, headers, or secrets.
 */
function requestLogger(req, res, next) {
  const requestId = crypto.randomUUID();
  req.id = requestId;
  res.setHeader('X-Request-Id', requestId);

  const startedAt = process.hrtime.bigint();
  res.on('finish', () => {
    if (process.env.NODE_ENV === 'test') return;
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
    const entry = {
      level: res.statusCode >= 500 ? 'error' : 'info',
      requestId,
      method: req.method,
      path: req.originalUrl ? req.originalUrl.split('?')[0] : req.path,
      status: res.statusCode,
      durationMs: Math.round(durationMs * 10) / 10,
    };
    console.log(JSON.stringify(entry));
  });

  next();
}

module.exports = {
  requestLogger,
};
