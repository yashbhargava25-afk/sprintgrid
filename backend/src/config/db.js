const mongoose = require("mongoose");
const { logger } = require("./logger");

const cached =
  global.__mongooseCache || (global.__mongooseCache = { conn: null, promise: null });

const connectDB = async (uri = process.env.MONGO_URI) => {
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }
  if (!uri) {
    throw new Error("MONGO_URI is not configured");
  }

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(uri, { serverSelectionTimeoutMS: 10000 })
      .then((conn) => {
        logger.info("MongoDB connected");
        return conn;
      })
      .catch((err) => {
        cached.promise = null;
        throw err;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
};

const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  cached.conn = null;
  cached.promise = null;
};

module.exports = { connectDB, disconnectDB };
