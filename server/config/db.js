/**
 * Database connection and disconnection helpers.
 */

const mongoose = require("mongoose");

/**
 * Connects to MongoDB using process.env.MONGO_URI.
 *
 * @returns {Promise<typeof mongoose>} Connected Mongoose instance.
 */
const connectDB = async () => {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is required to connect to MongoDB.");
  }

  const conn = await mongoose.connect(process.env.MONGO_URI);
  console.log("MongoDB connected successfully");
  return conn;
};

/**
 * Disconnects gracefully from MongoDB.
 *
 * @returns {Promise<void>}
 */
const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};

module.exports = connectDB;
module.exports.connectDB = connectDB;
module.exports.disconnectDB = disconnectDB;
