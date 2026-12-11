// models/Feedback.js
// AI-generated feedback for a single answer.

const mongoose = require("mongoose");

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
