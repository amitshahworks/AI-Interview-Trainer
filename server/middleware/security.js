/**
 * Security middleware: NoSQL operator rejection, safe request logging,
 * and consistent API error handling.
 */

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Recursively checks an object/array for MongoDB operator keys ($) or prototype pollution keys.
 *
 * @param {unknown} value Request input value.
 * @param {number} [depth=0] Current recursion depth.
 * @returns {boolean} True when dangerous keys are found.
 */
const containsUnsafeKeys = (value, depth = 0) => {
  if (depth > 10 || value === null || typeof value !== "object") {
    return false;
  }

  if (Array.isArray(value)) {
    return value.some((item) => containsUnsafeKeys(item, depth + 1));
  }

  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key) || key.startsWith("$") || key.includes(".")) {
      return true;
    }
    if (containsUnsafeKeys(value[key], depth + 1)) {
      return true;
    }
  }

  return false;
};

/**
 * Rejects requests containing MongoDB operator injection keys or prototype pollution keys.
 *
 * @param {import("express").Request} req Express request.
 * @param {import("express").Response} res Express response.
 * @param {import("express").NextFunction} next Next middleware.
 */
const rejectUnsafeInput = (req, res, next) => {
  if (
    containsUnsafeKeys(req.body) ||
    containsUnsafeKeys(req.query) ||
    containsUnsafeKeys(req.params)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid request payload.",
    });
  }
  return next();
};

/**
 * Logs HTTP request method, path, status code, and duration without PII or credentials.
 *
 * @param {import("express").Request} req Express request.
 * @param {import("express").Response} res Express response.
 * @param {import("express").NextFunction} next Next middleware.
 */
const safeRequestLogger = (req, res, next) => {
  if (process.env.NODE_ENV === "test") {
    return next();
  }

  const startedAt = Date.now();
  res.on("finish", () => {
    const durationMs = Date.now() - startedAt;
    const cleanPath = String(req.originalUrl || req.url || "/").split("?")[0];
    console.log(`[API] ${req.method} ${cleanPath} ${res.statusCode} ${durationMs}ms`);
  });

  return next();
};

/**
 * Handles unknown API endpoints consistently.
 *
 * @param {import("express").Request} req Express request.
 * @param {import("express").Response} res Express response.
 */
const apiNotFoundHandler = (req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found.",
  });
};

/**
 * Global Express error handler returning uniform JSON error payloads.
 *
 * @param {Error & { status?: number, statusCode?: number, type?: string }} err Error object.
 * @param {import("express").Request} req Express request.
 * @param {import("express").Response} res Express response.
 * @param {import("express").NextFunction} next Next middleware.
 */
const globalErrorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      message: "Malformed JSON request body.",
    });
  }

  if (err?.type === "entity.too.large") {
    return res.status(413).json({
      success: false,
      message: "Request payload exceeds the allowed size limit.",
    });
  }

  const status = err?.statusCode || err?.status || 500;
  const message =
    status >= 500
      ? "An unexpected server error occurred."
      : err?.message || "Request failed.";

  if (status >= 500 && process.env.NODE_ENV !== "test") {
    console.error("[API ERROR]", err?.message || "Unknown error");
  }

  return res.status(status).json({
    success: false,
    message,
  });
};

module.exports = {
  containsUnsafeKeys,
  rejectUnsafeInput,
  safeRequestLogger,
  apiNotFoundHandler,
  globalErrorHandler,
};
