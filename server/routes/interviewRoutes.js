const express = require("express");
const protect = require("../middleware/authMiddleware");
const { createRateLimiter } = require("../middleware/rateLimit");
const {
  startInterview,
  submitAnswer,
  getHistory,
  getInterviewSession,
  getInterviewDetail,
  deleteInterview,
} = require("../controllers/interviewController");

const createInterviewRoutes = ({ interviewStartLimiter, interviewAnswerLimiter } = {}) => {
  const router = express.Router();

  const effectiveStartLimiter =
    interviewStartLimiter ||
    createRateLimiter({
      windowMs: 15 * 60 * 1000,
      max: 15,
      keyGenerator: (req) =>
        `start:${req.demoSessionId || req.user?._id || req.ip}`,
      message: "Too many interviews started in a short time. Please try again shortly.",
    });

  const effectiveAnswerLimiter =
    interviewAnswerLimiter ||
    createRateLimiter({
      windowMs: 15 * 60 * 1000,
      max: 60,
      keyGenerator: (req) =>
        `answer:${req.demoSessionId || req.user?._id || req.ip}`,
      message: "Too many answers submitted too quickly. Please slow down.",
    });

  router.post("/start", protect, effectiveStartLimiter, startInterview);
  router.post("/answer", protect, effectiveAnswerLimiter, submitAnswer);
  router.get("/history", protect, getHistory);
  router.get("/:id/session", protect, getInterviewSession);
  router.get("/:id", protect, getInterviewDetail);
  router.delete("/:id", protect, deleteInterview);

  return router;
};

module.exports = createInterviewRoutes;
