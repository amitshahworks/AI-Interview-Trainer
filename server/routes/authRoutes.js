const express = require("express");
const { loginUser } = require("../controllers/authController");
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

  router.post("/register", (req, res) => {
    return res.status(403).json({
      success: false,
      message: "Public registration is disabled for this portfolio demo.",
    });
  });

  router.post("/login", effectiveLoginLimiter, loginUser);

  return router;
};

module.exports = createAuthRoutes;
