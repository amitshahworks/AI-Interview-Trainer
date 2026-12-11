/**
 * Environment configuration validation and feature flags.
 */

const MIN_JWT_SECRET_LENGTH = 32;

/**
 * Validates required server environment variables at startup.
 *
 * @param {{ requireMongoUri?: boolean }} [options] Validation options.
 * @throws {Error} When required environment variables are missing or invalid.
 */
const validateEnv = ({ requireMongoUri = false } = {}) => {
  const jwtSecret = process.env.JWT_SECRET;
  if (typeof jwtSecret !== "string" || jwtSecret.trim().length < MIN_JWT_SECRET_LENGTH) {
    throw new Error(
      `JWT_SECRET must be configured and at least ${MIN_JWT_SECRET_LENGTH} characters long.`
    );
  }

  if (requireMongoUri) {
    const mongoUri = process.env.MONGO_URI;
    if (
      typeof mongoUri !== "string" ||
      (!mongoUri.startsWith("mongodb://") && !mongoUri.startsWith("mongodb+srv://"))
    ) {
      throw new Error("MONGO_URI must be a valid MongoDB connection string.");
    }
  }

  if (process.env.PORT !== undefined && process.env.PORT !== "") {
    const port = Number(process.env.PORT);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error("PORT must be an integer between 1 and 65535.");
    }
  }
};

/**
 * Determines whether public user registration is enabled.
 * Disabled by default in production unless ALLOW_REGISTRATION=true is explicitly set.
 *
 * @returns {boolean} True when registration is enabled.
 */
const isRegistrationAllowed = () => {
  const raw = String(process.env.ALLOW_REGISTRATION || "")
    .trim()
    .toLowerCase();

  if (raw === "true") return true;
  if (raw === "false") return false;

  return process.env.NODE_ENV !== "production";
};

module.exports = {
  MIN_JWT_SECRET_LENGTH,
  validateEnv,
  isRegistrationAllowed,
};
