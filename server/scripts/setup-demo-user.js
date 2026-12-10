/**
 * Idempotent, non-destructive script to verify or provision the public demo account
 * and its shared synthetic sample interview history.
 *
 * Usage:
 *   node scripts/setup-demo-user.js
 *   DEMO_USER_PASSWORD="<strong-password>" RESET_DEMO_PASSWORD=true node scripts/setup-demo-user.js
 */

require("dotenv").config();
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const User = require("../models/User");
const Interview = require("../models/Interview");
const Question = require("../models/Question");
const Answer = require("../models/Answer");
const Feedback = require("../models/Feedback");
const { getConfiguredDemoEmail, DEFAULT_DEMO_EMAIL } = require("../utils/demoAccount");

const SEEDED_SAMPLES = [
  {
    role: "Full Stack Developer",
    experienceLevel: "Mid",
    interviewType: "Technical",
    overallScore: 7.4,
    strengths: [
      "Clear explanation of REST API boundary validation and database indexing",
      "Walked through state management trade-offs concisely",
    ],
    weaknesses: [
      "Could discuss horizontal scaling and cache invalidation in deeper detail",
    ],
    topicsToLearn: [
      "Database connection pooling and query profiling",
      "Structured system-design trade-off analysis",
    ],
    nextSteps: [
      "Practice one end-to-end architecture walkthrough per week",
    ],
    qna: [
      {
        order: 1,
        question: "Explain how you design authentication and authorization between a React SPA and an Express API.",
        answer:
          "We issue signed JWTs with short expiry, verify tokens in Express middleware, and enforce resource ownership and role checks on every server endpoint rather than trusting client state.",
        feedback: {
          communication: 8,
          confidence: 7,
          technicalAccuracy: 8,
          grammar: 8,
          tips: [
            "Good emphasis on server-side authorization enforcement.",
            "Mention token rotation or revocation strategies for stronger depth.",
          ],
          score: 7.8,
        },
      },
      {
        order: 2,
        question: "How do you diagnose and resolve a slow MongoDB query in production?",
        answer:
          "I inspect explain('executionStats') to identify collection scans, add compound indexes matching filter and sort predicates, and limit projected fields.",
        feedback: {
          communication: 7,
          confidence: 7,
          technicalAccuracy: 7,
          grammar: 8,
          tips: [
            "Concise and accurate indexing workflow.",
            "Consider mentioning pagination vs skip/limit costs on large collections.",
          ],
          score: 7.0,
        },
      },
    ],
  },
];

async function run() {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is required");
  }

  const demoEmail = getConfiguredDemoEmail();
  const demoPassword = process.env.DEMO_USER_PASSWORD;
  const shouldResetPassword = process.env.RESET_DEMO_PASSWORD === "true";

  await mongoose.connect(process.env.MONGO_URI);

  let user = await User.findOne({ email: demoEmail });

  if (user) {
    const looksLikeDemoAccount =
      user.email.toLowerCase() === DEFAULT_DEMO_EMAIL ||
      user.name.toLowerCase().includes("demo");

    if (!looksLikeDemoAccount) {
      throw new Error(
        `Refusing to repurpose non-demo account ${user.email} (name="${user.name}")`
      );
    }

    if (shouldResetPassword) {
      if (!demoPassword || demoPassword.length < 12) {
        throw new Error(
          "DEMO_USER_PASSWORD (at least 12 chars) is required when RESET_DEMO_PASSWORD=true"
        );
      }
      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(demoPassword, salt);
      await user.save();
      console.log(`Updated password hash for existing demo account: ${user.email}`);
    } else {
      console.log(`Verified existing demo account: ${user.email}`);
    }
  } else {
    if (!demoPassword || demoPassword.length < 12) {
      throw new Error(
        "DEMO_USER_PASSWORD (at least 12 chars) is required to create a new demo account"
      );
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(demoPassword, salt);

    user = await User.create({
      name: "Demo User",
      email: demoEmail,
      password: hashedPassword,
    });
    console.log(`Created dedicated demo account: ${user.email}`);
  }

  // Ensure existing shared interviews and their child docs stay marked as non-expiring samples
  const sampleInterviews = await Interview.find({ user: user._id, demoSessionId: null }).select("_id");
  const sampleIds = sampleInterviews.map((item) => item._id);

  if (sampleIds.length > 0) {
    await Promise.all([
      Interview.updateMany(
        { _id: { $in: sampleIds } },
        { $set: { isSample: true, expiresAt: null } }
      ),
      Question.updateMany({ interview: { $in: sampleIds } }, { $set: { expiresAt: null } }),
      Answer.updateMany({ interview: { $in: sampleIds } }, { $set: { expiresAt: null } }),
      Feedback.updateMany({ interview: { $in: sampleIds } }, { $set: { expiresAt: null } }),
    ]);
  }

  const sampleCount = await Interview.countDocuments({
    user: user._id,
    demoSessionId: null,
  });

  if (sampleCount === 0) {
    for (const sample of SEEDED_SAMPLES) {
      const interview = await Interview.create({
        user: user._id,
        role: sample.role,
        experienceLevel: sample.experienceLevel,
        interviewType: sample.interviewType,
        totalQuestions: sample.qna.length,
        status: "completed",
        overallScore: sample.overallScore,
        strengths: sample.strengths,
        weaknesses: sample.weaknesses,
        topicsToLearn: sample.topicsToLearn,
        nextSteps: sample.nextSteps,
        demoSessionId: null,
        isSample: true,
        isSimulated: true,
        expiresAt: null,
      });

      for (const item of sample.qna) {
        const question = await Question.create({
          interview: interview._id,
          text: item.question,
          order: item.order,
        });
        const answer = await Answer.create({
          interview: interview._id,
          question: question._id,
          text: item.answer,
        });
        await Feedback.create({
          interview: interview._id,
          answer: answer._id,
          ...item.feedback,
          isSimulated: true,
        });
      }
    }
    console.log("Seeded synthetic sample interviews for demo account.");
  } else {
    console.log(`Verified ${sampleCount} existing shared sample interview(s).`);
  }

  await mongoose.disconnect();
}

run().catch(async (error) => {
  console.error("Setup demo user failed:", error.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
