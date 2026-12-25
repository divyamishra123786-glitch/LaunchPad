const mongoose = require('mongoose');

/**
 * Connect to MongoDB using Mongoose.
 * Throws a descriptive error if the connection cannot be established.
 */
async function connectDB(uri) {
  if (!uri) {
    throw new Error('Database connection error: MONGODB_URI is missing');
  }

  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    return mongoose.connection;
  } catch (err) {
    const message = err && err.message ? err.message : 'Unknown connection error';
    throw new Error(`Database connection failed: ${message}`);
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
