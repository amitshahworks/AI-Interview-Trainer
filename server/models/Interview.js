// models/Interview.js
// One "Interview" document represents a single practice session
// (e.g. "Frontend Developer - Mid Level - Technical").
// The actual questions/answers/feedback live in their own collections
// and just reference this interview's _id.

const mongoose = require("mongoose");

const interviewSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    role: {
      type: String, // e.g. "Frontend Developer", "HR Interview"
      required: true,
    },
    experienceLevel: {
      type: String, // e.g. "Fresher", "Mid", "Senior"
      required: true,
    },
    interviewType: {
      type: String, // e.g. "Technical" or "HR"
      required: true,
    },
    interactionMode: {
      type: String,
      enum: ["text", "voice", "coding"],
      default: "text",
    },
    autoSpeakQuestions: {
      type: Boolean,
      default: false,
    },
    difficulty: {
      type: String,
      enum: ["Easy", "Medium", "Hard"],
      default: "Medium",
    },
    focusTopics: {
      type: [String],
      default: [],
    },
    personalizationMode: {
      type: String,
      enum: ["standard", "resume", "job-description", "combined"],
      default: "standard",
    },
    resumeContext: {
      skills: { type: [String], default: [] },
      programmingLanguages: { type: [String], default: [] },
      projects: { type: [String], default: [] },
      education: { type: [String], default: [] },
      experience: { type: [String], default: [] },
      certifications: { type: [String], default: [] },
      achievements: { type: [String], default: [] },
      experienceYears: { type: Number, default: 0 },
      projectCount: { type: Number, default: 0 },
    },
    jobDescriptionContext: {
      targetRole: { type: String, default: "" },
      requiredSkills: { type: [String], default: [] },
      technicalCompetencies: { type: [String], default: [] },
      responsibilityAreas: { type: [String], default: [] },
      behavioralCompetencies: { type: [String], default: [] },
      experienceRequirement: { type: String, default: "" },
    },
    totalQuestions: {
      type: Number,
      default: 5, // keep sessions short and simple
    },
    status: {
      type: String,
      enum: ["in-progress", "completed"],
      default: "in-progress",
    },
    // these get filled in once the interview is completed
    overallScore: {
      type: Number,
      default: 0,
    },
    strengths: {
      type: [String],
      default: [],
    },
    weaknesses: {
      type: [String],
      default: [],
    },
    topicsToLearn: {
      type: [String],
      default: [],
    },
    nextSteps: {
      type: [String],
      default: [],
    },
    strongestSkills: {
      type: [String],
      default: [],
    },
    learningPriorities: {
      type: [String],
      default: [],
    },
    practiceTopics: {
      type: [String],
      default: [],
    },
    competencyBreakdown: {
      technicalAccuracy: { type: Number, default: null },
      communicationClarity: { type: Number, default: null },
      problemSolving: { type: Number, default: null },
      answerRelevance: { type: Number, default: null },
      completeness: { type: Number, default: null },
      grammarPresentation: { type: Number, default: null },
    },
    skillAlignment: {
      matchedSkills: { type: [String], default: [] },
      missingSkills: { type: [String], default: [] },
      matchPercentage: { type: Number, default: null },
    },
    aiProvider: {
      type: String,
      enum: ["gemini", "openai", "simulation", "mixed"],
      default: "simulation",
    },
    providersUsed: {
      type: [String],
      enum: ["gemini", "openai", "simulation"],
      default: [],
    },
    evaluationMode: {
      type: String,
      enum: ["ai", "heuristic", "mixed"],
      default: "heuristic",
    },
    demoSessionId: {
      type: String,
      default: null,
      index: true,
    },
    isSample: {
      type: Boolean,
      default: false,
    },
    isSimulated: {
      type: Boolean,
      default: false,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

interviewSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
interviewSchema.index({ user: 1, createdAt: -1 });
interviewSchema.index({ user: 1, status: 1, createdAt: -1 });
interviewSchema.index({ user: 1, demoSessionId: 1, createdAt: -1 });

module.exports = mongoose.model("Interview", interviewSchema);
