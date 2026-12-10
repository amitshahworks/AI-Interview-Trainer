// controllers/authController.js
// This file contains the actual logic for registering and logging in users.
// Routes just point here - they don't contain logic themselves.

const { randomUUID } = require("crypto");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const generateToken = require("../utils/generateToken");
const { isDemoAccountEmail } = require("../utils/demoAccount");

// POST /api/auth/register
const registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    // basic validation - make sure all fields were sent
    if (!name || !email || !password) {
      return res.status(400).json({ message: "Please fill in all fields" });
    }

    // check if a user already exists with this email
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: "User already exists" });
    }

    // hash the password before saving - never store plain text passwords
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = await User.create({
      name,
      email,
      password: hashedPassword,
    });

    // send back the user info + a token so the frontend can log them in right away
    res.status(201).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      token: generateToken(user._id),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong during registration" });
  }
};

// POST /api/auth/login
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
      return res.status(400).json({ message: "Please enter email and password" });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      // we keep this message vague on purpose - don't reveal whether the email exists
      return res.status(401).json({ message: "Invalid email or password" });
    }

    // compare the entered password with the hashed one in the database
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const isDemo = isDemoAccountEmail(user.email);
    const tokenClaims = isDemo ? { demoSessionId: randomUUID() } : {};

    res.status(200).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      isDemo,
      token: generateToken(user._id, tokenClaims),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong during login" });
  }
};

module.exports = { registerUser, loginUser };
