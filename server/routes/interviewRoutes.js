// routes/interviewRoutes.js
const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const {
  startInterview,
  submitAnswer,
  getHistory,
  getInterviewDetail,
  deleteInterview,
} = require("../controllers/interviewController");

// every route here requires a logged-in user
router.post("/start", protect, startInterview);
router.post("/answer", protect, submitAnswer);
router.get("/history", protect, getHistory);
router.get("/:id", protect, getInterviewDetail);
router.delete("/:id", protect, deleteInterview);

module.exports = router;
