const express = require("express");
const protect = require("../middleware/authMiddleware");
const { rejectUnsafeInput } = require("../middleware/security");
const { isDemoRequest } = require("../utils/demoAccount");
const { getProfile, updateProfile } = require("../controllers/userController");

const router = express.Router();

const rejectDemoProfileWriteBeforeBodyParse = (req, res, next) => {
  if (isDemoRequest(req)) {
    return res.status(403).json({
      success: false,
      message: "Profile and password modifications are disabled for the public demo account.",
    });
  }
  return next();
};

// 3mb JSON envelope allows a 2mb binary image encoded as ~2.67mb base64 data URL.
router.get("/profile", protect, getProfile);
router.put(
  "/profile",
  protect,
  rejectDemoProfileWriteBeforeBodyParse,
  express.json({ limit: "3mb" }),
  rejectUnsafeInput,
  updateProfile
);

module.exports = router;
