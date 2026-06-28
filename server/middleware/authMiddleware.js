// middleware/authMiddleware.js
// This middleware checks if a request has a valid JWT token.
// We'll use it on routes that should only work for logged-in users
// (like /api/dashboard or /api/interview).

const jwt = require("jsonwebtoken");
const User = require("../models/User");

const protect = async (req, res, next) => {
  let token;

  // The frontend sends the token like this: "Bearer <token>"
  const authHeader = req.headers.authorization;

  if (authHeader && authHeader.startsWith("Bearer")) {
    try {
      token = authHeader.split(" ")[1];

      // verify checks the token is valid and not expired
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      // attach the user (without password) to the request so later
      // controllers can use req.user._id etc.
      req.user = await User.findById(decoded.id).select("-password");

      next(); // move on to the actual route handler
    } catch (error) {
      console.error(error);
      res.status(401).json({ message: "Not authorized, invalid token" });
    }
  } else {
    res.status(401).json({ message: "Not authorized, no token provided" });
  }
};

module.exports = protect;
