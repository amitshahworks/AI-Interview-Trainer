const express = require("express");
const protect = require("../middleware/authMiddleware");
const { isDemoRequest } = require("../utils/demoAccount");
const { getProfile, updateProfile } = require("../controllers/userController");

const router = express.Router();

const rejectDemoProfileWriteBeforeBodyParse = (req, res, next) => {
  if (isDemoRequest(req)) {
    return res.status(403).json({
      message: "Profile and password modifications are disabled for the public demo account.",
    });
  }
  return next();
};

router.get("/profile", protect, getProfile);
router.put(
  "/profile",
  protect,
  rejectDemoProfileWriteBeforeBodyParse,
  express.json({ limit: "2mb" }),
  updateProfile
);

module.exports = router;
