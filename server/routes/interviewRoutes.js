const express = require("express");
const multer = require("multer");
const protect = require("../middleware/authMiddleware");
const { createRateLimiter } = require("../middleware/rateLimit");
const {
  MAX_RESUME_SIZE_BYTES,
} = require("../services/resumeService");
const {
  MAX_JOB_DESCRIPTION_LENGTH,
  parseInterviewContext,
  parseResumeUpload,
} = require("../controllers/contextController");
const { isDemoRequest } = require("../utils/demoAccount");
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

  const contextLimiter =
    createRateLimiter({
      windowMs: 15 * 60 * 1000,
      max: 12,
      keyGenerator: (req) => `context:${req.user?._id || req.ip}`,
      message: "Too many resume or job description extraction requests. Please try again later.",
    });
  const uploadResume = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: MAX_RESUME_SIZE_BYTES,
      files: 1,
      fields: 1,
      fieldSize: MAX_JOB_DESCRIPTION_LENGTH,
    },
  }).single("resume");
  const handleResumeUpload = (req, res, next) => {
    uploadResume(req, res, (error) => {
      if (!error) return next();
      if (error.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({
          success: false,
          message: `Resume files must be ${MAX_RESUME_SIZE_BYTES} bytes or smaller.`,
        });
      }
      if (error.code === "LIMIT_UNEXPECTED_FILE" || error.code === "LIMIT_FIELD_COUNT") {
        return res.status(400).json({ success: false, message: "Invalid resume upload fields." });
      }
      return next(error);
    });
  };
  const rejectDemoContext = (req, res, next) => {
    if (isDemoRequest(req)) {
      return res.status(403).json({
        success: false,
        message: "Resume and job description personalization are disabled for the public demo.",
      });
    }
    return next();
  };

  router.post(
    "/context/parse",
    protect,
    rejectDemoContext,
    contextLimiter,
    parseInterviewContext
  );
  router.post(
    "/context/resume",
    protect,
    rejectDemoContext,
    contextLimiter,
    handleResumeUpload,
    parseResumeUpload
  );
  router.post("/start", protect, effectiveStartLimiter, startInterview);
  router.post("/answer", protect, effectiveAnswerLimiter, submitAnswer);
  router.get("/history", protect, getHistory);
  router.get("/:id/session", protect, getInterviewSession);
  router.get("/:id", protect, getInterviewDetail);
  router.delete("/:id", protect, deleteInterview);

  return router;
};

module.exports = createInterviewRoutes;
