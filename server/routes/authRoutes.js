// routes/authRoutes.js
// This file maps authentication routes to their handlers.

const express = require("express");
const router = express.Router();
const { loginUser } = require("../controllers/authController");

/**
 * Public registration is intentionally disabled for the deployed
 * portfolio demo. Visitors should use the shared demo account.
 */
router.post("/register", (req, res) => {
  return res.status(403).json({
    success: false,
    message:
      "Public registration is disabled for this portfolio demo. Please use the demo account available on the login page.",
  });
});

router.post("/login", loginUser);

module.exports = router;