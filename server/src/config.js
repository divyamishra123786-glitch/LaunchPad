const dotenv = require('dotenv');

dotenv.config();

/**
 * Parse TRUST_PROXY environment variable into a value Express accepts.
 * Supports boolean strings ("true"/"false"), numeric hop counts ("1"), or false by default.
 */
function parseTrustProxy(value) {
  if (value === undefined || value === null || value === '') {
    return false;
  }
  const normalized = String(value).trim().toLowerCase();
  if (normalized === 'true') return true;
  if (normalized === 'false') return false;
  const num = Number(normalized);
  if (Number.isInteger(num) && num >= 0) {
    return num;
  }
  return value;
}

/**
 * Load and validate required environment configuration.
 * Throws a clear error if required secrets or connection strings are missing or invalid.
 */
function loadConfig(env = process.env) {
  const mongoUri = typeof env.MONGODB_URI === 'string' ? env.MONGODB_URI.trim() : '';
  if (!mongoUri) {
    throw new Error('Configuration error: MONGODB_URI is required');
  }

  const jwtSecret = typeof env.JWT_SECRET === 'string' ? env.JWT_SECRET : '';
  if (!jwtSecret || jwtSecret.length < 32) {
    throw new Error('Configuration error: JWT_SECRET must be at least 32 characters long');
  }

  const port = env.PORT ? Number(env.PORT) : 5000;
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error('Configuration error: PORT must be a valid TCP port (1-65535)');
  }

  const nodeEnv = env.NODE_ENV ? String(env.NODE_ENV).trim() : 'development';

  return {
    port,
    nodeEnv,
    isProduction: nodeEnv === 'production',
    isTest: nodeEnv === 'test',
    mongoUri,
    jwtSecret,
    trustProxy: parseTrustProxy(env.TRUST_PROXY),
  };
}

module.exports = {
  loadConfig,
  parseTrustProxy,
};
