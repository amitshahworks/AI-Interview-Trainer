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
  if (typeof text !== "string" || !text.trim()) {
    return null;
  }
  try {
    const match = text.match(/\{[\s\S]*\}/);
    const parsed = match ? JSON.parse(match[0]) : JSON.parse(text);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

const clampScore = (value, min = 1, max = 10) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  const clamped = Math.min(max, Math.max(min, num));
  return Math.round(clamped * 10) / 10;
};

const sanitizeStringArray = (value, { minItems = 1, maxItems = 6, maxLength = 280 } = {}) => {
  if (!Array.isArray(value)) return null;
  const cleaned = value
    .filter((item) => typeof item === "string")
    .map((item) => item.trim().slice(0, maxLength))
    .filter(Boolean)
    .slice(0, maxItems);

  return cleaned.length >= minItems ? cleaned : null;
};

/**
 * Validates and clamps an AI-generated per-answer feedback payload.
 *
 * @param {unknown} raw Raw parsed AI JSON.
 * @returns {object|null} Validated feedback object, or null if malformed.
 */
const validateFeedbackPayload = (raw) => {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }

  const communication = clampScore(raw.communication, 1, 10);
  const confidence = clampScore(raw.confidence, 1, 10);
  const technicalAccuracy = clampScore(raw.technicalAccuracy, 1, 10);
  const grammar = clampScore(raw.grammar, 1, 10);
  const score = clampScore(raw.score, 1, 10);
  const tips = sanitizeStringArray(raw.tips, { minItems: 1, maxItems: 5 });

  if (
    communication === null ||
    confidence === null ||
    technicalAccuracy === null ||
    grammar === null ||
    score === null ||
    !tips
  ) {
    return null;
  }

  return {
    communication,
    confidence,
    technicalAccuracy,
    grammar,
    tips,
    score,
  };
};

/**
 * Validates and clamps an AI-generated interview summary payload.
 *
 * @param {unknown} raw Raw parsed AI JSON.
 * @returns {object|null} Validated summary object, or null if malformed.
 */
const validateSummaryPayload = (raw) => {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }

  const overallScore = clampScore(raw.overallScore, 1, 10);
  const strengths = sanitizeStringArray(raw.strengths, { minItems: 1, maxItems: 6 });
  const weaknesses = sanitizeStringArray(raw.weaknesses, { minItems: 1, maxItems: 6 });
  const topicsToLearn = sanitizeStringArray(raw.topicsToLearn, { minItems: 1, maxItems: 6 });
  const nextSteps = sanitizeStringArray(raw.nextSteps, { minItems: 1, maxItems: 6 });

  if (
    overallScore === null ||
    !strengths ||
    !weaknesses ||
    !topicsToLearn ||
    !nextSteps
  ) {
    return null;
  }

  return {
    overallScore,
    strengths,
    weaknesses,
    topicsToLearn,
    nextSteps,
  };
};

const buildDeterministicFeedback = (answerText) => {
  const words = String(answerText || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const lengthScore = Math.min(8, Math.max(4, Math.round(words.length / 10) + 3));
  const hasStructuredDetail = words.length >= 20;
  const technicalPlaceholder = hasStructuredDetail
    ? Math.min(8, lengthScore + 1)
    : lengthScore;

  return {
    communication: lengthScore,
    confidence: Math.min(8, lengthScore),
    technicalAccuracy: technicalPlaceholder,
    grammar: 7,
    tips: [
      "Simulated mode heuristic (response length/structure estimate — not live AI technical grading or vocal confidence analysis).",
      "Add concrete technical details, trade-offs, and measurable outcomes (STAR structure) to strengthen your response.",
    ],
    score: Math.round(((lengthScore * 2 + technicalPlaceholder + 7) / 4) * 10) / 10,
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
      "Completed all prompts with clear written structure",
      `Practiced core themes relevant to the ${role} track (simulated mode)`,
    ],
    weaknesses: [
      "Simulated scoring cannot verify deep technical correctness or vocal delivery",
      "Consider expanding answers with concrete trade-offs and measurable outcomes",
    ],
    topicsToLearn: [
      `Core ${role} architecture, edge cases, and debugging workflows`,
      "Structuring concise answers using Situation, Task, Action, and Result (STAR)",
    ],
    nextSteps: [
      "Configure a live AI API key in a non-demo environment for real technical evaluation",
      "Review each Q&A item below and refine shorter answers with specific examples",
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
    return { text: getFallbackQuestion(role, order), isSimulated: true };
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
      max_tokens: 120,
    });

    const question = completion?.choices?.[0]?.message?.content?.trim();
    return question
      ? { text: question, isSimulated: false }
      : { text: getFallbackQuestion(role, order), isSimulated: true };
  } catch (error) {
    console.error("AI question generation failed, using fallback:", error.message);
    return { text: getFallbackQuestion(role, order), isSimulated: true };
  }
};

const evaluateAnswer = async (questionText, answerText, role, options = {}) => {
  const { forceSimulated = false } = options;
  const client = forceSimulated ? null : options.openaiClient || getOpenAIClient();

  if (!client) {
    return buildDeterministicFeedback(answerText);
  }

  try {
    const systemPrompt = `You are an interview coach evaluating a candidate's written answer transcript for a ${role} role.
Question: "${questionText}"
Answer: "${answerText}"

Rate the written response on a scale of 1-10 for each category, and give 2 short improvement tips.
Note: Base confidence strictly on written clarity and assertiveness of phrasing (not vocal audio).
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

    const parsed = safeParseJSON(completion?.choices?.[0]?.message?.content);
    const validated = validateFeedbackPayload(parsed);
    if (!validated) {
      return buildDeterministicFeedback(answerText);
    }

    return { ...validated, isSimulated: false };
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

    const parsed = safeParseJSON(completion?.choices?.[0]?.message?.content);
    const validated = validateSummaryPayload(parsed);
    if (!validated) {
      return buildDeterministicSummary(role, feedbackList);
    }

    return { ...validated, isSimulated: false };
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
  validateFeedbackPayload,
  validateSummaryPayload,
  safeParseJSON,
};
