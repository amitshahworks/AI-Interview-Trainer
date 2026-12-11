// models/Answer.js
// Stores the user's answer to a specific question.

const mongoose = require("mongoose");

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
