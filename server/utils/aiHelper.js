const OpenAI = require("openai");
const { getFallbackQuestion } = require("./questionBank");

let customOpenAIClient;

const getOpenAIClient = () => {
  if (customOpenAIClient !== undefined) {
    return customOpenAIClient;
  }

  return process.env.OPENAI_API_KEY
    ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
    : null;
};

/**
 * Allows tests to inject or reset a mock OpenAI client deterministically.
 *
 * @param {object|null|undefined} client Mock client or undefined to restore env behavior.
 */
const setOpenAIClientForTests = (client) => {
  customOpenAIClient = client;
};

const safeParseJSON = (text) => {
  try {
    const match = text.match(/\{[\s\S]*\}/);
    return match ? JSON.parse(match[0]) : JSON.parse(text);
  } catch (error) {
    return null;
  }
};

const buildDeterministicFeedback = (answerText) => {
  const words = String(answerText || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const lengthScore = Math.min(9, Math.max(4, Math.round(words.length / 8)));
  const hasTechnicalDetail = words.length >= 18;
  const technicalAccuracy = hasTechnicalDetail
    ? Math.min(9, lengthScore + 1)
    : lengthScore;

  return {
    communication: lengthScore,
    confidence: Math.min(9, lengthScore),
    technicalAccuracy,
    grammar: 8,
    tips: [
      "Simulated demo feedback: include concrete metrics or outcomes to strengthen your impact.",
      "Structure your explanation using Situation, Task, Action, and Result (STAR).",
    ],
    score: Math.round(((lengthScore * 2 + technicalAccuracy + 8) / 4) * 10) / 10,
    isSimulated: true,
  };
};

const buildDeterministicSummary = (role, feedbackList) => {
  const list = Array.isArray(feedbackList) ? feedbackList : [];
  const avgScore =
    list.length > 0
      ? list.reduce((sum, f) => sum + Number(f.score || 0), 0) / list.length
      : 0;

  return {
    overallScore: Math.round(avgScore * 10) / 10,
    strengths: [
      "Communicated answers clearly and stayed focused on the prompt",
      `Addressed core expectations for the ${role} track`,
    ],
    weaknesses: [
      "Could expand on edge cases and real-world trade-offs",
      "Some responses could include measurable results",
    ],
    topicsToLearn: [
      `Core ${role} architecture and debugging patterns`,
      "Structuring concise answers using the STAR method",
    ],
    nextSteps: [
      "Sign in with a full user account for live OpenAI-powered evaluation",
      "Review each question breakdown and refine shorter answers with concrete examples",
    ],
    isSimulated: true,
  };
};

const generateQuestion = async (
  role,
  experienceLevel,
  interviewType,
  previousQuestions,
  order,
  options = {}
) => {
  const { forceSimulated = false } = options;
  const client = forceSimulated ? null : options.openaiClient || getOpenAIClient();

  if (!client) {
    return getFallbackQuestion(role, order);
  }

  try {
    const systemPrompt = `You are a professional ${interviewType} interviewer interviewing a candidate for a ${role} position at ${experienceLevel} level.
Ask exactly ONE clear, concise interview question. Do not ask anything you've already asked.
Previously asked questions: ${previousQuestions.join(" | ") || "none yet"}.
Respond with ONLY the question text, nothing else.`;

    const completion = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "system", content: systemPrompt }],
      temperature: 0.7,
      max_tokens: 100,
    });

    const question = completion.choices[0].message.content.trim();
    return question || getFallbackQuestion(role, order);
  } catch (error) {
    console.error("AI question generation failed, using fallback:", error.message);
    return getFallbackQuestion(role, order);
  }
};

const evaluateAnswer = async (questionText, answerText, role, options = {}) => {
  const { forceSimulated = false } = options;
  const client = forceSimulated ? null : options.openaiClient || getOpenAIClient();

  if (!client) {
    return buildDeterministicFeedback(answerText);
  }

  try {
    const systemPrompt = `You are an interview coach evaluating a candidate's answer for a ${role} role.
Question: "${questionText}"
Answer: "${answerText}"

Rate the answer on a scale of 1-10 for each category, and give 2 short improvement tips.
Respond with ONLY valid JSON in this exact format, no extra text:
{
  "communication": <number 1-10>,
  "confidence": <number 1-10>,
  "technicalAccuracy": <number 1-10>,
  "grammar": <number 1-10>,
  "tips": ["tip 1", "tip 2"],
  "score": <number 1-10, overall score for this answer>
}`;

    const completion = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "system", content: systemPrompt }],
      temperature: 0.5,
      max_tokens: 300,
    });

    const parsed = safeParseJSON(completion.choices[0].message.content);
    if (!parsed) {
      return buildDeterministicFeedback(answerText);
    }

    return { ...parsed, isSimulated: false };
  } catch (error) {
    console.error("AI evaluation failed, using fallback:", error.message);
    return buildDeterministicFeedback(answerText);
  }
};

const generateSummary = async (role, feedbackList, options = {}) => {
  const { forceSimulated = false } = options;
  const client = forceSimulated ? null : options.openaiClient || getOpenAIClient();

  if (!client) {
    return buildDeterministicSummary(role, feedbackList);
  }

  try {
    const systemPrompt = `You are an interview coach. A candidate just finished a mock ${role} interview.
Here are the scores from each answer: ${JSON.stringify(feedbackList)}

Summarize their overall performance.
Respond with ONLY valid JSON in this exact format, no extra text:
{
  "overallScore": <number 1-10>,
  "strengths": ["...", "..."],
  "weaknesses": ["...", "..."],
  "topicsToLearn": ["...", "..."],
  "nextSteps": ["...", "..."]
}`;

    const completion = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "system", content: systemPrompt }],
      temperature: 0.5,
      max_tokens: 400,
    });

    const parsed = safeParseJSON(completion.choices[0].message.content);
    if (!parsed) {
      return buildDeterministicSummary(role, feedbackList);
    }

    return { ...parsed, isSimulated: false };
  } catch (error) {
    console.error("AI summary generation failed, using fallback:", error.message);
    return buildDeterministicSummary(role, feedbackList);
  }
};

module.exports = {
  generateQuestion,
  evaluateAnswer,
  generateSummary,
  setOpenAIClientForTests,
};
