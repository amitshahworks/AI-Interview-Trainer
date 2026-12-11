// models/Feedback.js
// AI-generated feedback for a single answer.

const mongoose = require("mongoose");

const codingReviewSchema = new mongoose.Schema(
  {
    functionalCorrectness: { type: String, maxlength: 600, default: "" },
    readability: { type: String, maxlength: 600, default: "" },
    edgeCaseHandling: { type: String, maxlength: 600, default: "" },
    timeComplexity: { type: String, maxlength: 300, default: "" },
    spaceComplexity: { type: String, maxlength: 300, default: "" },
    strengths: { type: [String], default: [] },
    improvementAreas: { type: [String], default: [] },
    suggestedApproach: { type: String, maxlength: 1000, default: "" },
    practiceResultsNote: { type: String, maxlength: 400, default: "" },
  },
  { _id: false }
);

const feedbackSchema = new mongoose.Schema(
  {
    interview: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Interview",
      required: true,
    },
    answer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Answer",
      required: true,
    },
    communication: { type: Number, required: true }, // score out of 10
    confidence: { type: Number, required: true },
    technicalAccuracy: { type: Number, required: true },
    grammar: { type: Number, required: true },
    tips: {
      type: [String], // a short list of improvement tips
      default: [],
    },
    competencyScores: {
      technicalAccuracy: Number,
      communicationClarity: Number,
      problemSolving: Number,
      answerRelevance: Number,
      completeness: Number,
      grammarPresentation: Number,
    },
    strengths: { type: [String], default: [] },
    weaknesses: { type: [String], default: [] },
    missingConcepts: { type: [String], default: [] },
    personalizedModelAnswer: { type: String, default: "" },
    followUpTopics: { type: [String], default: [] },
    behavioralScores: {
      situation: Number,
      task: Number,
      action: Number,
      result: Number,
    },
    codingReview: {
      type: codingReviewSchema,
      default: null,
    },
    provider: {
      type: String,
      enum: ["gemini", "openai", "simulation"],
      default: "simulation",
    },
    evaluationMode: {
      type: String,
      enum: ["ai", "heuristic"],
      default: "heuristic",
    },
    score: {
      type: Number, // overall score for this one answer, out of 10
      required: true,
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

feedbackSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
feedbackSchema.index({ interview: 1, answer: 1 });
feedbackSchema.index({ answer: 1 });

module.exports = mongoose.model("Feedback", feedbackSchema);
