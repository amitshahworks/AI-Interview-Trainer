// controllers/interviewController.js
// Core logic for running a mock interview: starting one, submitting
// answers, fetching history, viewing a single interview, and deleting one.

const Interview = require("../models/Interview");
const Question = require("../models/Question");
const Answer = require("../models/Answer");
const Feedback = require("../models/Feedback");
const { generateQuestion, evaluateAnswer, generateSummary } = require("../utils/aiHelper");

// POST /api/interview/start
const startInterview = async (req, res) => {
  try {
    const { role, experienceLevel, interviewType } = req.body;

    if (!role || !experienceLevel || !interviewType) {
      return res.status(400).json({ message: "Please select role, experience level, and interview type" });
    }

    const interview = await Interview.create({
      user: req.user._id,
      role,
      experienceLevel,
      interviewType,
    });

    // generate the first question
    const questionText = await generateQuestion(role, experienceLevel, interviewType, [], 1);

    const question = await Question.create({
      interview: interview._id,
      text: questionText,
      order: 1,
    });

    res.status(201).json({
      interviewId: interview._id,
      totalQuestions: interview.totalQuestions,
      question: { id: question._id, text: question.text, order: question.order },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not start interview" });
  }
};

// POST /api/interview/answer
const submitAnswer = async (req, res) => {
  try {
    const { interviewId, questionId, answerText } = req.body;

    if (!interviewId || !questionId || !answerText) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    const interview = await Interview.findOne({ _id: interviewId, user: req.user._id });
    if (!interview) {
      return res.status(404).json({ message: "Interview not found" });
    }

    const question = await Question.findById(questionId);
    if (!question) {
      return res.status(404).json({ message: "Question not found" });
    }

    // save the answer
    const answer = await Answer.create({
      interview: interviewId,
      question: questionId,
      text: answerText,
    });

    // get AI (or fallback) feedback for this specific answer
    const feedbackData = await evaluateAnswer(question.text, answerText, interview.role);

    const feedback = await Feedback.create({
      interview: interviewId,
      answer: answer._id,
      ...feedbackData,
    });

    const answeredCount = await Answer.countDocuments({ interview: interviewId });

    // if there are more questions left, generate the next one
    if (answeredCount < interview.totalQuestions) {
      const previousQuestions = (await Question.find({ interview: interviewId })).map((q) => q.text);

      const nextQuestionText = await generateQuestion(
        interview.role,
        interview.experienceLevel,
        interview.interviewType,
        previousQuestions,
        answeredCount + 1
      );

      const nextQuestion = await Question.create({
        interview: interviewId,
        text: nextQuestionText,
        order: answeredCount + 1,
      });

      return res.status(200).json({
        feedback,
        completed: false,
        nextQuestion: { id: nextQuestion._id, text: nextQuestion.text, order: nextQuestion.order },
      });
    }

    // otherwise, this was the last question - wrap up the interview
    const allFeedback = await Feedback.find({ interview: interviewId });
    const summary = await generateSummary(interview.role, allFeedback);

    interview.status = "completed";
    interview.overallScore = summary.overallScore;
    interview.strengths = summary.strengths;
    interview.weaknesses = summary.weaknesses;
    interview.topicsToLearn = summary.topicsToLearn;
    interview.nextSteps = summary.nextSteps;
    await interview.save();

    res.status(200).json({ feedback, completed: true, summary });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not submit answer" });
  }
};

// GET /api/interview/history
const getHistory = async (req, res) => {
  try {
    const interviews = await Interview.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.status(200).json(interviews);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not fetch interview history" });
  }
};

// GET /api/interview/:id
const getInterviewDetail = async (req, res) => {
  try {
    const interview = await Interview.findOne({ _id: req.params.id, user: req.user._id });
    if (!interview) {
      return res.status(404).json({ message: "Interview not found" });
    }

    const questions = await Question.find({ interview: interview._id }).sort({ order: 1 });

    // build a combined list of { question, answer, feedback } for easy rendering
    const details = await Promise.all(
      questions.map(async (question) => {
        const answer = await Answer.findOne({ question: question._id });
        const feedback = answer ? await Feedback.findOne({ answer: answer._id }) : null;
        return { question, answer, feedback };
      })
    );

    res.status(200).json({ interview, details });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not fetch interview details" });
  }
};

// DELETE /api/interview/:id
const deleteInterview = async (req, res) => {
  try {
    const interview = await Interview.findOne({ _id: req.params.id, user: req.user._id });
    if (!interview) {
      return res.status(404).json({ message: "Interview not found" });
    }

    // clean up everything related to this interview
    const questions = await Question.find({ interview: interview._id });
    const questionIds = questions.map((q) => q._id);
    const answers = await Answer.find({ question: { $in: questionIds } });
    const answerIds = answers.map((a) => a._id);

    await Feedback.deleteMany({ answer: { $in: answerIds } });
    await Answer.deleteMany({ question: { $in: questionIds } });
    await Question.deleteMany({ interview: interview._id });
    await Interview.deleteOne({ _id: interview._id });

    res.status(200).json({ message: "Interview deleted" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not delete interview" });
  }
};

module.exports = { startInterview, submitAnswer, getHistory, getInterviewDetail, deleteInterview };
