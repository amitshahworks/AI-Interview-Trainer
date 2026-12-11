/**
 * Demo account configuration, validation allow-lists, and quota constants.
 */

const DEFAULT_DEMO_EMAIL = "demouser@gmail.com";

const ALLOWED_ROLES = Object.freeze([
  "Software Engineer",
  "Frontend Developer",
  "Backend Developer",
  "Java Developer",
  "Python Developer",
  "Full Stack Developer",
  "Data Analyst",
  "HR Interview",
]);

const ALLOWED_EXPERIENCE_LEVELS = Object.freeze(["Fresher", "Mid", "Senior"]);
const ALLOWED_INTERVIEW_TYPES = Object.freeze([
  "Technical",
  "HR",
  "Behavioral",
  "Managerial",
  "Mixed",
  "Coding",
]);
const ALLOWED_DIFFICULTIES = Object.freeze(["Easy", "Medium", "Hard"]);
const ALLOWED_QUESTION_COUNTS = Object.freeze([5, 10, 15, 20]);

const MAX_ANSWER_LENGTH = 4000;
const MAX_DEMO_INTERVIEWS_PER_SESSION = 5;
const MAX_GLOBAL_DEMO_INTERVIEWS = 40;
const MAX_REGULAR_USER_INTERVIEWS_PER_24H = 25;
const DEMO_SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const STALE_DEMO_INTERVIEW_AGE_MS = 15 * 60 * 1000; // 15 minutes

/**
 * Returns the configured demo account email address.
 *
 * @returns {string} Lowercased demo email.
 */
const getConfiguredDemoEmail = () =>
  String(process.env.DEMO_USER_EMAIL || DEFAULT_DEMO_EMAIL)
    .trim()
    .toLowerCase();

/**
 * Checks whether an email belongs to the public demo account.
 * Keeps the legacy public demo address protected alongside any configured override.
 *
 * @param {string} email Candidate email address.
 * @returns {boolean} True when the email is a protected demo account.
 */
const isDemoAccountEmail = (email) => {
  const normalized = String(email || "").trim().toLowerCase();
  if (!normalized) return false;
  return normalized === DEFAULT_DEMO_EMAIL || normalized === getConfiguredDemoEmail();
};

/**
 * Checks whether an authenticated request belongs to a demo account.
 *
 * @param {import("express").Request} req Express request.
 * @returns {boolean} True for authenticated demo users.
 */
const isDemoRequest = (req) => isDemoAccountEmail(req?.user?.email);

/**
 * Builds the MongoDB filter scoping interview visibility to the requester.
 * Demo recruiters see shared sample interviews (demoSessionId: null) plus
 * interviews created during their own session, never another recruiter's session.
 *
 * @param {import("express").Request} req Express request.
 * @returns {object} Mongoose filter object.
 */
const buildInterviewScopeFilter = (req) => {
  if (!isDemoRequest(req)) {
    return { user: req.user._id };
  }

  const sessionBranches = [{ demoSessionId: null }];
  if (req.demoSessionId) {
    sessionBranches.push({ demoSessionId: req.demoSessionId });
  }

  return {
    user: req.user._id,
    $or: sessionBranches,
  };
};

module.exports = {
  DEFAULT_DEMO_EMAIL,
  ALLOWED_ROLES,
  ALLOWED_EXPERIENCE_LEVELS,
  ALLOWED_INTERVIEW_TYPES,
  ALLOWED_DIFFICULTIES,
  ALLOWED_QUESTION_COUNTS,
  MAX_ANSWER_LENGTH,
  MAX_DEMO_INTERVIEWS_PER_SESSION,
  MAX_GLOBAL_DEMO_INTERVIEWS,
  MAX_REGULAR_USER_INTERVIEWS_PER_24H,
  DEMO_SESSION_TTL_MS,
  STALE_DEMO_INTERVIEW_AGE_MS,
  getConfiguredDemoEmail,
  isDemoAccountEmail,
  isDemoRequest,
  buildInterviewScopeFilter,
};
