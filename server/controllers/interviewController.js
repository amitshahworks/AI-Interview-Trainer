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

const deleteInterviewCascade = async (interviewId) => {
  const questions = await Question.find({ interview: interviewId }).select("_id");
  const questionIds = questions.map((q) => q._id);
  const answers = await Answer.find({ question: { $in: questionIds } }).select("_id");
  const answerIds = answers.map((a) => a._id);

  await Feedback.deleteMany({ answer: { $in: answerIds } });
  await Answer.deleteMany({ question: { $in: questionIds } });
  await Question.deleteMany({ interview: interviewId });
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
          await Interview.deleteOne({ _id: interview._id });
          throw createHttpError(
            429,
            "Demo interview quota exceeded. Please try again shortly."
          );
        }
      }

      const questionText = await generateQuestion(
        role,
        experienceLevel,
        interviewType,
        [],
        1,
        { forceSimulated: isDemo }
      );

      const question = await Question.create({
        interview: interview._id,
        text: questionText,
        order: 1,
        expiresAt,
      });

      return { interview, question };
    });

    return res.status(201).json({
      interviewId: created.interview._id,
      totalQuestions: created.interview.totalQuestions,
      isSimulated: isDemo,
      question: {
        id: created.question._id,
        text: created.question.text,
        order: created.question.order,
      },
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    console.error(error);
    return res.status(500).json({ message: "Could not start interview" });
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
      return res.status(404).json({ message: "Interview or question not found" });
    }

    if (typeof answerText !== "string" || !answerText.trim()) {
      return res.status(400).json({ message: "Please provide a non-empty answer" });
    }

    const cleanAnswerText = answerText.trim();
    if (cleanAnswerText.length > MAX_ANSWER_LENGTH) {
      return res.status(400).json({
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
        const previousQuestions = (await Question.find({ interview: interview._id })).map(
          (q) => q.text
        );

        const nextQuestionText = await generateQuestion(
          interview.role,
          interview.experienceLevel,
          interview.interviewType,
          previousQuestions,
          answeredCount + 1,
          { forceSimulated: isDemo }
        );

        const nextQuestion = await Question.create({
          interview: interview._id,
          text: nextQuestionText,
          order: answeredCount + 1,
          expiresAt,
        });

        return {
          feedback,
          completed: false,
          isSimulated,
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
      return res.status(error.statusCode).json({ message: error.message });
    }
    console.error(error);
    return res.status(500).json({ message: "Could not submit answer" });
  }
};

// GET /api/interview/history
const getHistory = async (req, res) => {
  try {
    const scopeFilter = buildInterviewScopeFilter(req);
    const interviews = await Interview.find(scopeFilter).sort({ createdAt: -1 });
    return res.status(200).json(interviews);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Could not fetch interview history" });
  }
};

// GET /api/interview/:id
const getInterviewDetail = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: "Interview not found" });
    }

    const scopeFilter = buildInterviewScopeFilter(req);
    const interview = await Interview.findOne({ _id: req.params.id, ...scopeFilter });
    if (!interview) {
      return res.status(404).json({ message: "Interview not found" });
    }

    const questions = await Question.find({ interview: interview._id }).sort({ order: 1 });

    const details = await Promise.all(
      questions.map(async (question) => {
        const answer = await Answer.findOne({ question: question._id });
        const feedback = answer ? await Feedback.findOne({ answer: answer._id }) : null;
        return { question, answer, feedback };
      })
    );

    return res.status(200).json({ interview, details });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Could not fetch interview details" });
  }
};

// DELETE /api/interview/:id
const deleteInterview = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: "Interview not found" });
    }

    const interview = await Interview.findOne({ _id: req.params.id, user: req.user._id });
    if (!interview) {
      return res.status(404).json({ message: "Interview not found" });
    }

    if (isDemoRequest(req)) {
      if (!interview.demoSessionId) {
        return res.status(403).json({
          message: "Shared sample interviews cannot be deleted in demo mode.",
        });
      }
      if (interview.demoSessionId !== req.demoSessionId) {
        return res.status(404).json({ message: "Interview not found" });
      }
    }

    await deleteInterviewCascade(interview._id);

    return res.status(200).json({ message: "Interview deleted" });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Could not delete interview" });
  }
};

module.exports = { startInterview, submitAnswer, getHistory, getInterviewDetail, deleteInterview };
