const dns = require('node:dns');
const mongoose = require('mongoose');

/**
 * Connect to MongoDB using Mongoose.
 * Falls back to public DNS (8.8.8.8 / 1.1.1.1) if local DNS refuses SRV lookups
 * for mongodb+srv:// URIs, and throws a descriptive error if connection fails.
 */
async function connectDB(uri) {
  if (!uri) {
    throw new Error('Database connection error: MONGODB_URI is missing');
  }

  mongoose.set('strictQuery', true);
  const connectOpts = { serverSelectionTimeoutMS: 5000 };

  try {
    await mongoose.connect(uri, connectOpts);
    return mongoose.connection;
  } catch (err) {
    const msg = err && err.message ? err.message : '';
    if (
      uri.startsWith('mongodb+srv://') &&
      /querySrv\s+(ECONNREFUSED|ETIMEOUT|ESERVFAIL)/i.test(msg)
    ) {
      try {
        dns.setServers(['8.8.8.8', '1.1.1.1']);
        await mongoose.connect(uri, connectOpts);
        return mongoose.connection;
      } catch (retryErr) {
        const retryMsg =
          retryErr && retryErr.message ? retryErr.message : 'Unknown connection error';
        throw new Error(`Database connection failed: ${retryMsg}`);
      }
    }

    throw new Error(`Database connection failed: ${msg || 'Unknown connection error'}`);
  }
}

/**
 * Close the active Mongoose connection cleanly.
 */
async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

module.exports = {
  connectDB,
  disconnectDB,
};
