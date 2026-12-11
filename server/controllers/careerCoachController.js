const mongoose = require("mongoose");
const Interview = require("../models/Interview");
const CareerCoachPlan = require("../models/CareerCoachPlan");
const { DEMO_SESSION_TTL_MS, buildInterviewScopeFilter, isDemoRequest } = require("../utils/demoAccount");
const { getConfig, getProviderSequence } = require("../services/aiProviderService");
const { generateCareerCoachEnhancement } = require("../utils/aiHelper");
const { buildDeterministicCoachContent, makeCoachTasks, safeCoachContext } = require("../utils/careerCoachPlan");

const MAX_SOURCE_INTERVIEWS = 50;

const getPlanScope = (req) => ({
  user: req.user._id,
  demoSessionId: isDemoRequest(req) ? req.demoSessionId || null : null,
});

const getCompletedInterviews = (req) =>
  Interview.aggregate([
    { $match: { ...buildInterviewScopeFilter(req), status: "completed" } },
    { $sort: { createdAt: -1 } },
    { $limit: MAX_SOURCE_INTERVIEWS },
    {
      $project: {
        role: 1,
        interviewType: 1,
        difficulty: 1,
        status: 1,
        overallScore: 1,
        competencyBreakdown: 1,
        learningPriorities: 1,
        topicsToLearn: 1,
        weaknesses: 1,
        focusTopics: 1,
        resumeContext: { skills: 1 },
        jobDescriptionContext: {
          requiredSkills: 1,
          technicalCompetencies: 1,
          behavioralCompetencies: 1,
        },
        createdAt: 1,
      },
    },
  ]);

const isEnhancedCoachingAvailable = (req) =>
  !isDemoRequest(req) &&
  getConfig().provider !== "simulation" &&
  getProviderSequence().length > 0;

const buildResponse = (plan, enhancedAvailable) => ({
  plan: {
    ...plan.content,
    _id: plan._id,
    targetRole: plan.targetRole,
    tasks: plan.tasks,
    provider: plan.provider,
    evaluationMode: plan.evaluationMode,
    isSimulated: plan.evaluationMode !== "ai",
    updatedAt: plan.updatedAt,
  },
  enhancedAvailable,
});

const buildPlanValues = (interviews, targetRole, previousTasks = []) => {
  const content = buildDeterministicCoachContent(interviews, targetRole);
  return {
    content,
    tasks: makeCoachTasks(content.sevenDayPlan, previousTasks),
    sourceInterviewIds: interviews.map((interview) => interview._id),
    provider: "simulation",
    evaluationMode: "heuristic",
  };
};

const getCareerCoachPlan = async (req, res) => {
  try {
    let plan = await CareerCoachPlan.findOne(getPlanScope(req));
    if (!plan) {
      const interviews = await getCompletedInterviews(req);
      const values = buildPlanValues(interviews);
      try {
        plan = await CareerCoachPlan.create({
          ...getPlanScope(req),
          targetRole: values.content.targetRole,
          ...values,
          expiresAt: isDemoRequest(req) ? new Date(Date.now() + DEMO_SESSION_TTL_MS) : null,
        });
      } catch (error) {
        if (error.code !== 11000) throw error;
        plan = await CareerCoachPlan.findOne(getPlanScope(req));
        if (!plan) throw error;
      }
    }

    return res.status(200).json(buildResponse(plan, isEnhancedCoachingAvailable(req)));
  } catch (error) {
    console.error("Career coach load error:", error.message);
    return res.status(500).json({ success: false, message: "Could not load career coaching plan" });
  }
};

const refreshCareerCoachPlan = async (req, res) => {
  try {
    const targetRole =
      typeof req.body?.targetRole === "string" ? req.body.targetRole.trim() : "";
    if (targetRole.length > 80) {
      return res.status(400).json({ success: false, message: "Target role must be 80 characters or fewer" });
    }

    const [interviews, existingPlan] = await Promise.all([
      getCompletedInterviews(req),
      CareerCoachPlan.findOne(getPlanScope(req)),
    ]);
    const values = buildPlanValues(interviews, targetRole, existingPlan?.tasks || []);
    let plan = existingPlan;
    if (!plan) {
      try {
        plan = await CareerCoachPlan.create({
          ...getPlanScope(req),
          targetRole: values.content.targetRole,
          ...values,
          expiresAt: isDemoRequest(req) ? new Date(Date.now() + DEMO_SESSION_TTL_MS) : null,
        });
      } catch (error) {
        if (error.code !== 11000) throw error;
        plan = await CareerCoachPlan.findOne(getPlanScope(req));
        if (!plan) throw error;
      }
    } else {
      plan.targetRole = values.content.targetRole;
      plan.content = values.content;
      plan.tasks = values.tasks;
      plan.sourceInterviewIds = values.sourceInterviewIds;
      plan.provider = values.provider;
      plan.evaluationMode = values.evaluationMode;
      if (isDemoRequest(req)) plan.expiresAt = new Date(Date.now() + DEMO_SESSION_TTL_MS);
      await plan.save();
    }

    return res.status(200).json(buildResponse(plan, isEnhancedCoachingAvailable(req)));
  } catch (error) {
    console.error("Career coach refresh error:", error.message);
    return res.status(500).json({ success: false, message: "Could not refresh career coaching plan" });
  }
};

const enhanceCareerCoachPlan = async (req, res) => {
  if (isDemoRequest(req)) {
    return res.status(403).json({ success: false, message: "Enhanced coaching is disabled for demo sessions" });
  }
  if (!isEnhancedCoachingAvailable(req)) {
    return res.status(409).json({
      success: false,
      message: "Enhanced coaching requires an explicitly configured AI provider and API key",
    });
  }

  try {
    const [interviews, existingPlan] = await Promise.all([
      getCompletedInterviews(req),
      CareerCoachPlan.findOne(getPlanScope(req)),
    ]);
    const targetRole =
      typeof req.body?.targetRole === "string" && req.body.targetRole.trim()
        ? req.body.targetRole.trim()
        : existingPlan?.targetRole || "";
    if (targetRole.length > 80) {
      return res.status(400).json({ success: false, message: "Target role must be 80 characters or fewer" });
    }

    const deterministic = buildDeterministicCoachContent(interviews, targetRole);
    const generated = await generateCareerCoachEnhancement(
      safeCoachContext(interviews, deterministic),
      { userId: req.user._id, fallback: deterministic }
    );
    const exerciseById = new Map(
      require("../data/codingQuestionBank").CODING_PROBLEMS.map((problem) => [problem.id, problem])
    );
    const content = generated.evaluationMode === "ai"
      ? {
          ...deterministic,
          learningPriorities: generated.learningPriorities,
          sevenDayPlan: generated.sevenDayPlan,
          thirtyDayRoadmap: generated.thirtyDayRoadmap,
          technicalTopics: generated.technicalTopics,
          behavioralTopics: generated.behavioralTopics,
          codingExercises: generated.codingExerciseIds
            .map((id) => exerciseById.get(id))
            .filter(Boolean)
            .map(({ id, title, difficulty, topic }) => ({ id, title, difficulty, topic })),
          nextInterviewRecommendations: generated.nextInterviewRecommendations,
        }
      : deterministic;
    const values = {
      content,
      tasks: makeCoachTasks(content.sevenDayPlan, existingPlan?.tasks || []),
      sourceInterviewIds: interviews.map((interview) => interview._id),
      provider: generated.evaluationMode === "ai" ? generated.provider : "simulation",
      evaluationMode: generated.evaluationMode,
    };

    let plan = existingPlan;
    if (!plan) {
      plan = await CareerCoachPlan.create({
        ...getPlanScope(req),
        targetRole: content.targetRole,
        ...values,
      });
    } else {
      Object.assign(plan, { targetRole: content.targetRole, ...values });
      await plan.save();
    }
    return res.status(200).json(buildResponse(plan, isEnhancedCoachingAvailable(req)));
  } catch (error) {
    console.error("Career coach enhancement error:", error.message);
    return res.status(500).json({ success: false, message: "Could not generate enhanced coaching" });
  }
};

const updateCoachTask = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.taskId)) {
    return res.status(404).json({ success: false, message: "Learning task not found" });
  }
  if (typeof req.body?.completed !== "boolean") {
    return res.status(400).json({ success: false, message: "Completed must be a boolean" });
  }

  try {
    const plan = await CareerCoachPlan.findOne({
      ...getPlanScope(req),
      "tasks._id": req.params.taskId,
    });
    const task = plan?.tasks.id(req.params.taskId);
    if (!plan || !task) {
      return res.status(404).json({ success: false, message: "Learning task not found" });
    }
    task.completedAt = req.body.completed ? new Date() : null;
    if (isDemoRequest(req)) plan.expiresAt = new Date(Date.now() + DEMO_SESSION_TTL_MS);
    await plan.save();
    return res.status(200).json({ task });
  } catch (error) {
    console.error("Career coach task update error:", error.message);
    return res.status(500).json({ success: false, message: "Could not update learning task" });
  }
};

module.exports = {
  getCareerCoachPlan,
  refreshCareerCoachPlan,
  enhanceCareerCoachPlan,
  updateCoachTask,
};
