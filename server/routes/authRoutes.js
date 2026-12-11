const express = require("express");
const {
  getAuthConfig,
  registerUser,
  loginUser,
  loginDemoUser,
} = require("../controllers/authController");
const { createRateLimiter } = require("../middleware/rateLimit");

const createAuthRoutes = ({ loginLimiter } = {}) => {
  const router = express.Router();

  const effectiveLoginLimiter =
    loginLimiter ||
    createRateLimiter({
      windowMs: 15 * 60 * 1000,
      max: 20,
      keyGenerator: (req) => `login:${req.ip}`,
      message: "Too many login attempts. Please wait a few minutes and try again.",
    });

  router.get("/config", getAuthConfig);
  router.post("/register", effectiveLoginLimiter, registerUser);
  router.post("/login", effectiveLoginLimiter, loginUser);
  router.post("/demo", effectiveLoginLimiter, loginDemoUser);

  return router;
};

module.exports = createAuthRoutes;
