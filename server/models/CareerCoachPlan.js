const mongoose = require("mongoose");

const coachTaskSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    title: { type: String, required: true, maxlength: 220 },
    day: { type: Number, required: true, min: 1, max: 7 },
    category: { type: String, required: true, maxlength: 60 },
    completedAt: { type: Date, default: null },
  },
  { _id: true }
);

const careerCoachPlanSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    demoSessionId: { type: String, default: null },
    targetRole: { type: String, default: "", maxlength: 80 },
    content: { type: mongoose.Schema.Types.Mixed, required: true },
    tasks: { type: [coachTaskSchema], default: [] },
    sourceInterviewIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Interview" }],
    provider: {
      type: String,
      enum: ["gemini", "openai", "simulation"],
      default: "simulation",
    },
    evaluationMode: { type: String, enum: ["ai", "heuristic"], default: "heuristic" },
    expiresAt: { type: Date, default: null },
  },
  { timestamps: true }
);

careerCoachPlanSchema.index({ user: 1, demoSessionId: 1 }, { unique: true });
careerCoachPlanSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("CareerCoachPlan", careerCoachPlanSchema);
