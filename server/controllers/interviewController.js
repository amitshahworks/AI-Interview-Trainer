const mongoose = require("mongoose");
const Interview = require("../models/Interview");
const Question = require("../models/Question");
const Answer = require("../models/Answer");
const Feedback = require("../models/Feedback");
const {
  generateQuestion,
  evaluateAnswer,
  evaluateCodingAnswer,
  generateSummary,
} = require("../utils/aiHelper");
const {
  getCodingProblemById,
  getCodingProblemForOrder,
  getPublicCodingProblem,
} = require("../data/codingQuestionBank");
const {
  ALLOWED_ROLES,
  ALLOWED_EXPERIENCE_LEVELS,
  ALLOWED_INTERVIEW_TYPES,
  ALLOWED_DIFFICULTIES,
  ALLOWED_QUESTION_COUNTS,
  MAX_ANSWER_LENGTH,
  MAX_DEMO_INTERVIEWS_PER_SESSION,
  MAX_GLOBAL_DEMO_INTERVIEWS,
  MAX_REGULAR_USER_INTERVIEWS_PER_24H,
  DEMO_SESSION_TTL_MS,
  STALE_DEMO_INTERVIEW_AGE_MS,
  isDemoRequest,
  buildInterviewScopeFilter,
} = require("../utils/demoAccount");
const {
  extractSkills,
  sanitizeResumeContext,
  sanitizeJobDescriptionContext,
} = require("../services/contextExtractor");
const { parseInterviewFilters } = require("../utils/interviewFilters");

const activeLocks = new Map();
const MAX_CODING_SOURCE_LENGTH = 12000;
const MAX_PRACTICE_OUTPUT_LENGTH = 2000;

/**
 * Serializes async critical sections sharing a lock key so concurrent
 * requests cannot bypass quota checks or insert duplicate answers.
 *
 * @template T
 * @param {string} lockKey Key identifying the critical section.
 * @param {() => Promise<T>} fn Async callback to run exclusively for this key.
 * @returns {Promise<T>} Callback result.
 */
const withKeyLock = async (lockKey, fn) => {
  const prev = activeLocks.get(lockKey) || Promise.resolve();
  let release;
  const current = new Promise((resolve) => {
    release = resolve;
  });
  activeLocks.set(lockKey, current);

  await prev.catch(() => {});

  try {
    return await fn();
  } finally {
    release();
    if (activeLocks.get(lockKey) === current) {
      activeLocks.delete(lockKey);
    }
  }
};

const createHttpError = (status, message) => {
  const error = new Error(message);
  error.statusCode = status;
  return error;
};

const getInterviewContext = (interview) => ({
  role: interview.role,
  experienceLevel: interview.experienceLevel,
  interviewType: interview.interviewType,
  interactionMode: interview.interactionMode || "text",
  difficulty: interview.difficulty || "Medium",
  totalQuestions: interview.totalQuestions || 5,
  personalizationMode: interview.personalizationMode || "standard",
  focusTopics: interview.focusTopics || [],
  resumeContext: interview.resumeContext || {},
  jobDescriptionContext: interview.jobDescriptionContext || {},
});

const recordProviderUse = (interview, ...results) => {
  const providers = new Set(interview.providersUsed || []);
  for (const result of results) {
    providers.add(
      ["gemini", "openai", "simulation"].includes(result?.provider)
        ? result.provider
        : "simulation"
    );
  }
  interview.providersUsed = [...providers];
  interview.aiProvider =
    providers.size > 1 ? "mixed" : [...providers][0] || "simulation";
  interview.evaluationMode =
    providers.has("simulation") && providers.size > 1
      ? "mixed"
      : providers.has("simulation")
        ? "heuristic"
        : "ai";
  interview.isSimulated = Boolean(interview.isSimulated || providers.has("simulation"));
};

const buildFeedbackFields = (feedbackData, isDemo, expiresAt) => ({
  communication: feedbackData.communication,
  confidence: feedbackData.communication,
  technicalAccuracy: feedbackData.technicalAccuracy,
  grammar: feedbackData.grammar,
  tips: feedbackData.tips,
  score: feedbackData.score,
  competencyScores: feedbackData.competencyScores,
  strengths: feedbackData.strengths || [],
  weaknesses: feedbackData.weaknesses || [],
  missingConcepts: feedbackData.missingConcepts || [],
  personalizedModelAnswer: feedbackData.personalizedModelAnswer || "",
  followUpTopics: feedbackData.followUpTopics || [],
  behavioralScores: feedbackData.behavioralScores || undefined,
  provider: isDemo ? "simulation" : feedbackData.provider || "simulation",
  evaluationMode: isDemo ? "heuristic" : feedbackData.evaluationMode || "heuristic",
  isSimulated: Boolean(isDemo || feedbackData.isSimulated),
  codingReview: feedbackData.codingReview || null,
  expiresAt,
});

const calculateSkillAlignment = (interview) => {
  const resumeSkills = interview.resumeContext?.skills || [];
  const requiredSkills = interview.jobDescriptionContext?.requiredSkills || [];
  if (!resumeSkills.length || !requiredSkills.length) return null;
  const resume = new Set(resumeSkills.map((skill) => skill.toLowerCase()));
  const matchedSkills = requiredSkills.filter((skill) => resume.has(skill.toLowerCase()));
  const missingSkills = requiredSkills.filter((skill) => !resume.has(skill.toLowerCase()));
  return {
    matchedSkills,
    missingSkills,
    matchPercentage: Math.round((matchedSkills.length / requiredSkills.length) * 100),
  };
};

const hasResumeContext = (context) =>
  Boolean(
    context &&
      (context.skills.length ||
        context.programmingLanguages.length ||
        context.projects.length ||
        context.education.length ||
        context.experience.length ||
        context.certifications.length ||
        context.achievements.length ||
        context.experienceYears)
  );

const hasJobDescriptionContext = (context) =>
  Boolean(
    context &&
      (context.targetRole ||
        context.requiredSkills.length ||
        context.technicalCompetencies.length ||
        context.responsibilityAreas.length ||
        context.behavioralCompetencies.length ||
        context.experienceRequirement)
  );

const calculateCompetencyBreakdown = (feedbackList) => {
  const aiEvaluations = feedbackList.filter(
    (item) => item.evaluationMode === "ai" && !item.isSimulated
  );
  if (!aiEvaluations.length) return null;

  const fields = [
    "technicalAccuracy",
    "communicationClarity",
    "problemSolving",
    "answerRelevance",
    "completeness",
    "grammarPresentation",
  ];
  return Object.fromEntries(
    fields.map((field) => {
      const scores = aiEvaluations
        .map((item) => Number(item.competencyScores?.[field]))
        .filter(Number.isFinite);
      const average = scores.length
        ? scores.reduce((sum, score) => sum + score, 0) / scores.length
        : 0;
      return [field, Math.round(average * 10) / 10];
    })
  );
};

const applySummary = (interview, summary, feedbackList) => {
  interview.status = "completed";
  interview.overallScore = summary.overallScore;
  interview.strengths = summary.strengths;
  interview.weaknesses = summary.weaknesses;
  interview.topicsToLearn = summary.topicsToLearn;
  interview.nextSteps = summary.nextSteps;
  interview.strongestSkills = summary.strongestSkills || [];
  interview.learningPriorities = summary.learningPriorities || [];
  interview.practiceTopics = summary.practiceTopics || summary.topicsToLearn || [];
  interview.competencyBreakdown =
    interview.interviewType === "Coding" ? null : calculateCompetencyBreakdown(feedbackList);
  interview.skillAlignment = calculateSkillAlignment(interview) || {
    matchedSkills: [],
    missingSkills: [],
    matchPercentage: null,
  };
};

const buildCodingSummary = (feedbackList) => {
  const reviews = feedbackList
    .map((item) => item.codingReview)
    .filter(Boolean);
  const unique = (items) => [...new Set(items.filter(Boolean))].slice(0, 6);
  return {
    overallScore: null,
    strengths: unique(reviews.flatMap((review) => review.strengths || [])),
    weaknesses: unique(reviews.flatMap((review) => review.improvementAreas || [])),
    strongestSkills: [],
    learningPriorities: ["Review complexity and edge-case analysis for each solution"],
    practiceTopics: ["Arrays", "Strings", "Searching and sorting"],
    topicsToLearn: ["Time and space complexity", "Algorithmic edge cases"],
    nextSteps: ["Review the code feedback and practice cases; browser results are not authoritative."],
  };
};

const serializeQuestion = (question) => ({
  id: question._id,
  text: question.text,
  order: question.order,
  focusArea: question.focusArea,
  codingProblem: question.codingProblemId
    ? getPublicCodingProblem(question.codingProblemId)
    : null,
});

const sanitizePracticeResults = (rawResults, problem) => {
  if (rawResults === undefined || rawResults === null) return null;
  if (!rawResults || typeof rawResults !== "object" || Array.isArray(rawResults)) {
    throw createHttpError(400, "Practice results must be an object.");
  }
  if (
    !Array.isArray(rawResults.results) ||
    rawResults.results.length > Math.min(30, problem.practiceTests.length)
  ) {
    throw createHttpError(400, "Practice result count is invalid.");
  }

  const seen = new Set();
  const results = rawResults.results.map((result) => {
    if (
      !result ||
      typeof result !== "object" ||
      !Number.isInteger(result.index) ||
      result.index < 0 ||
      result.index >= problem.practiceTests.length ||
      seen.has(result.index) ||
      typeof result.passed !== "boolean" ||
      typeof result.actual !== "string" ||
      result.actual.length > 400 ||
      !Number.isFinite(result.durationMs) ||
      result.durationMs < 0 ||
      result.durationMs > 1500
    ) {
      throw createHttpError(400, "A practice test result is invalid.");
    }
    seen.add(result.index);
    return {
      index: result.index,
      passed: result.passed,
      expected: JSON.stringify(problem.practiceTests[result.index].expected).slice(0, 400),
      actual: result.actual,
      durationMs: Math.round(result.durationMs),
    };
  });
  const passed = results.filter((result) => result.passed).length;
  return {
    source: "browser-practice",
    authoritative: false,
    total: results.length,
    passed,
    failed: results.length - passed,
    results,
    consoleOutput:
      typeof rawResults.consoleOutput === "string"
        ? rawResults.consoleOutput.slice(0, MAX_PRACTICE_OUTPUT_LENGTH)
        : "",
    consoleOverflow: Boolean(rawResults.consoleOverflow),
  };
};

const getRecentAnswerContext = async (interviewId, limit = 3) => {
  const questions = await Question.find({ interview: interviewId })
    .sort({ order: -1 })
    .limit(limit)
    .lean();
  const questionIds = questions.map((question) => question._id);
  const [answers, feedbacks] = await Promise.all([
    Answer.find({ question: { $in: questionIds } }).lean(),
    Feedback.find({ interview: interviewId }).lean(),
  ]);
  const answerByQuestion = new Map(answers.map((answer) => [String(answer.question), answer]));
  const feedbackByAnswer = new Map(feedbacks.map((feedback) => [String(feedback.answer), feedback]));
  return questions
    .reverse()
    .map((question) => {
      const answer = answerByQuestion.get(String(question._id));
      const feedback = answer ? feedbackByAnswer.get(String(answer._id)) : null;
      return {
        question: question.text,
        answer: answer?.text || "",
        weakAreas: (feedback?.weaknesses || []).slice(0, 3),
        followUpTopics: (feedback?.followUpTopics || []).slice(0, 3),
      };
    })
    .filter((item) => item.answer);
};

/**
 * Deletes an interview and all dependent Question, Answer, and Feedback records.
 *
 * @param {import("mongoose").Types.ObjectId|string} interviewId Target interview id.
 */
const deleteInterviewCascade = async (interviewId) => {
  const questions = await Question.find({ interview: interviewId }).select("_id");
  const questionIds = questions.map((q) => q._id);
  const answers = await Answer.find({
    $or: [{ interview: interviewId }, { question: { $in: questionIds } }],
  }).select("_id");
  const answerIds = answers.map((a) => a._id);

  await Promise.all([
    Feedback.deleteMany({
      $or: [{ interview: interviewId }, { answer: { $in: answerIds } }],
    }),
    Answer.deleteMany({
      $or: [{ interview: interviewId }, { question: { $in: questionIds } }],
    }),
    Question.deleteMany({ interview: interviewId }),
  ]);
  await Interview.deleteOne({ _id: interviewId });
};

const pruneStaleDemoInterviewsIfNeeded = async (demoUserId) => {
  const activeCount = await Interview.countDocuments({
    user: demoUserId,
    demoSessionId: { $ne: null },
  });

  if (activeCount < MAX_GLOBAL_DEMO_INTERVIEWS) {
    return activeCount;
  }

  const cutoff = new Date(Date.now() - STALE_DEMO_INTERVIEW_AGE_MS);
  const overflow = activeCount - MAX_GLOBAL_DEMO_INTERVIEWS + 1;

  const staleCandidates = await Interview.find({
    user: demoUserId,
    demoSessionId: { $ne: null },
    createdAt: { $lt: cutoff },
  })
    .sort({ createdAt: 1 })
    .limit(overflow)
    .select("_id");

  for (const candidate of staleCandidates) {
    await deleteInterviewCascade(candidate._id);
  }

  return Interview.countDocuments({
    user: demoUserId,
    demoSessionId: { $ne: null },
  });
};

/**
 * Fetches batched Q&A details and repairs any interrupted interview state
 * (e.g. missing feedback or missing next question after an interrupted POST).
 *
 * @param {object} interview Mongoose Interview document.
 * @param {boolean} isDemo Whether request is from the demo user.
 * @returns {Promise<{ details: Array, currentQuestion: object|null, answeredCount: number, lastFeedback: object|null }>}
 */
const loadAndRecoverInterviewState = async (interview, isDemo) => {
  const buildBatchedDetails = async () => {
    const [questions, answers, feedbacks] = await Promise.all([
      Question.find({ interview: interview._id }).sort({ order: 1 }),
      Answer.find({ interview: interview._id }),
      Feedback.find({ interview: interview._id }),
    ]);

    const answerByQuestionId = new Map(answers.map((a) => [String(a.question), a]));
    const feedbackByAnswerId = new Map(feedbacks.map((f) => [String(f.answer), f]));

    const details = questions.map((question) => {
      const answer = answerByQuestionId.get(String(question._id)) || null;
      const feedback = answer ? feedbackByAnswerId.get(String(answer._id)) || null : null;
      return { question, answer, feedback };
    });

    return { questions, answers, details };
  };

  let state = await buildBatchedDetails();
  const hasMissingFeedback = state.details.some((d) => d.answer && !d.feedback);
  const allQuestionsAnswered =
    state.questions.length > 0 && state.details.every((d) => Boolean(d.answer));

  const needsRecovery =
    hasMissingFeedback ||
    (interview.status === "in-progress" && allQuestionsAnswered);

  if (needsRecovery) {
    await withKeyLock(`answer:interview:${interview._id}`, async () => {
      state = await buildBatchedDetails();

      // 1. Recover any Answer missing its Feedback
      for (const item of state.details) {
        if (item.answer && !item.feedback) {
          const codingProblem = item.question.codingProblemId
            ? getCodingProblemById(item.question.codingProblemId)
            : null;
          const feedbackData =
            interview.interviewType === "Coding" && codingProblem && item.answer.sourceCode
              ? await evaluateCodingAnswer(
                  item.answer.sourceCode,
                  codingProblem,
                  item.answer.practiceResults,
                  {
                    forceSimulated: isDemo,
                    userId: String(interview.user),
                  }
                )
              : await evaluateAnswer(
                  item.question.text,
                  item.answer.text,
                  interview.role,
                  {
                    forceSimulated: isDemo,
                    userId: String(interview.user),
                    interviewContext: getInterviewContext(interview),
                  }
                );
          await Feedback.create({
            interview: interview._id,
            answer: item.answer._id,
            ...buildFeedbackFields(
              feedbackData,
              isDemo,
              interview.expiresAt || null
            ),
          });
          recordProviderUse(interview, feedbackData);
          await interview.save();
        }
      }

      // 2. Recover missing nextQuestion or final summary if interview is still in-progress
      if (interview.status === "in-progress") {
        state = await buildBatchedDetails();
        const answeredCount = state.details.filter((d) => Boolean(d.answer)).length;
        const hasUnanswered = state.details.some((d) => !d.answer);

        if (!hasUnanswered && answeredCount < interview.totalQuestions) {
          if (interview.interviewType === "Coding") {
            const codingProblem = getCodingProblemForOrder(
              interview.difficulty,
              answeredCount + 1,
              state.questions.map((item) => item.codingProblemId).filter(Boolean)
            );
            if (!codingProblem) throw createHttpError(500, "No coding practice problem is available.");
            await Question.create({
              interview: interview._id,
              text: codingProblem.title,
              order: answeredCount + 1,
              focusArea: codingProblem.topic,
              codingProblemId: codingProblem.id,
              provider: "simulation",
              evaluationMode: "heuristic",
              expiresAt: interview.expiresAt || null,
            });
            await interview.save();
          } else {
            const previousQuestions = state.questions.map((q) => q.text);
            const nextQuestionResult = await generateQuestion(
              interview.role,
              interview.experienceLevel,
              interview.interviewType,
              previousQuestions,
              answeredCount + 1,
              {
                forceSimulated: isDemo,
                userId: String(interview.user),
                interviewContext: getInterviewContext(interview),
                recentAnswers: state.details.slice(-3).map((detail) => ({
                  question: detail.question.text,
                  answer: detail.answer?.text || "",
                  weakAreas: detail.feedback?.weaknesses || [],
                  followUpTopics: detail.feedback?.followUpTopics || [],
                })),
              }
            );

            await Question.create({
              interview: interview._id,
              text: nextQuestionResult.text,
              order: answeredCount + 1,
              focusArea: nextQuestionResult.focusArea,
              provider: isDemo ? "simulation" : nextQuestionResult.provider,
              evaluationMode: isDemo ? "heuristic" : nextQuestionResult.evaluationMode,
              expiresAt: interview.expiresAt || null,
            });
            recordProviderUse(interview, nextQuestionResult);
            await interview.save();
          }
        } else if (!hasUnanswered && answeredCount >= interview.totalQuestions) {
          const allFeedback = await Feedback.find({ interview: interview._id });
          const summary =
            interview.interviewType === "Coding"
              ? buildCodingSummary(allFeedback)
              : await generateSummary(interview.role, allFeedback, {
                  forceSimulated: isDemo,
                  userId: String(interview.user),
                  interviewContext: getInterviewContext(interview),
                });
          if (interview.interviewType !== "Coding") recordProviderUse(interview, summary);
          applySummary(interview, summary, allFeedback);
          await interview.save();
        }
      }

      state = await buildBatchedDetails();
    });
  }

  const unansweredItem = state.details.find((d) => !d.answer) || null;
  const answeredItems = state.details.filter((d) => Boolean(d.answer));
  const lastFeedback =
    answeredItems.length > 0 ? answeredItems[answeredItems.length - 1].feedback : null;

  return {
    details: state.details,
    answeredCount: answeredItems.length,
    currentQuestion:
      interview.status === "in-progress" && unansweredItem
      ? serializeQuestion(unansweredItem.question)
        : null,
    lastFeedback,
  };
};

// POST /api/interview/start
const startInterview = async (req, res) => {
  try {
    const body = req.body || {};
    const {
      role,
      experienceLevel,
      interviewType,
      resumeContext: rawResumeContext,
      jobDescriptionContext: rawJobDescriptionContext,
    } = body;
    const interactionMode =
      body.interactionMode === undefined
        ? interviewType === "Coding"
          ? "coding"
          : "text"
        : body.interactionMode;
    const autoSpeakQuestions = body.autoSpeakQuestions === undefined
      ? false
      : body.autoSpeakQuestions;
    const difficulty = body.difficulty === undefined ? "Medium" : body.difficulty;
    const totalQuestions = body.totalQuestions === undefined ? 5 : Number(body.totalQuestions);
    const rawFocusTopics = body.focusTopics === undefined ? [] : body.focusTopics;

    if (
      !ALLOWED_ROLES.includes(role) ||
      !ALLOWED_EXPERIENCE_LEVELS.includes(experienceLevel) ||
      !ALLOWED_INTERVIEW_TYPES.includes(interviewType) ||
      !["text", "voice", "coding"].includes(interactionMode) ||
      (interviewType === "Coding" && interactionMode !== "coding") ||
      (interviewType !== "Coding" && interactionMode === "coding") ||
      typeof autoSpeakQuestions !== "boolean" ||
      (autoSpeakQuestions && interactionMode !== "voice") ||
      !ALLOWED_DIFFICULTIES.includes(difficulty) ||
      !ALLOWED_QUESTION_COUNTS.includes(totalQuestions) ||
      !Array.isArray(rawFocusTopics) ||
      rawFocusTopics.length > 8 ||
      rawFocusTopics.some(
        (topic) => typeof topic !== "string" || topic.length > 80
      ) ||
      (rawResumeContext !== undefined &&
        (!rawResumeContext || typeof rawResumeContext !== "object" || Array.isArray(rawResumeContext))) ||
      (rawJobDescriptionContext !== undefined &&
        (!rawJobDescriptionContext ||
          typeof rawJobDescriptionContext !== "object" ||
          Array.isArray(rawJobDescriptionContext)))
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid interview configuration and personalization context.",
      });
    }

    const isDemo = isDemoRequest(req);
    if (isDemo && (rawResumeContext || rawJobDescriptionContext)) {
      return res.status(403).json({
        success: false,
        message: "Resume and job description personalization are disabled for the public demo.",
      });
    }

    const resumeContext = rawResumeContext
      ? sanitizeResumeContext(rawResumeContext)
      : null;
    const jobDescriptionContext = rawJobDescriptionContext
      ? sanitizeJobDescriptionContext(rawJobDescriptionContext)
      : null;
    if (rawResumeContext && !hasResumeContext(resumeContext)) {
      return res.status(400).json({
        success: false,
        message: "Add at least one supported resume detail or remove the resume context.",
      });
    }
    if (rawJobDescriptionContext && !hasJobDescriptionContext(jobDescriptionContext)) {
      return res.status(400).json({
        success: false,
        message: "Add at least one supported job detail or remove the job description context.",
      });
    }
    const retainedResumeContext = resumeContext
      ? {
          skills: resumeContext.skills,
          programmingLanguages: resumeContext.programmingLanguages,
          experienceYears: resumeContext.experienceYears,
          projectCount: resumeContext.projectCount,
        }
      : null;
    const focusTopics = extractSkills(rawFocusTopics.join(" "));
    const personalizationMode =
      resumeContext && jobDescriptionContext
        ? "combined"
        : resumeContext
          ? "resume"
          : jobDescriptionContext
            ? "job-description"
            : "standard";

    const lockKey = isDemo ? "start:demo-global" : `start:user:${req.user._id}`;

    const created = await withKeyLock(lockKey, async () => {
      let expiresAt = null;

      if (isDemo) {
        const sessionInterviewCount = await Interview.countDocuments({
          user: req.user._id,
          demoSessionId: req.demoSessionId,
        });

        if (sessionInterviewCount >= MAX_DEMO_INTERVIEWS_PER_SESSION) {
          throw createHttpError(
            429,
            `Demo session limit reached (${MAX_DEMO_INTERVIEWS_PER_SESSION} interviews max per session).`
          );
        }

        const globalCount = await pruneStaleDemoInterviewsIfNeeded(req.user._id);
        if (globalCount >= MAX_GLOBAL_DEMO_INTERVIEWS) {
          throw createHttpError(
            429,
            "Public demo capacity is temporarily full. Please try again in a few minutes."
          );
        }

        expiresAt = new Date(Date.now() + DEMO_SESSION_TTL_MS);
      } else {
        const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const recentCount = await Interview.countDocuments({
          user: req.user._id,
          createdAt: { $gte: since24h },
        });
        if (recentCount >= MAX_REGULAR_USER_INTERVIEWS_PER_24H) {
          throw createHttpError(
            429,
            `Daily interview limit reached (${MAX_REGULAR_USER_INTERVIEWS_PER_24H} interviews per 24 hours).`
          );
        }
      }

      const interview = await Interview.create({
        user: req.user._id,
        role,
        experienceLevel,
        interviewType,
        interactionMode,
        autoSpeakQuestions,
        difficulty,
        totalQuestions,
        focusTopics,
        personalizationMode,
        resumeContext: retainedResumeContext || undefined,
        jobDescriptionContext: jobDescriptionContext || undefined,
        demoSessionId: isDemo ? req.demoSessionId : null,
        isSimulated: isDemo,
        expiresAt,
      });

      try {
        if (isDemo) {
          const [postSessionCount, postGlobalCount] = await Promise.all([
            Interview.countDocuments({
              user: req.user._id,
              demoSessionId: req.demoSessionId,
            }),
            Interview.countDocuments({
              user: req.user._id,
              demoSessionId: { $ne: null },
            }),
          ]);

          if (
            postSessionCount > MAX_DEMO_INTERVIEWS_PER_SESSION ||
            postGlobalCount > MAX_GLOBAL_DEMO_INTERVIEWS
          ) {
            throw createHttpError(
              429,
              "Demo interview quota exceeded. Please try again shortly."
            );
          }
        }

        const codingProblem =
          interviewType === "Coding"
            ? getCodingProblemForOrder(difficulty, 1)
            : null;
        if (interviewType === "Coding" && !codingProblem) {
          throw createHttpError(500, "No coding practice problem is available.");
        }
        const questionResult = codingProblem
          ? {
              text: codingProblem.title,
              focusArea: codingProblem.topic,
              provider: "simulation",
              evaluationMode: "heuristic",
            }
          : await generateQuestion(
              role,
              experienceLevel,
              interviewType,
              [],
              1,
              {
                forceSimulated: isDemo,
                userId: String(req.user._id),
                interviewContext: getInterviewContext(interview),
              }
            );
        if (!questionResult) {
          throw createHttpError(500, "No coding practice problem is available.");
        }

        const question = await Question.create({
          interview: interview._id,
          text: questionResult.text,
          order: 1,
          focusArea: questionResult.focusArea,
          codingProblemId: codingProblem?.id || null,
          provider: isDemo || codingProblem ? "simulation" : questionResult.provider,
          evaluationMode: isDemo || codingProblem ? "heuristic" : questionResult.evaluationMode,
          expiresAt,
        });

        if (!codingProblem) recordProviderUse(interview, questionResult);
        await interview.save();

        return { interview, question, isSimulated: interview.isSimulated };
      } catch (innerError) {
        await deleteInterviewCascade(interview._id).catch(() => {});
        throw innerError;
      }
    });

    return res.status(201).json({
      interviewId: created.interview._id,
      totalQuestions: created.interview.totalQuestions,
      interactionMode: created.interview.interactionMode,
      autoSpeakQuestions: created.interview.autoSpeakQuestions,
      isSimulated: created.isSimulated,
      provider: created.interview.aiProvider,
      evaluationMode: created.interview.evaluationMode,
      question: serializeQuestion(created.question),
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    console.error("Start interview error:", error.message);
    return res.status(500).json({ success: false, message: "Could not start interview" });
  }
};

// POST /api/interview/answer
const submitAnswer = async (req, res) => {
  try {
    const body = req.body || {};
    const { interviewId, questionId, answerText } = body;

    if (
      !mongoose.Types.ObjectId.isValid(interviewId) ||
      !mongoose.Types.ObjectId.isValid(questionId)
    ) {
      return res.status(404).json({ success: false, message: "Interview or question not found" });
    }

    const result = await withKeyLock(`answer:interview:${interviewId}`, async () => {
      const interview = await Interview.findOne({ _id: interviewId, user: req.user._id });
      if (!interview) {
        throw createHttpError(404, "Interview not found");
      }

      const isDemo = isDemoRequest(req);
      if (isDemo) {
        if (!interview.demoSessionId) {
          throw createHttpError(
            403,
            "Shared sample interviews are read-only in demo mode."
          );
        }
        if (interview.demoSessionId !== req.demoSessionId) {
          throw createHttpError(404, "Interview not found");
        }
      }

      if (interview.status === "completed") {
        throw createHttpError(400, "Interview is already completed");
      }

      const question = await Question.findOne({ _id: questionId, interview: interview._id });
      if (!question) {
        throw createHttpError(404, "Question not found");
      }

      const codingMode = interview.interviewType === "Coding";
      let cleanAnswerText;
      let cleanSourceCode = "";
      let language = "javascript";
      let practiceResults = null;
      let codingProblem = null;
      if (codingMode) {
        if (interview.interactionMode !== "coding") {
          throw createHttpError(400, "Coding interview configuration is invalid.");
        }
        if (typeof body.sourceCode !== "string" || !body.sourceCode.trim()) {
          throw createHttpError(400, "Please provide a non-empty JavaScript solution.");
        }
        cleanSourceCode = body.sourceCode.trim();
        if (cleanSourceCode.length > MAX_CODING_SOURCE_LENGTH) {
          throw createHttpError(
            400,
            `Source code must be ${MAX_CODING_SOURCE_LENGTH} characters or fewer.`
          );
        }
        if (body.language !== "javascript") {
          throw createHttpError(400, "Only JavaScript coding submissions are supported.");
        }
        language = body.language;
        codingProblem = question.codingProblemId
          ? getCodingProblemById(question.codingProblemId)
          : null;
        if (!codingProblem) {
          throw createHttpError(409, "The coding problem is no longer available.");
        }
        practiceResults = sanitizePracticeResults(body.practiceResults, codingProblem);
        cleanAnswerText = "JavaScript coding solution submitted";
      } else {
        if (typeof answerText !== "string" || !answerText.trim()) {
          throw createHttpError(400, "Please provide a non-empty answer");
        }
        cleanAnswerText = answerText.trim();
        if (cleanAnswerText.length > MAX_ANSWER_LENGTH) {
          throw createHttpError(
            400,
            `Answer must be ${MAX_ANSWER_LENGTH} characters or fewer.`
          );
        }
      }

      const existingAnswer = await Answer.findOne({
        interview: interview._id,
        question: question._id,
      });
      if (existingAnswer) {
        throw createHttpError(409, "This question has already been answered");
      }

      const expiresAt = interview.expiresAt || null;

      let answer;
      try {
        answer = await Answer.create({
          interview: interview._id,
          question: question._id,
          text: cleanAnswerText,
          sourceCode: cleanSourceCode,
          language,
          practiceResults,
          expiresAt,
        });
      } catch (err) {
        if (err && err.code === 11000) {
          throw createHttpError(409, "This question has already been answered");
        }
        throw err;
      }

      const feedbackData = codingMode
        ? await evaluateCodingAnswer(
            cleanSourceCode,
            codingProblem,
            practiceResults,
            {
              forceSimulated: isDemo,
              userId: String(interview.user),
            }
          )
        : await evaluateAnswer(question.text, cleanAnswerText, interview.role, {
            forceSimulated: isDemo,
            userId: String(interview.user),
            interviewContext: getInterviewContext(interview),
          });

      const feedback = await Feedback.create({
        interview: interview._id,
        answer: answer._id,
        ...buildFeedbackFields(feedbackData, isDemo, expiresAt),
      });
      recordProviderUse(interview, feedbackData);

      const answeredCount = await Answer.countDocuments({ interview: interview._id });

      if (answeredCount < interview.totalQuestions) {
        let nextQuestion;
        if (codingMode) {
          const previousQuestions = await Question.find({ interview: interview._id }).sort({ order: 1 });
          const codingNext = getCodingProblemForOrder(
            interview.difficulty,
            answeredCount + 1,
            previousQuestions.map((item) => item.codingProblemId).filter(Boolean)
          );
          if (!codingNext) throw createHttpError(500, "No coding practice problem is available.");
          nextQuestion = await Question.create({
            interview: interview._id,
            text: codingNext.title,
            order: answeredCount + 1,
            focusArea: codingNext.topic,
            codingProblemId: codingNext.id,
            provider: "simulation",
            evaluationMode: "heuristic",
            expiresAt,
          });
        } else {
          const previousQuestions = (
            await Question.find({ interview: interview._id }).sort({ order: 1 })
          ).map((q) => q.text);

          const nextQuestionResult = await generateQuestion(
            interview.role,
            interview.experienceLevel,
            interview.interviewType,
            previousQuestions,
            answeredCount + 1,
            {
              forceSimulated: isDemo,
              userId: String(interview.user),
              interviewContext: getInterviewContext(interview),
              recentAnswers: await getRecentAnswerContext(interview._id),
            }
          );

          nextQuestion = await Question.create({
            interview: interview._id,
            text: nextQuestionResult.text,
            order: answeredCount + 1,
            focusArea: nextQuestionResult.focusArea,
            provider: isDemo ? "simulation" : nextQuestionResult.provider,
            evaluationMode: isDemo ? "heuristic" : nextQuestionResult.evaluationMode,
            expiresAt,
          });
          recordProviderUse(interview, nextQuestionResult);
        }
        await interview.save();

        return {
          feedback,
          completed: false,
          isSimulated: interview.isSimulated,
          provider: interview.aiProvider,
          evaluationMode: interview.evaluationMode,
          nextQuestion: serializeQuestion(nextQuestion),
        };
      }

      const allFeedback = await Feedback.find({ interview: interview._id });
      const summary = codingMode
        ? buildCodingSummary(allFeedback)
        : await generateSummary(interview.role, allFeedback, {
            forceSimulated: isDemo,
            userId: String(interview.user),
            interviewContext: getInterviewContext(interview),
          });

      if (!codingMode) recordProviderUse(interview, summary);
      applySummary(interview, summary, allFeedback);
      await interview.save();

      return {
        feedback,
        completed: true,
        summary: {
          ...summary,
          interviewType: interview.interviewType,
          interactionMode: interview.interactionMode || "text",
          isSimulated: interview.isSimulated,
          provider: interview.aiProvider,
          evaluationMode: interview.evaluationMode,
          providersUsed: interview.providersUsed,
          competencyBreakdown: interview.competencyBreakdown,
          skillAlignment: interview.skillAlignment,
        },
        isSimulated: interview.isSimulated,
        provider: interview.aiProvider,
        evaluationMode: interview.evaluationMode,
      };
    });

    return res.status(200).json(result);
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    console.error("Submit answer error:", error.message);
    return res.status(500).json({ success: false, message: "Could not submit answer" });
  }
};

// GET /api/interview/history
const getHistory = async (req, res) => {
  try {
    const parsedFilters = parseInterviewFilters(req.query);
    if (parsedFilters.error) {
      return res.status(400).json({ success: false, message: parsedFilters.error });
    }
    const scopeFilter = { ...buildInterviewScopeFilter(req), ...parsedFilters.filters };
    const interviews = await Interview.find(scopeFilter)
      .select(
        "role experienceLevel interviewType interactionMode difficulty totalQuestions personalizationMode status overallScore strongestSkills learningPriorities competencyBreakdown isSimulated aiProvider evaluationMode providersUsed createdAt"
      )
      .sort({ createdAt: -1 })
      .lean();
    return res.status(200).json(interviews);
  } catch (error) {
    console.error("Get history error:", error.message);
    return res.status(500).json({ success: false, message: "Could not fetch interview history" });
  }
};

// GET /api/interview/:id/session
const getInterviewSession = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: "Interview not found" });
    }

    const scopeFilter = buildInterviewScopeFilter(req);
    const interview = await Interview.findOne({ _id: req.params.id, ...scopeFilter });
    if (!interview) {
      return res.status(404).json({ success: false, message: "Interview not found" });
    }

    const isDemo = isDemoRequest(req);
    if (isDemo && !interview.demoSessionId) {
      return res.status(403).json({
        success: false,
        message: "Shared sample interviews are read-only in demo mode.",
      });
    }

    const recovered = await loadAndRecoverInterviewState(interview, isDemo);

    return res.status(200).json({
      interview,
      totalQuestions: interview.totalQuestions,
      interactionMode: interview.interactionMode || "text",
      autoSpeakQuestions: Boolean(interview.autoSpeakQuestions),
      answeredCount: recovered.answeredCount,
      isSimulated: Boolean(isDemo || interview.isSimulated),
      provider: interview.aiProvider,
      evaluationMode: interview.evaluationMode,
      providersUsed: interview.providersUsed,
      currentQuestion: recovered.currentQuestion,
      lastFeedback: recovered.lastFeedback,
      details: recovered.details,
    });
  } catch (error) {
    console.error("Get interview session error:", error.message);
    return res.status(500).json({ success: false, message: "Could not load interview session" });
  }
};

// GET /api/interview/:id
const getInterviewDetail = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: "Interview not found" });
    }

    const scopeFilter = buildInterviewScopeFilter(req);
    const interview = await Interview.findOne({ _id: req.params.id, ...scopeFilter });
    if (!interview) {
      return res.status(404).json({ success: false, message: "Interview not found" });
    }

    const isDemo = isDemoRequest(req);
    const recovered = await loadAndRecoverInterviewState(interview, isDemo);

    return res.status(200).json({
      interview,
      details: recovered.details,
      currentQuestion: recovered.currentQuestion,
      answeredCount: recovered.answeredCount,
      provider: interview.aiProvider,
      evaluationMode: interview.evaluationMode,
    });
  } catch (error) {
    console.error("Get interview detail error:", error.message);
    return res.status(500).json({ success: false, message: "Could not fetch interview details" });
  }
};

// DELETE /api/interview/:id
const deleteInterview = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: "Interview not found" });
    }

    const interview = await Interview.findOne({ _id: req.params.id, user: req.user._id });
    if (!interview) {
      return res.status(404).json({ success: false, message: "Interview not found" });
    }

    if (isDemoRequest(req)) {
      if (!interview.demoSessionId) {
        return res.status(403).json({
          success: false,
          message: "Shared sample interviews cannot be deleted in demo mode.",
        });
      }
      if (interview.demoSessionId !== req.demoSessionId) {
        return res.status(404).json({ success: false, message: "Interview not found" });
      }
    }

    await deleteInterviewCascade(interview._id);

    return res.status(200).json({ message: "Interview deleted" });
  } catch (error) {
    console.error("Delete interview error:", error.message);
    return res.status(500).json({ success: false, message: "Could not delete interview" });
  }
};

module.exports = {
  startInterview,
  submitAnswer,
  getHistory,
  getInterviewSession,
  getInterviewDetail,
  deleteInterview,
};
