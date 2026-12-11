// models/Answer.js
// Stores the user's answer to a specific question.

const mongoose = require("mongoose");

const practiceTestResultSchema = new mongoose.Schema(
  {
    index: { type: Number, min: 0, max: 29, required: true },
    passed: { type: Boolean, required: true },
    expected: { type: String, maxlength: 400, default: "" },
    actual: { type: String, maxlength: 400, default: "" },
    durationMs: { type: Number, min: 0, max: 1500, default: 0 },
  },
  { _id: false }
);

const practiceResultsSchema = new mongoose.Schema(
  {
    source: { type: String, enum: ["browser-practice"], default: "browser-practice" },
    authoritative: { type: Boolean, default: false },
    total: { type: Number, min: 0, max: 30, default: 0 },
    passed: { type: Number, min: 0, max: 30, default: 0 },
    failed: { type: Number, min: 0, max: 30, default: 0 },
    results: { type: [practiceTestResultSchema], default: [] },
    consoleOutput: { type: String, maxlength: 2000, default: "" },
    consoleOverflow: { type: Boolean, default: false },
  },
  { _id: false }
);

const answerSchema = new mongoose.Schema(
  {
    interview: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Interview",
      required: true,
    },
    question: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Question",
      required: true,
    },
    text: {
      type: String,
      required: true,
    },
    sourceCode: {
      type: String,
      maxlength: 12000,
      default: "",
    },
    language: {
      type: String,
      enum: ["javascript"],
      default: "javascript",
    },
    practiceResults: {
      type: practiceResultsSchema,
      default: null,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

answerSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
answerSchema.index({ interview: 1, question: 1 }, { unique: true });
answerSchema.index({ question: 1 });

module.exports = mongoose.model("Answer", answerSchema);
