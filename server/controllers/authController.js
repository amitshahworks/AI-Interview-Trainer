// controllers/authController.js
// Handles registration (configurable), standard login, and isolated demo login.

const { randomUUID } = require("crypto");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const generateToken = require("../utils/generateToken");
const { isRegistrationAllowed } = require("../config/env");
const {
  getConfiguredDemoEmail,
  isDemoAccountEmail,
} = require("../utils/demoAccount");
const {
  validateEmail,
  validateName,
  validatePassword,
} = require("../utils/validation");

// GET /api/auth/config
const getAuthConfig = (req, res) => {
  res.status(200).json({
    allowRegistration: isRegistrationAllowed(),
    demoAvailable: true,
  });
};

// POST /api/auth/register
const registerUser = async (req, res) => {
  try {
    if (!isRegistrationAllowed()) {
      return res.status(403).json({
        success: false,
        message: "Public registration is disabled for this environment.",
      });
    }

    const { name, email, password } = req.body || {};

    const nameCheck = validateName(name);
    if (!nameCheck.valid) {
      return res.status(400).json({ success: false, message: nameCheck.message });
    }

    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      return res.status(400).json({ success: false, message: emailCheck.message });
    }

    if (isDemoAccountEmail(emailCheck.value)) {
      return res.status(403).json({
        success: false,
        message: "This email address is reserved.",
      });
    }

    const passwordCheck = validatePassword(password);
    if (!passwordCheck.valid) {
      return res.status(400).json({ success: false, message: passwordCheck.message });
    }

    const existingUser = await User.findOne({ email: emailCheck.value });
    if (existingUser) {
      return res.status(409).json({ success: false, message: "An account with this email already exists." });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    let user;
    try {
      user = await User.create({
        name: nameCheck.value,
        email: emailCheck.value,
        password: hashedPassword,
      });
    } catch (err) {
      if (err && err.code === 11000) {
        return res.status(409).json({
          success: false,
          message: "An account with this email already exists.",
        });
      }
      throw err;
    }

    return res.status(201).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      profilePhoto: user.profilePhoto || "",
      isDemo: false,
      token: generateToken(user._id),
    });
  } catch (error) {
    console.error("Registration error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Something went wrong during registration",
    });
  }
};

// POST /api/auth/login
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
      return res.status(400).json({ success: false, message: "Please enter email and password" });
    }

    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      return res.status(401).json({ success: false, message: "Invalid email or password" });
    }

    const user = await User.findOne({ email: emailCheck.value });
    if (!user) {
      return res.status(401).json({ success: false, message: "Invalid email or password" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: "Invalid email or password" });
    }

    const isDemo = isDemoAccountEmail(user.email);
    const tokenClaims = isDemo ? { demoSessionId: randomUUID() } : {};

    return res.status(200).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      profilePhoto: user.profilePhoto || "",
      isDemo,
      token: generateToken(user._id, tokenClaims),
    });
  } catch (error) {
    console.error("Login error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Something went wrong during login",
    });
  }
};

// POST /api/auth/demo
const loginDemoUser = async (req, res) => {
  try {
    const demoEmail = getConfiguredDemoEmail();
    const user = await User.findOne({ email: demoEmail });

    if (!user || !isDemoAccountEmail(user.email)) {
      return res.status(503).json({
        success: false,
        message: "Demo account is not configured on this server.",
      });
    }

    const demoSessionId = randomUUID();

    return res.status(200).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      profilePhoto: user.profilePhoto || "",
      isDemo: true,
      token: generateToken(user._id, { demoSessionId }),
    });
  } catch (error) {
    console.error("Demo login error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not start demo session",
    });
  }
};

module.exports = {
  getAuthConfig,
  registerUser,
  loginUser,
  loginDemoUser,
};
