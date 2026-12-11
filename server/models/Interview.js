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
