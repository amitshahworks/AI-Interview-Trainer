// utils/aiHelper.js
// This file talks to the OpenAI API to act as our "AI interviewer".
// If there's no API key set, or the API call fails for any reason,
// we fall back to simple logic so the app still works for a demo.

const OpenAI = require("openai");
const { getFallbackQuestion } = require("./questionBank");

// Only create the client if we actually have a key
const openai = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

// Tries to parse JSON out of the AI's reply, even if it added
// extra text around it. Returns null if parsing fails.
const safeParseJSON = (text) => {
  try {
    const match = text.match(/\{[\s\S]*\}/);
    return match ? JSON.parse(match[0]) : JSON.parse(text);
  } catch (error) {
    return null;
  }
};

// Generates the next interview question based on role + previous questions
const generateQuestion = async (role, experienceLevel, interviewType, previousQuestions, order) => {
  // No API key? Just use the question bank.
  if (!openai) {
    return getFallbackQuestion(role, order);
  }

  try {
    const systemPrompt = `You are a professional ${interviewType} interviewer interviewing a candidate for a ${role} position at ${experienceLevel} level.
Ask exactly ONE clear, concise interview question. Do not ask anything you've already asked.
Previously asked questions: ${previousQuestions.join(" | ") || "none yet"}.
Respond with ONLY the question text, nothing else.`;

    const completion = await openai.chat.completions.create({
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

// Evaluates a single answer and returns scores + tips
const evaluateAnswer = async (questionText, answerText, role) => {
  // Simple fallback scoring if AI isn't available - not perfect,
  // but keeps the app functional without an API key.
  const fallbackFeedback = () => {
    const lengthScore = Math.min(10, Math.max(3, Math.round(answerText.split(" ").length / 8)));
    return {
      communication: lengthScore,
      confidence: lengthScore,
      technicalAccuracy: lengthScore,
      grammar: 7,
      tips: [
        "Try to give specific examples from your own experience.",
        "Structure your answer with a clear beginning, middle, and end.",
      ],
      score: lengthScore,
    };
  };

  if (!openai) {
    return fallbackFeedback();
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

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "system", content: systemPrompt }],
      temperature: 0.5,
      max_tokens: 300,
    });

    const parsed = safeParseJSON(completion.choices[0].message.content);
    return parsed || fallbackFeedback();
  } catch (error) {
    console.error("AI evaluation failed, using fallback:", error.message);
    return fallbackFeedback();
  }
};

// Generates the final interview summary once all questions are answered
const generateSummary = async (role, feedbackList) => {
  // Always compute a basic average as a safety net
  const avgScore =
    feedbackList.reduce((sum, f) => sum + f.score, 0) / feedbackList.length;

  const fallbackSummary = () => ({
    overallScore: Math.round(avgScore * 10) / 10,
    strengths: ["Communicated answers clearly", "Stayed on topic"],
    weaknesses: ["Could add more specific examples", "Some answers were brief"],
    topicsToLearn: [`Core ${role} fundamentals`, "Structuring answers using the STAR method"],
    nextSteps: ["Practice 2-3 mock interviews per week", "Review feedback tips before your next session"],
  });

  if (!openai) {
    return fallbackSummary();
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

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "system", content: systemPrompt }],
      temperature: 0.5,
      max_tokens: 400,
    });

    const parsed = safeParseJSON(completion.choices[0].message.content);
    return parsed || fallbackSummary();
  } catch (error) {
    console.error("AI summary generation failed, using fallback:", error.message);
    return fallbackSummary();
  }
};

module.exports = { generateQuestion, evaluateAnswer, generateSummary };
