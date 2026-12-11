const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { validateEnv } = require("./config/env");
const createAuthRoutes = require("./routes/authRoutes");
const createInterviewRoutes = require("./routes/interviewRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const careerCoachRoutes = require("./routes/careerCoachRoutes");
const userRoutes = require("./routes/userRoutes");
const { createRateLimiter } = require("./middleware/rateLimit");
const {
  rejectUnsafeInput,
  safeRequestLogger,
  apiNotFoundHandler,
  globalErrorHandler,
} = require("./middleware/security");

const DEFAULT_ALLOWED_ORIGINS = ["https://ai-interview-trainer-pro.vercel.app"];
const DEV_ALLOWED_ORIGINS = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:4173",
  "http://localhost:3000",
];

const normalizeOrigin = (value) => String(value || "").trim().replace(/\/+$/, "");

const buildAllowedOrigins = (extraOrigins = []) => {
  const configured = [
    process.env.FRONTEND_URL,
    ...(process.env.CORS_ORIGINS || "").split(","),
    ...extraOrigins,
  ]
    .map(normalizeOrigin)
    .filter(Boolean);

  const defaults =
    process.env.NODE_ENV === "production"
      ? DEFAULT_ALLOWED_ORIGINS
      : [...DEFAULT_ALLOWED_ORIGINS, ...DEV_ALLOWED_ORIGINS];

  return new Set([...defaults.map(normalizeOrigin), ...configured]);
};

const isOriginAllowed = (origin, allowedOrigins) => {
  if (!origin) return true;
  return allowedOrigins.has(normalizeOrigin(origin));
};

const createApp = (options = {}) => {
  validateEnv({ requireMongoUri: false });

  const app = express();
  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
    })
  );
  app.use(safeRequestLogger);

  const allowedOrigins = buildAllowedOrigins(options.allowedOrigins || []);

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && !isOriginAllowed(origin, allowedOrigins)) {
      return res.status(403).json({ success: false, message: "Origin not allowed by CORS" });
    }
    return next();
  });

  app.use(
    cors({
      origin: (origin, callback) => {
        if (isOriginAllowed(origin, allowedOrigins)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"],
    })
  );

  const apiLimiter =
    options.apiLimiter ||
    createRateLimiter({
      windowMs: 15 * 60 * 1000,
      max: 250,
      keyGenerator: (req) => `api:${req.ip}`,
      message: "Too many requests from this IP. Please try again later.",
    });

  app.get("/", (req, res) => {
    res.send("AI Interview Trainer API is running");
  });

  app.get("/api/health", (req, res) => {
    res.status(200).json({ status: "ok" });
  });

  app.use("/api", apiLimiter);

  const jsonStandardLimit = express.json({ limit: "100kb" });

  app.use(
    "/api/auth",
    jsonStandardLimit,
    rejectUnsafeInput,
    createAuthRoutes({ loginLimiter: options.loginLimiter })
  );
  app.use(
    "/api/interview",
    jsonStandardLimit,
    rejectUnsafeInput,
    createInterviewRoutes({
      interviewStartLimiter: options.interviewStartLimiter,
      interviewAnswerLimiter: options.interviewAnswerLimiter,
    })
  );
  app.use("/api/dashboard", jsonStandardLimit, rejectUnsafeInput, dashboardRoutes);
  app.use("/api/career-coach", jsonStandardLimit, rejectUnsafeInput, careerCoachRoutes);
  app.use("/api/user", userRoutes);

  app.use("/api", apiNotFoundHandler);
  app.use(globalErrorHandler);

  return app;
};

module.exports = { createApp, buildAllowedOrigins, isOriginAllowed };
