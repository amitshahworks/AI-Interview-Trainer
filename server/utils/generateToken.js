// utils/generateToken.js
// Small helper so we don't repeat this logic in both register and login.

const jwt = require("jsonwebtoken");

const generateToken = (userId) => {
  // The token just stores the user's ID, signed with our secret key.
  // It expires in 30 days - after that the user has to log in again.
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: "30d",
  });
};

module.exports = generateToken;
