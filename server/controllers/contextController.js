const {
  ContextInputError,
  MAX_EXTRACTED_TEXT_LENGTH,
  extractResume,
} = require("../services/resumeService");
const {
  parseResumeText,
  parseJobDescription,
  sanitizeResumeContext,
  sanitizeJobDescriptionContext,
} = require("../services/contextExtractor");
const { isDemoRequest } = require("../utils/demoAccount");

const MAX_RESUME_TEXT_LENGTH = MAX_EXTRACTED_TEXT_LENGTH;
const configuredJobDescriptionLimit = Number(process.env.MAX_JOB_DESCRIPTION_LENGTH);
const MAX_JOB_DESCRIPTION_LENGTH =
  Number.isInteger(configuredJobDescriptionLimit) &&
  configuredJobDescriptionLimit >= 1000 &&
  configuredJobDescriptionLimit <= 30000
    ? configuredJobDescriptionLimit
    : 12000;

const resolvePersonalizationMode = (resumeContext, jobDescriptionContext) => {
  if (resumeContext && jobDescriptionContext) return "combined";
  if (resumeContext) return "resume";
  if (jobDescriptionContext) return "job-description";
  return "standard";
};

const rejectDemoContextProcessing = (req, res) => {
  if (!isDemoRequest(req)) return false;
  res.status(403).json({
    success: false,
    message: "Resume and job description personalization are disabled for the public demo.",
  });
  return true;
};

const parseInterviewContext = async (req, res) => {
  try {
    if (rejectDemoContextProcessing(req, res)) return;
    const { resumeText = "", jobDescription = "" } = req.body || {};
    if (typeof resumeText !== "string" || resumeText.length > MAX_RESUME_TEXT_LENGTH) {
      throw new ContextInputError(
        413,
        `Pasted resume text must be ${MAX_RESUME_TEXT_LENGTH} characters or fewer.`
      );
    }
    if (
      typeof jobDescription !== "string" ||
      jobDescription.length > MAX_JOB_DESCRIPTION_LENGTH
    ) {
      throw new ContextInputError(
        413,
        `Job descriptions must be ${MAX_JOB_DESCRIPTION_LENGTH} characters or fewer.`
      );
    }

    const resumeContext = resumeText.trim()
      ? sanitizeResumeContext(parseResumeText(resumeText.slice(0, MAX_EXTRACTED_TEXT_LENGTH)))
      : null;
    const jobDescriptionContext = jobDescription.trim()
      ? sanitizeJobDescriptionContext(
          parseJobDescription(jobDescription, MAX_JOB_DESCRIPTION_LENGTH)
        )
      : null;

    return res.status(200).json({
      resumeContext,
      jobDescriptionContext,
      personalizationMode: resolvePersonalizationMode(resumeContext, jobDescriptionContext),
    });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    if (statusCode >= 500) {
      return res.status(statusCode).json({
        success: false,
        message: "Could not extract interview context.",
      });
    }
    return res.status(statusCode).json({ success: false, message: error.message });
  }
};

const parseResumeUpload = async (req, res) => {
  try {
    if (rejectDemoContextProcessing(req, res)) return;
    if (!req.file) {
      throw new ContextInputError(400, "A non-empty resume file is required.");
    }
    const resumeContext = sanitizeResumeContext(await extractResume(req.file));
    const jobDescription =
      typeof req.body?.jobDescription === "string" ? req.body.jobDescription : "";
    if (jobDescription.length > MAX_JOB_DESCRIPTION_LENGTH) {
      throw new ContextInputError(
        413,
        `Job descriptions must be ${MAX_JOB_DESCRIPTION_LENGTH} characters or fewer.`
      );
    }
    const jobDescriptionContext = jobDescription.trim()
      ? sanitizeJobDescriptionContext(
          parseJobDescription(jobDescription, MAX_JOB_DESCRIPTION_LENGTH)
        )
      : null;

    return res.status(200).json({
      resumeContext,
      jobDescriptionContext,
      personalizationMode: resolvePersonalizationMode(resumeContext, jobDescriptionContext),
    });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    if (statusCode >= 500) {
      return res.status(statusCode).json({
        success: false,
        message: "Could not extract interview context.",
      });
    }
    return res.status(statusCode).json({ success: false, message: error.message });
  }
};

module.exports = {
  MAX_JOB_DESCRIPTION_LENGTH,
  parseInterviewContext,
  parseResumeUpload,
  resolvePersonalizationMode,
};
