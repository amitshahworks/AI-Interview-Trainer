// middleware/authMiddleware.js
// This middleware checks if a request has a valid JWT token.
// We'll use it on routes that should only work for logged-in users
// (like /api/dashboard or /api/interview).

const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { isDemoAccountEmail } = require("../utils/demoAccount");

const protect = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (authHeader && authHeader.startsWith("Bearer ")) {
    try {
      const token = authHeader.split(" ")[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      if (!decoded || typeof decoded.id !== "string") {
        return res.status(401).json({ success: false, message: "Not authorized, invalid token" });
      }

      const user = await User.findById(decoded.id).select("-password");
      if (!user) {
        return res.status(401).json({ success: false, message: "Not authorized, user not found" });
      }

      if (isDemoAccountEmail(user.email) && (typeof decoded.demoSessionId !== "string" || !decoded.demoSessionId)) {
        return res.status(401).json({
          success: false,
          code: "DEMO_SESSION_EXPIRED",
          message: "Demo session expired. Please sign in again.",
        });
      }

      req.user = user;
      req.demoSessionId = typeof decoded.demoSessionId === "string" ? decoded.demoSessionId : null;

      return next();
    } catch (error) {
      if (error && error.name === "TokenExpiredError") {
        return res.status(401).json({
          success: false,
          code: "TOKEN_EXPIRED",
          message: "Session expired. Please sign in again.",
        });
      }
      return res.status(401).json({ success: false, message: "Not authorized, invalid token" });
    }
  }

  return res.status(401).json({ success: false, message: "Not authorized, no token provided" });
};

module.exports = protect;
