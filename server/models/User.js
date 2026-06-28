// models/User.js
// This defines what a "User" looks like in our MongoDB database.

const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true, // no two users can have the same email
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
      // we never store the plain password - it gets hashed before saving
      // (see authController.js)
    },
    profilePhoto: {
      type: String,
      default: "", // we'll use this later for the profile photo upload feature
    },
  },
  {
    timestamps: true, // automatically adds createdAt and updatedAt fields
  }
);

module.exports = mongoose.model("User", userSchema);
