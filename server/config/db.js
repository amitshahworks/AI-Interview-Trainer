// config/db.js
// This file just handles connecting to our MongoDB database.
// Keeping it separate from server.js makes server.js easier to read.

const mongoose = require("mongoose");

const connectDB = async () => {
  try {
    // mongoose.connect returns a promise, so we await it
    await mongoose.connect(process.env.MONGO_URI);
    console.log("MongoDB connected successfully");
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    // If the DB doesn't connect, there's no point running the server
    process.exit(1);
  }
};

module.exports = connectDB;
