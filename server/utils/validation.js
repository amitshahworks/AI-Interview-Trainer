/**
 * Strict request payload and media validation helpers.
 */

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_EMAIL_LENGTH = 254;
const MIN_NAME_LENGTH = 2;
const MAX_NAME_LENGTH = 80;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
const MAX_PROFILE_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB decoded

const ALLOWED_IMAGE_DATA_URL_REGEX =
  /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$/i;

/**
 * Normalizes and validates an email address string.
 *
 * @param {unknown} value Raw email input.
 * @returns {{ valid: boolean, value?: string, message?: string }} Validation result.
 */
const validateEmail = (value) => {
  if (typeof value !== "string") {
    return { valid: false, message: "Email must be a valid string." };
  }

  const normalized = value.trim().toLowerCase();
  if (!normalized || normalized.length > MAX_EMAIL_LENGTH || !EMAIL_REGEX.test(normalized)) {
    return { valid: false, message: "Please provide a valid email address." };
  }

  return { valid: true, value: normalized };
};

/**
 * Validates a user's display name.
 *
 * @param {unknown} value Raw name input.
 * @returns {{ valid: boolean, value?: string, message?: string }} Validation result.
 */
const validateName = (value) => {
  if (typeof value !== "string") {
    return { valid: false, message: "Name must be a string." };
  }

  const trimmed = value.trim().replace(/\s+/g, " ");
  if (trimmed.length < MIN_NAME_LENGTH || trimmed.length > MAX_NAME_LENGTH) {
    return {
      valid: false,
      message: `Name must be between ${MIN_NAME_LENGTH} and ${MAX_NAME_LENGTH} characters.`,
    };
  }

  return { valid: true, value: trimmed };
};

/**
 * Validates password complexity requirements.
 *
 * @param {unknown} value Raw password input.
 * @returns {{ valid: boolean, message?: string }} Validation result.
 */
const validatePassword = (value) => {
  if (typeof value !== "string") {
    return { valid: false, message: "Password must be a string." };
  }

  if (value.length < MIN_PASSWORD_LENGTH || value.length > MAX_PASSWORD_LENGTH) {
    return {
      valid: false,
      message: `Password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`,
    };
  }

  const hasLower = /[a-z]/.test(value);
  const hasUpper = /[A-Z]/.test(value);
  const hasDigit = /\d/.test(value);

  if (!hasLower || !hasUpper || !hasDigit) {
    return {
      valid: false,
      message:
        "Password must include at least one uppercase letter, one lowercase letter, and one number.",
    };
  }

  return { valid: true };
};

/**
 * Checks whether a decoded buffer matches the magic bytes of the claimed image format.
 *
 * @param {Buffer} buffer Decoded image bytes.
 * @param {string} mimeSubtype Subtype (png, jpeg, jpg, webp).
 * @returns {boolean} True when magic bytes match.
 */
const matchesImageSignature = (buffer, mimeSubtype) => {
  const subtype = mimeSubtype.toLowerCase();

  if (subtype === "png") {
    if (buffer.length < 8) return false;
    const pngSig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    return pngSig.every((byte, idx) => buffer[idx] === byte);
  }

  if (subtype === "jpeg" || subtype === "jpg") {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }

  if (subtype === "webp") {
    if (buffer.length < 12) return false;
    const riff = buffer.subarray(0, 4).toString("ascii");
    const webp = buffer.subarray(8, 12).toString("ascii");
    return riff === "RIFF" && webp === "WEBP";
  }

  return false;
};

/**
 * Validates a profile photo data URL (PNG, JPEG, WEBP only, max 2 MB decoded, magic-byte verified).
 * Rejects SVG, non-image data URLs, and arbitrary URLs/strings.
 *
 * @param {unknown} value Raw profilePhoto field.
 * @returns {{ valid: boolean, value?: string, message?: string }} Validation result.
 */
const validateProfilePhoto = (value) => {
  if (typeof value !== "string") {
    return { valid: false, message: "Profile photo must be a valid image data URL." };
  }

  const trimmed = value.trim();
  if (trimmed === "") {
    return { valid: true, value: "" };
  }

  if (/^data:image\/svg\+xml/i.test(trimmed)) {
    return { valid: false, message: "SVG images are not permitted for profile photos." };
  }

  const match = ALLOWED_IMAGE_DATA_URL_REGEX.exec(trimmed);
  if (!match) {
    return {
      valid: false,
      message: "Unsupported profile photo format. Only PNG, JPEG, and WEBP images are allowed.",
    };
  }

  const subtype = match[1].toLowerCase();
  const base64Payload = match[2].replace(/\s+/g, "");

  if (base64Payload.length % 4 !== 0) {
    return { valid: false, message: "Invalid base64 image encoding." };
  }

  const decoded = Buffer.from(base64Payload, "base64");
  if (!decoded.length || decoded.length > MAX_PROFILE_PHOTO_BYTES) {
    return {
      valid: false,
      message: "Profile photo must be a non-empty image under 2 MB.",
    };
  }

  if (!matchesImageSignature(decoded, subtype)) {
    return {
      valid: false,
      message: "Profile photo file signature does not match the declared image type.",
    };
  }

  const normalizedMime = subtype === "jpg" ? "jpeg" : subtype;
  return {
    valid: true,
    value: `data:image/${normalizedMime};base64,${base64Payload}`,
  };
};

module.exports = {
  MAX_PROFILE_PHOTO_BYTES,
  validateEmail,
  validateName,
  validatePassword,
  validateProfilePhoto,
};
