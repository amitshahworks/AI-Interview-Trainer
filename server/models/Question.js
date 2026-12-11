// models/Question.js
// Each question asked during an interview gets its own document.

const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema(
  {
    interview: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Interview",
      required: true,
    },
    text: {
      type: String,
      required: true,
    },
    order: {
      type: Number, // 1st question, 2nd question, etc.
      required: true,
    },
    focusArea: {
      type: String,
      default: "General practice",
    },
    codingProblemId: {
      type: String,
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
    expiresAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

questionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
questionSchema.index({ interview: 1, order: 1 });

module.exports = mongoose.model("Question", questionSchema);
