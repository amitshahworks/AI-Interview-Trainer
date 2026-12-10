// utils/generateToken.js
// Small helper so we don't repeat this logic in both register and login.

const jwt = require("jsonwebtoken");

const generateToken = (userId, extraClaims = {}, options = {}) => {
  const payload = { id: userId, ...extraClaims };
  const expiresIn = options.expiresIn || (extraClaims.demoSessionId ? "24h" : "30d");

  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn,
  });
};

module.exports = generateToken;
