const mongoose = require("mongoose");
const Interview = require("../models/Interview");
const Question = require("../models/Question");
const Answer = require("../models/Answer");
const Feedback = require("../models/Feedback");
const { generateQuestion, evaluateAnswer, generateSummary } = require("../utils/aiHelper");
const {
  ALLOWED_ROLES,
  ALLOWED_EXPERIENCE_LEVELS,
  ALLOWED_INTERVIEW_TYPES,
  MAX_ANSWER_LENGTH,
  MAX_DEMO_INTERVIEWS_PER_SESSION,
  MAX_GLOBAL_DEMO_INTERVIEWS,
  MAX_REGULAR_USER_INTERVIEWS_PER_24H,
  DEMO_SESSION_TTL_MS,
  STALE_DEMO_INTERVIEW_AGE_MS,
  isDemoRequest,
  buildInterviewScopeFilter,
} = require("../utils/demoAccount");

const activeLocks = new Map();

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
          const feedbackData = await evaluateAnswer(
            item.question.text,
            item.answer.text,
            interview.role,
            { forceSimulated: isDemo }
          );
          await Feedback.create({
            interview: interview._id,
            answer: item.answer._id,
            communication: feedbackData.communication,
            confidence: feedbackData.confidence,
            technicalAccuracy: feedbackData.technicalAccuracy,
            grammar: feedbackData.grammar,
            tips: feedbackData.tips,
            score: feedbackData.score,
            isSimulated: Boolean(isDemo || feedbackData.isSimulated),
            expiresAt: interview.expiresAt || null,
          });
        }
      }

      // 2. Recover missing nextQuestion or final summary if interview is still in-progress
      if (interview.status === "in-progress") {
        state = await buildBatchedDetails();
        const answeredCount = state.details.filter((d) => Boolean(d.answer)).length;
        const hasUnanswered = state.details.some((d) => !d.answer);

        if (!hasUnanswered && answeredCount < interview.totalQuestions) {
          const previousQuestions = state.questions.map((q) => q.text);
          const nextQuestionResult = await generateQuestion(
            interview.role,
            interview.experienceLevel,
            interview.interviewType,
            previousQuestions,
            answeredCount + 1,
            { forceSimulated: isDemo }
          );

          await Question.create({
            interview: interview._id,
            text: nextQuestionResult.text,
            order: answeredCount + 1,
            expiresAt: interview.expiresAt || null,
          });
          if (nextQuestionResult.isSimulated) {
            interview.isSimulated = true;
            await interview.save();
          }
        } else if (!hasUnanswered && answeredCount >= interview.totalQuestions) {
          const allFeedback = await Feedback.find({ interview: interview._id });
          const summary = await generateSummary(interview.role, allFeedback, {
            forceSimulated: isDemo,
          });
          const summaryIsSimulated = Boolean(isDemo || summary.isSimulated);

          interview.status = "completed";
          interview.overallScore = summary.overallScore;
          interview.strengths = summary.strengths;
          interview.weaknesses = summary.weaknesses;
          interview.topicsToLearn = summary.topicsToLearn;
          interview.nextSteps = summary.nextSteps;
          interview.isSimulated = Boolean(interview.isSimulated || summaryIsSimulated);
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
        ? {
            id: unansweredItem.question._id,
            text: unansweredItem.question.text,
            order: unansweredItem.question.order,
          }
        : null,
    lastFeedback,
  };
};

// POST /api/interview/start
const startInterview = async (req, res) => {
  try {
    const { role, experienceLevel, interviewType } = req.body || {};

    if (
      !ALLOWED_ROLES.includes(role) ||
      !ALLOWED_EXPERIENCE_LEVELS.includes(experienceLevel) ||
      !ALLOWED_INTERVIEW_TYPES.includes(interviewType)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid role, experience level, and interview type",
      });
    }

    const isDemo = isDemoRequest(req);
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

        const questionResult = await generateQuestion(
          role,
          experienceLevel,
          interviewType,
          [],
          1,
          { forceSimulated: isDemo }
        );

        const question = await Question.create({
          interview: interview._id,
          text: questionResult.text,
          order: 1,
          expiresAt,
        });

        interview.isSimulated = Boolean(interview.isSimulated || questionResult.isSimulated);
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
      isSimulated: created.isSimulated,
      question: {
        id: created.question._id,
        text: created.question.text,
        order: created.question.order,
      },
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
    const { interviewId, questionId, answerText } = req.body || {};

    if (
      !mongoose.Types.ObjectId.isValid(interviewId) ||
      !mongoose.Types.ObjectId.isValid(questionId)
    ) {
      return res.status(404).json({ success: false, message: "Interview or question not found" });
    }

    if (typeof answerText !== "string" || !answerText.trim()) {
      return res.status(400).json({ success: false, message: "Please provide a non-empty answer" });
    }

    const cleanAnswerText = answerText.trim();
    if (cleanAnswerText.length > MAX_ANSWER_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `Answer must be ${MAX_ANSWER_LENGTH} characters or fewer.`,
      });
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
          expiresAt,
        });
      } catch (err) {
        if (err && err.code === 11000) {
          throw createHttpError(409, "This question has already been answered");
        }
        throw err;
      }

      const feedbackData = await evaluateAnswer(question.text, cleanAnswerText, interview.role, {
        forceSimulated: isDemo,
      });

      const isSimulated = Boolean(isDemo || feedbackData.isSimulated);

      const feedback = await Feedback.create({
        interview: interview._id,
        answer: answer._id,
        communication: feedbackData.communication,
        confidence: feedbackData.confidence,
        technicalAccuracy: feedbackData.technicalAccuracy,
        grammar: feedbackData.grammar,
        tips: feedbackData.tips,
        score: feedbackData.score,
        isSimulated,
        expiresAt,
      });

      const answeredCount = await Answer.countDocuments({ interview: interview._id });

      if (answeredCount < interview.totalQuestions) {
        const previousQuestions = (
          await Question.find({ interview: interview._id }).sort({ order: 1 })
        ).map((q) => q.text);

        const nextQuestionResult = await generateQuestion(
          interview.role,
          interview.experienceLevel,
          interview.interviewType,
          previousQuestions,
          answeredCount + 1,
          { forceSimulated: isDemo }
        );

        const nextQuestion = await Question.create({
          interview: interview._id,
          text: nextQuestionResult.text,
          order: answeredCount + 1,
          expiresAt,
        });
        if (nextQuestionResult.isSimulated) {
          interview.isSimulated = true;
          await interview.save();
        }

        return {
          feedback,
          completed: false,
          isSimulated: Boolean(isSimulated || nextQuestionResult.isSimulated),
          nextQuestion: {
            id: nextQuestion._id,
            text: nextQuestion.text,
            order: nextQuestion.order,
          },
        };
      }

      const allFeedback = await Feedback.find({ interview: interview._id });
      const summary = await generateSummary(interview.role, allFeedback, {
        forceSimulated: isDemo,
      });

      const summaryIsSimulated = Boolean(isDemo || summary.isSimulated);

      interview.status = "completed";
      interview.overallScore = summary.overallScore;
      interview.strengths = summary.strengths;
      interview.weaknesses = summary.weaknesses;
      interview.topicsToLearn = summary.topicsToLearn;
      interview.nextSteps = summary.nextSteps;
      interview.isSimulated = Boolean(interview.isSimulated || summaryIsSimulated);
      await interview.save();

      return {
        feedback,
        completed: true,
        summary: { ...summary, isSimulated: summaryIsSimulated },
        isSimulated: summaryIsSimulated,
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
    const scopeFilter = buildInterviewScopeFilter(req);
    const interviews = await Interview.find(scopeFilter)
      .select("role experienceLevel interviewType status overallScore isSimulated createdAt")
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
      answeredCount: recovered.answeredCount,
      isSimulated: Boolean(isDemo || interview.isSimulated),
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
