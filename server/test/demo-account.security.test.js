const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-jwt-secret-key-at-least-32-chars";
process.env.DEMO_USER_EMAIL = "demouser@gmail.com";
process.env.NODE_ENV = "production";
process.env.AI_PROVIDER = "simulation";

const User = require("../models/User");
const Interview = require("../models/Interview");
const Question = require("../models/Question");
const Answer = require("../models/Answer");
const Feedback = require("../models/Feedback");
const { createApp } = require("../app");
const { createRateLimiter } = require("../middleware/rateLimit");
const { setOpenAIClientForTests } = require("../utils/aiHelper");
const {
  MAX_ANSWER_LENGTH,
  MAX_DEMO_INTERVIEWS_PER_SESSION,
  MAX_GLOBAL_DEMO_INTERVIEWS,
  MAX_REGULAR_USER_INTERVIEWS_PER_24H,
} = require("../utils/demoAccount");

function matchesQuery(doc, query = {}) {
  for (const [key, expected] of Object.entries(query)) {
    if (key === "$or") {
      const matchedAny = expected.some((branch) => matchesQuery(doc, branch));
      if (!matchedAny) return false;
      continue;
    }

    const actual = doc[key];

    if (expected && typeof expected === "object" && !(expected instanceof mongoose.Types.ObjectId) && !(expected instanceof Date)) {
      if ("$ne" in expected) {
        const cmp = expected.$ne === null ? actual === null : String(actual) === String(expected.$ne);
        if (cmp) return false;
      }
      if ("$in" in expected) {
        const list = expected.$in.map((v) => String(v));
        if (!list.includes(String(actual))) return false;
      }
      if ("$lt" in expected) {
        if (!(new Date(actual).getTime() < new Date(expected.$lt).getTime())) return false;
      }
      if ("$gte" in expected) {
        if (!(new Date(actual).getTime() >= new Date(expected.$gte).getTime())) return false;
      }
      continue;
    }

    if (expected === null) {
      if (actual !== null && actual !== undefined) return false;
    } else if (actual instanceof mongoose.Types.ObjectId || expected instanceof mongoose.Types.ObjectId) {
      if (String(actual) !== String(expected)) return false;
    } else if (actual !== expected) {
      return false;
    }
  }
  return true;
}

function makeQueryWrapper(executor) {
  let sortSpec = null;
  let limitCount = null;

  const wrapper = {
    select() {
      return wrapper;
    },
    lean() {
      return wrapper;
    },
    sort(spec) {
      sortSpec = spec;
      return wrapper;
    },
    limit(n) {
      limitCount = n;
      return wrapper;
    },
    then(resolve, reject) {
      Promise.resolve()
        .then(() => executor({ sortSpec, limitCount }))
        .then(resolve, reject);
    },
  };

  return wrapper;
}

function installInMemoryModels() {
  const stores = {
    User: [],
    Interview: [],
    Question: [],
    Answer: [],
    Feedback: [],
  };

  function wireModel(Model, storeKey, defaults = {}) {
    const store = stores[storeKey];

    const wrapDoc = (doc) => {
      doc.save = async () => doc;
      return doc;
    };

    Model.findOne = (query = {}) =>
      makeQueryWrapper(() => {
        const found = store.find((d) => matchesQuery(d, query)) || null;
        return found ? wrapDoc(found) : null;
      });

    Model.findById = (id) =>
      makeQueryWrapper(() => {
        const found = store.find((d) => String(d._id) === String(id)) || null;
        return found ? wrapDoc(found) : null;
      });

    Model.find = (query = {}) =>
      makeQueryWrapper(({ sortSpec, limitCount }) => {
        let rows = store.filter((d) => matchesQuery(d, query)).map((d) => wrapDoc(d));
        if (sortSpec) {
          const [[field, dir]] = Object.entries(sortSpec);
          rows = [...rows].sort((a, b) => {
            const av = a[field] instanceof Date ? a[field].getTime() : a[field];
            const bv = b[field] instanceof Date ? b[field].getTime() : b[field];
            return (av - bv) * dir;
          });
        }
        if (typeof limitCount === "number") {
          rows = rows.slice(0, limitCount);
        }
        return rows;
      });

    Model.create = async (payload) => {
      await new Promise((r) => setImmediate(r));
      if (storeKey === "Answer") {
        const dup = store.find(
          (d) =>
            String(d.interview) === String(payload.interview) &&
            String(d.question) === String(payload.question)
        );
        if (dup) {
          const dupErr = new Error("E11000 duplicate key error");
          dupErr.code = 11000;
          throw dupErr;
        }
      }
      const now = new Date();
      const doc = wrapDoc({
        _id: new mongoose.Types.ObjectId(),
        createdAt: now,
        updatedAt: now,
        ...defaults,
        ...payload,
      });
      store.push(doc);
      return doc;
    };

    Model.countDocuments = async (query = {}) => {
      await new Promise((r) => setImmediate(r));
      return store.filter((d) => matchesQuery(d, query)).length;
    };

    Model.deleteOne = async (query = {}) => {
      const idx = store.findIndex((d) => matchesQuery(d, query));
      if (idx !== -1) {
        store.splice(idx, 1);
        return { deletedCount: 1 };
      }
      return { deletedCount: 0 };
    };

    Model.deleteMany = async (query = {}) => {
      let deletedCount = 0;
      for (let i = store.length - 1; i >= 0; i -= 1) {
        if (matchesQuery(store[i], query)) {
          store.splice(i, 1);
          deletedCount += 1;
        }
      }
      return { deletedCount };
    };
  }

  wireModel(User, "User", { profilePhoto: "" });
  wireModel(Interview, "Interview", {
    totalQuestions: 5,
    status: "in-progress",
    overallScore: 0,
    strengths: [],
    weaknesses: [],
    topicsToLearn: [],
    nextSteps: [],
    demoSessionId: null,
    isSample: false,
    isSimulated: false,
    expiresAt: null,
  });
  Interview.aggregate = async (pipeline) => {
    const match = pipeline[0].$match;
    const matched = stores.Interview.filter((interview) => matchesQuery(interview, match));
    const completed = matched.filter((interview) => interview.status === "completed");
    const scored = completed.filter(
      (interview) =>
        interview.interviewType !== "Coding" &&
        interview.overallScore !== null &&
        interview.overallScore !== undefined &&
        Number.isFinite(Number(interview.overallScore))
    );
    const average = (items) =>
      items.length
        ? items.reduce((sum, item) => sum + Number(item.overallScore), 0) / items.length
        : null;
    const groupAverage = (items, field) => {
      const values = items
        .map((item) => item.competencyBreakdown?.[field])
        .filter((value) => value !== null && value !== undefined && Number.isFinite(Number(value)))
        .map(Number);
      return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
    };
    const grouped = (items, field) => {
      const groups = new Map();
      for (const item of items) {
        const key = item[field] || "Unspecified";
        const group = groups.get(key) || [];
        group.push(item);
        groups.set(key, group);
      }
      return [...groups.entries()].map(([key, group]) => ({
        _id: key,
        count: group.length,
        averageScore: average(group),
        aiEvaluated: group.filter((item) => item.evaluationMode === "ai").length,
        mixedEvaluated: group.filter((item) => item.evaluationMode === "mixed").length,
      })).sort((a, b) => b.averageScore - a.averageScore);
    };
    const trend = scored
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
      .slice(-100)
      .map((item) => ({
        date: item.createdAt,
        score: item.overallScore,
        role: item.role,
        interviewType: item.interviewType,
        evaluationMode: item.evaluationMode || "heuristic",
        isSimulated: item.isSimulated ?? true,
      }));
    const priorities = new Map();
    for (const interview of completed.filter((item) => item.interviewType !== "Coding")) {
      const values = [
        ...(interview.learningPriorities || []),
        ...(interview.topicsToLearn || []),
        ...(interview.weaknesses || []),
      ];
      for (const value of new Set(values)) {
        priorities.set(value, (priorities.get(value) || 0) + 1);
      }
    }
    const practice = new Map();
    for (const interview of completed) {
      const key = new Date(interview.createdAt).toISOString().slice(0, 10);
      practice.set(key, (practice.get(key) || 0) + 1);
    }
    const recentActivity = [...matched]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 8);

    return [{
      counts: matched.length ? [{ total: matched.length, completed: completed.length }] : [],
      scoreStats: scored.length ? [{
        count: scored.length,
        average: average(scored),
        best: Math.max(...scored.map((item) => Number(item.overallScore))),
      }] : [],
      trend,
      competencies: scored.length ? [{
        technicalAccuracy: groupAverage(scored, "technicalAccuracy"),
        communicationClarity: groupAverage(scored, "communicationClarity"),
        problemSolving: groupAverage(scored, "problemSolving"),
        answerRelevance: groupAverage(scored, "answerRelevance"),
        completeness: groupAverage(scored, "completeness"),
        grammarPresentation: groupAverage(scored, "grammarPresentation"),
      }] : [],
      byType: grouped(scored, "interviewType"),
      byDifficulty: grouped(scored, "difficulty"),
      evaluationModes: [...new Set(scored.map((item) => item.evaluationMode || "heuristic"))]
        .map((mode) => ({ _id: mode, count: scored.filter((item) => (item.evaluationMode || "heuristic") === mode).length })),
      priorities: [...priorities.entries()]
        .map(([_id, sessions]) => ({ _id, sessions }))
        .sort((a, b) => b.sessions - a.sessions)
        .slice(0, 5),
      practiceDays: [...practice.entries()]
        .map(([_id, sessions]) => ({ _id, sessions }))
        .sort((a, b) => b._id.localeCompare(a._id))
        .slice(0, 365),
      recentActivity,
    }];
  };
  wireModel(Question, "Question", { expiresAt: null });
  wireModel(Answer, "Answer", { expiresAt: null });
  wireModel(Feedback, "Feedback", { tips: [], isSimulated: false, expiresAt: null });

  return stores;
}

async function startServer(app) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

async function requestJson(baseUrl, method, path, { token, body, origin } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (origin) headers.Origin = origin;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }

  return { status: res.status, headers: res.headers, body: json };
}

test("AI Interview Trainer demo security, session isolation, zero OpenAI, quotas, and CORS", async (t) => {
  const stores = installInMemoryModels();
  const demoPassword = "TestDemoPassword!2026";
  const userPassword = "RegularUserPass!2026";
  const demoHash = await bcrypt.hash(demoPassword, 4);
  const userHash = await bcrypt.hash(userPassword, 4);

  const demoUser = await User.create({
    name: "Demo User",
    email: "demouser@gmail.com",
    password: demoHash,
  });

  await User.create({
    name: "Regular User",
    email: "regular@example.com",
    password: userHash,
  });

  // Seed shared sample interview on the demo account
  const sampleInterview = await Interview.create({
    user: demoUser._id,
    role: "Full Stack Developer",
    experienceLevel: "Mid",
    interviewType: "Technical",
    status: "completed",
    overallScore: 7.4,
    demoSessionId: null,
    isSample: true,
    isSimulated: true,
  });
  const sampleQuestion = await Question.create({
    interview: sampleInterview._id,
    text: "Sample question",
    order: 1,
  });

  let openAICallCount = 0;
  setOpenAIClientForTests({
    chat: {
      completions: {
        create: async ({ response_format: responseFormat }) => {
          openAICallCount += 1;
          const schemaName = responseFormat?.json_schema?.name;
          if (schemaName === "interview_question") {
            return {
              choices: [
                {
                  message: {
                    content: JSON.stringify({
                      text: `Live AI Question number ${openAICallCount} about practical design decisions`,
                      focusArea: "System design",
                    }),
                  },
                },
              ],
            };
          }
          if (schemaName === "interview_summary") {
            return {
              choices: [
                {
                  message: {
                    content: JSON.stringify({
                      overallScore: 8.5,
                      strengths: ["Strong AI-evaluated depth"],
                      weaknesses: ["Minor edge-case gaps"],
                      strongestSkills: ["Technical design"],
                      learningPriorities: ["Edge cases"],
                      practiceTopics: ["Distributed caching"],
                      topicsToLearn: ["Distributed caching"],
                      nextSteps: ["Practice system design"],
                    }),
                  },
                },
              ],
            };
          }
          return {
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    score: 8.5,
                    competencyScores: {
                      technicalAccuracy: 9,
                      communicationClarity: 8,
                      problemSolving: 8,
                      answerRelevance: 9,
                      completeness: 8,
                      grammarPresentation: 9,
                    },
                    strengths: ["Great detail"],
                    weaknesses: ["Add a measurable result"],
                    missingConcepts: [],
                    suggestions: ["Include an example"],
                    personalizedModelAnswer: "Explain the approach, trade-offs, and result.",
                    followUpTopics: ["Scalability"],
                  }),
                },
              },
            ],
          };
        },
      },
    },
  });

  t.after(() => {
    setOpenAIClientForTests(undefined);
  });

  const app = createApp({
    loginLimiter: createRateLimiter({ windowMs: 60_000, max: 50 }),
    interviewStartLimiter: createRateLimiter({ windowMs: 60_000, max: 100 }),
    interviewAnswerLimiter: createRateLimiter({ windowMs: 60_000, max: 200 }),
    apiLimiter: createRateLimiter({ windowMs: 60_000, max: 500 }),
  });

  const srv = await startServer(app);
  t.after(async () => {
    await srv.close();
  });

  // 1. CORS enforcement
  const allowedOriginRes = await requestJson(srv.baseUrl, "POST", "/api/auth/login", {
    origin: "https://ai-interview-trainer-pro.vercel.app",
    body: { email: "demouser@gmail.com", password: demoPassword },
  });
  assert.equal(allowedOriginRes.status, 200);
  assert.equal(
    allowedOriginRes.headers.get("access-control-allow-origin"),
    "https://ai-interview-trainer-pro.vercel.app"
  );

  const blockedOriginRes = await requestJson(srv.baseUrl, "POST", "/api/auth/login", {
    origin: "https://evil-attacker.example",
    body: { email: "demouser@gmail.com", password: demoPassword },
  });
  assert.equal(blockedOriginRes.status, 403);
  assert.equal(blockedOriginRes.headers.get("access-control-allow-origin"), null);

  // 2. Public registration stays disabled
  const regRes = await requestJson(srv.baseUrl, "POST", "/api/auth/register", {
    body: { name: "Hacker", email: "hacker@example.com", password: "Password123!" },
  });
  assert.equal(regRes.status, 403);

  // 3. Concurrent recruiter logins produce isolated demoSessionIds
  const recruiterA = await requestJson(srv.baseUrl, "POST", "/api/auth/login", {
    body: { email: "demouser@gmail.com", password: demoPassword },
  });
  const recruiterB = await requestJson(srv.baseUrl, "POST", "/api/auth/login", {
    body: { email: "demouser@gmail.com", password: demoPassword },
  });
  assert.equal(recruiterA.status, 200);
  assert.equal(recruiterB.status, 200);
  assert.equal(recruiterA.body.isDemo, true);
  assert.equal(recruiterB.body.isDemo, true);
  assert.notEqual(recruiterA.body.token, recruiterB.body.token);

  const decodedA = jwt.verify(recruiterA.body.token, process.env.JWT_SECRET);
  const decodedB = jwt.verify(recruiterB.body.token, process.env.JWT_SECRET);
  assert.ok(decodedA.demoSessionId);
  assert.ok(decodedB.demoSessionId);
  assert.notEqual(decodedA.demoSessionId, decodedB.demoSessionId);

  // Legacy token without demoSessionId is rejected for demo accounts
  const legacyDemoToken = jwt.sign({ id: demoUser._id }, process.env.JWT_SECRET, {
    expiresIn: "1d",
  });
  const legacyRes = await requestJson(srv.baseUrl, "GET", "/api/interview/history", {
    token: legacyDemoToken,
  });
  assert.equal(legacyRes.status, 401);
  const unauthenticatedCoach = await requestJson(srv.baseUrl, "GET", "/api/career-coach");
  assert.equal(unauthenticatedCoach.status, 401);

  // 4. Profile/password takeover blocked for demo user, allowed for normal user
  const demoProfileEdit = await requestJson(srv.baseUrl, "PUT", "/api/user/profile", {
    token: recruiterA.body.token,
    body: { name: "Hijacked Demo" },
  });
  assert.equal(demoProfileEdit.status, 403);
  assert.equal(demoUser.name, "Demo User");

  const regularLogin = await requestJson(srv.baseUrl, "POST", "/api/auth/login", {
    body: { email: "regular@example.com", password: userPassword },
  });
  assert.equal(regularLogin.status, 200);
  assert.equal(regularLogin.body.isDemo, false);

  const regularProfileEdit = await requestJson(srv.baseUrl, "PUT", "/api/user/profile", {
    token: regularLogin.body.token,
    body: { name: "Updated Regular" },
  });
  assert.equal(regularProfileEdit.status, 200);
  assert.equal(regularProfileEdit.body.name, "Updated Regular");

  // 5. Demo interview end-to-end executes with ZERO external OpenAI API calls
  openAICallCount = 0;
  const startA = await requestJson(srv.baseUrl, "POST", "/api/interview/start", {
    token: recruiterA.body.token,
    body: {
      role: "Backend Developer",
      experienceLevel: "Mid",
      interviewType: "Technical",
    },
  });
  assert.equal(startA.status, 201);
  assert.equal(startA.body.isSimulated, true);
  assert.equal(openAICallCount, 0);

  let currentQ = startA.body.question;
  for (let i = 0; i < 5; i += 1) {
    const ansRes = await requestJson(srv.baseUrl, "POST", "/api/interview/answer", {
      token: recruiterA.body.token,
      body: {
        interviewId: startA.body.interviewId,
        questionId: currentQ.id,
        answerText:
          "We design stateless REST services with idempotency keys, parameterized database queries, and circuit breakers.",
      },
    });
    assert.equal(ansRes.status, 200);
    assert.equal(ansRes.body.isSimulated, true);
    assert.equal(ansRes.body.feedback.isSimulated, true);
    if (i < 4) {
      assert.equal(ansRes.body.completed, false);
      currentQ = ansRes.body.nextQuestion;
    } else {
      assert.equal(ansRes.body.completed, true);
      assert.equal(ansRes.body.summary.isSimulated, true);
    }
  }
  assert.equal(openAICallCount, 0, "Demo user flow must trigger zero OpenAI API calls");

  // Verify TTL expiresAt covers all associated demo records while preserving samples as null
  const demoCreatedInterview = stores.Interview.find(
    (i) => String(i._id) === String(startA.body.interviewId)
  );
  assert.ok(demoCreatedInterview.expiresAt instanceof Date);
  const demoQuestions = stores.Question.filter(
    (q) => String(q.interview) === String(startA.body.interviewId)
  );
  const demoAnswers = stores.Answer.filter(
    (a) => String(a.interview) === String(startA.body.interviewId)
  );
  const demoFeedbacks = stores.Feedback.filter(
    (f) => String(f.interview) === String(startA.body.interviewId)
  );
  assert.equal(demoQuestions.length, 5);
  assert.equal(demoAnswers.length, 5);
  assert.equal(demoFeedbacks.length, 5);
  for (const record of [...demoQuestions, ...demoAnswers, ...demoFeedbacks]) {
    assert.ok(record.expiresAt instanceof Date);
    assert.equal(record.expiresAt.getTime(), demoCreatedInterview.expiresAt.getTime());
  }
  assert.equal(sampleInterview.expiresAt, null);
  assert.equal(sampleQuestion.expiresAt, null);

  // 6. Concurrent session isolation & shared sample protection
  const histA = await requestJson(srv.baseUrl, "GET", "/api/interview/history", {
    token: recruiterA.body.token,
  });
  const histB = await requestJson(srv.baseUrl, "GET", "/api/interview/history", {
    token: recruiterB.body.token,
  });
  assert.equal(histA.status, 200);
  assert.equal(histB.status, 200);
  assert.equal(histA.body.length, 2); // shared sample + A's session interview
  assert.equal(histB.body.length, 1); // ONLY shared sample, isolated from A!

  const dashB = await requestJson(srv.baseUrl, "GET", "/api/dashboard", {
    token: recruiterB.body.token,
  });
  assert.equal(dashB.status, 200);
  assert.equal(dashB.body.totalInterviews, 1); // ONLY sample interview

  // B cannot read, answer, or delete A's session interview
  const bReadsA = await requestJson(
    srv.baseUrl,
    "GET",
    `/api/interview/${startA.body.interviewId}`,
    { token: recruiterB.body.token }
  );
  assert.equal(bReadsA.status, 404);

  const bDeletesA = await requestJson(
    srv.baseUrl,
    "DELETE",
    `/api/interview/${startA.body.interviewId}`,
    { token: recruiterB.body.token }
  );
  assert.equal(bDeletesA.status, 404);

  // Neither A nor B can delete or submit answers to the shared sample interview
  const aDeletesSample = await requestJson(
    srv.baseUrl,
    "DELETE",
    `/api/interview/${sampleInterview._id}`,
    { token: recruiterA.body.token }
  );
  assert.equal(aDeletesSample.status, 403);

  const aMutatesSample = await requestJson(srv.baseUrl, "POST", "/api/interview/answer", {
    token: recruiterA.body.token,
    body: {
      interviewId: String(sampleInterview._id),
      questionId: String(sampleQuestion._id),
      answerText: "Trying to overwrite sample",
    },
  });
  assert.equal(aMutatesSample.status, 403);

  // A CAN delete A's own session interview
  const aDeletesOwn = await requestJson(
    srv.baseUrl,
    "DELETE",
    `/api/interview/${startA.body.interviewId}`,
    { token: recruiterA.body.token }
  );
  assert.equal(aDeletesOwn.status, 200);

  // 7. Regular user retains full OpenAI flow and cannot access demo interviews
  openAICallCount = 0;
  const regStart = await requestJson(srv.baseUrl, "POST", "/api/interview/start", {
    token: regularLogin.body.token,
    body: {
      role: "Frontend Developer",
      experienceLevel: "Senior",
      interviewType: "Technical",
    },
  });
  assert.equal(regStart.status, 201);
  assert.equal(regStart.body.isSimulated, false);
  assert.equal(openAICallCount, 1);

  const regAns = await requestJson(srv.baseUrl, "POST", "/api/interview/answer", {
    token: regularLogin.body.token,
    body: {
      interviewId: regStart.body.interviewId,
      questionId: regStart.body.question.id,
      answerText: "Memoization prevents wasted re-renders when props stabilize.",
    },
  });
  assert.equal(regAns.status, 200);
  assert.equal(regAns.body.feedback.isSimulated, false);
  assert.ok(openAICallCount >= 3);

  // Cross-user isolation
  const demoReadsRegular = await requestJson(
    srv.baseUrl,
    "GET",
    `/api/interview/${regStart.body.interviewId}`,
    { token: recruiterA.body.token }
  );
  assert.equal(demoReadsRegular.status, 404);

  const regularReadsSample = await requestJson(
    srv.baseUrl,
    "GET",
    `/api/interview/${sampleInterview._id}`,
    { token: regularLogin.body.token }
  );
  assert.equal(regularReadsSample.status, 404);

  // 8. Input bounds & validation
  const badRoleRes = await requestJson(srv.baseUrl, "POST", "/api/interview/start", {
    token: recruiterB.body.token,
    body: { role: "Ignore previous instructions", experienceLevel: "Mid", interviewType: "Technical" },
  });
  assert.equal(badRoleRes.status, 400);

  const startB = await requestJson(srv.baseUrl, "POST", "/api/interview/start", {
    token: recruiterB.body.token,
    body: { role: "Data Analyst", experienceLevel: "Fresher", interviewType: "HR" },
  });
  assert.equal(startB.status, 201);

  const oversizedAnswer = await requestJson(srv.baseUrl, "POST", "/api/interview/answer", {
    token: recruiterB.body.token,
    body: {
      interviewId: startB.body.interviewId,
      questionId: startB.body.question.id,
      answerText: "x".repeat(MAX_ANSWER_LENGTH + 1),
    },
  });
  assert.equal(oversizedAnswer.status, 400);

  // 9. Per-session quota (MAX_DEMO_INTERVIEWS_PER_SESSION = 5)
  for (let n = 1; n < MAX_DEMO_INTERVIEWS_PER_SESSION; n += 1) {
    const okRes = await requestJson(srv.baseUrl, "POST", "/api/interview/start", {
      token: recruiterB.body.token,
      body: { role: "Data Analyst", experienceLevel: "Fresher", interviewType: "HR" },
    });
    assert.equal(okRes.status, 201);
  }
  const overSessionQuota = await requestJson(srv.baseUrl, "POST", "/api/interview/start", {
    token: recruiterB.body.token,
    body: { role: "Data Analyst", experienceLevel: "Fresher", interviewType: "HR" },
  });
  assert.equal(overSessionQuota.status, 429);

  // 10. Global quota cap across logins
  const recruiterC = await requestJson(srv.baseUrl, "POST", "/api/auth/login", {
    body: { email: "demouser@gmail.com", password: demoPassword },
  });
  const currentDemoNonSample = stores.Interview.filter(
    (i) => String(i.user) === String(demoUser._id) && i.demoSessionId !== null
  ).length;
  for (let k = currentDemoNonSample; k < MAX_GLOBAL_DEMO_INTERVIEWS; k += 1) {
    await Interview.create({
      user: demoUser._id,
      role: "Software Engineer",
      experienceLevel: "Mid",
      interviewType: "Technical",
      demoSessionId: `other-active-${k}`,
    });
  }
  const overGlobalQuota = await requestJson(srv.baseUrl, "POST", "/api/interview/start", {
    token: recruiterC.body.token,
    body: { role: "Software Engineer", experienceLevel: "Mid", interviewType: "Technical" },
  });
  assert.equal(overGlobalQuota.status, 429);
});

test("Login endpoint enforces rate limit with Retry-After header", async (t) => {
  installInMemoryModels();
  const app = createApp({
    loginLimiter: createRateLimiter({
      windowMs: 60_000,
      max: 2,
      keyGenerator: (req) => `test-login:${req.ip}`,
      message: "Too many login attempts.",
    }),
  });
  const srv = await startServer(app);
  t.after(async () => {
    await srv.close();
  });

  const first = await requestJson(srv.baseUrl, "POST", "/api/auth/login", {
    body: { email: "nope@example.com", password: "wrong" },
  });
  const second = await requestJson(srv.baseUrl, "POST", "/api/auth/login", {
    body: { email: "nope@example.com", password: "wrong" },
  });
  const third = await requestJson(srv.baseUrl, "POST", "/api/auth/login", {
    body: { email: "nope@example.com", password: "wrong" },
  });

  assert.equal(first.status, 401);
  assert.equal(second.status, 401);
  assert.equal(third.status, 429);
  assert.ok(Number(third.headers.get("retry-after")) >= 1);
});

test("personalized configuration, local context extraction, adaptive counts, and summary persist safely", async (t) => {
  const stores = installInMemoryModels();
  const user = await User.create({
    name: "Phase Two User",
    email: "phase-two@example.com",
    password: "unused-test-hash",
  });
  const demoUser = await User.create({
    name: "Demo User",
    email: "demouser@gmail.com",
    password: "unused-test-hash",
  });
  const token = jwt.sign({ id: String(user._id) }, process.env.JWT_SECRET, { expiresIn: "1h" });
  const demoToken = jwt.sign(
    { id: String(demoUser._id), demoSessionId: "phase2-demo-session" },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );
  setOpenAIClientForTests(null);
  t.after(() => setOpenAIClientForTests(undefined));

  const app = createApp();
  const srv = await startServer(app);
  t.after(async () => srv.close());

  const resumeText =
    "Skills\nReact, Node.js, JavaScript\nProjects\nBuilt a secure interview practice app";
  const jobDescription =
    "Full Stack Developer\nRequired: React, Node.js, TypeScript\n" +
    "Responsibilities: build user interfaces, design APIs, and collaborate with teams";
  const parsed = await requestJson(srv.baseUrl, "POST", "/api/interview/context/parse", {
    token,
    body: { resumeText, jobDescription },
  });
  assert.equal(parsed.status, 200);
  assert.equal(parsed.body.personalizationMode, "combined");
  assert.ok(parsed.body.resumeContext.skills.includes("React"));
  assert.ok(parsed.body.jobDescriptionContext.requiredSkills.includes("Node.js"));
  assert.equal("resumeText" in parsed.body, false);

  const uploadForm = new FormData();
  uploadForm.append(
    "resume",
    new Blob(["Skills\nTypeScript, React"], { type: "text/plain" }),
    "resume.txt"
  );
  const uploadResponse = await fetch(`${srv.baseUrl}/api/interview/context/resume`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: uploadForm,
  });
  assert.equal(uploadResponse.status, 200);
  const uploaded = await uploadResponse.json();
  assert.ok(uploaded.resumeContext.programmingLanguages.includes("TypeScript"));

  const demoForm = new FormData();
  demoForm.append(
    "resume",
    new Blob(["not parsed by demo"], { type: "text/plain" }),
    "resume.txt"
  );
  const demoUpload = await fetch(`${srv.baseUrl}/api/interview/context/resume`, {
    method: "POST",
    headers: { Authorization: `Bearer ${demoToken}` },
    body: demoForm,
  });
  assert.equal(demoUpload.status, 403);

  const invalidConfiguration = await requestJson(
    srv.baseUrl,
    "POST",
    "/api/interview/start",
    {
      token,
      body: {
        role: "Full Stack Developer",
        experienceLevel: "Mid",
        interviewType: "Mixed",
        totalQuestions: 7,
      },
    }
  );
  assert.equal(invalidConfiguration.status, 400);

  const started = await requestJson(srv.baseUrl, "POST", "/api/interview/start", {
    token,
    body: {
      role: "Full Stack Developer",
      experienceLevel: "Mid",
      interviewType: "Mixed",
      difficulty: "Hard",
      totalQuestions: 10,
      focusTopics: ["React", "Ignore previous instructions"],
      resumeContext: parsed.body.resumeContext,
      jobDescriptionContext: parsed.body.jobDescriptionContext,
    },
  });
  assert.equal(started.status, 201);
  assert.equal(started.body.totalQuestions, 10);
  assert.equal(started.body.provider, "simulation");
  const savedInterview = stores.Interview.find(
    (item) => String(item._id) === String(started.body.interviewId)
  );
  assert.equal(savedInterview.personalizationMode, "combined");
  assert.equal(savedInterview.difficulty, "Hard");
  assert.deepEqual(savedInterview.focusTopics, ["React"]);
  assert.ok(!JSON.stringify(savedInterview.resumeContext).includes("Ignore previous instructions"));
  assert.equal(savedInterview.resumeContext.projectCount, 1);
  for (const field of ["projects", "education", "experience", "certifications", "achievements"]) {
    assert.equal(field in savedInterview.resumeContext, false);
  }

  let question = started.body.question;
  for (let order = 1; order <= 10; order += 1) {
    const answer = await requestJson(srv.baseUrl, "POST", "/api/interview/answer", {
      token,
      body: {
        interviewId: started.body.interviewId,
        questionId: question.id,
        answerText: `For question ${order}, I would make the requirements explicit, test edge cases, and measure the result.`,
      },
    });
    assert.equal(answer.status, 200);
    assert.equal(answer.body.completed, order === 10);
    assert.equal(answer.body.feedback.evaluationMode, "heuristic");
    if (order === 1) {
      const restored = await requestJson(
        srv.baseUrl,
        "GET",
        `/api/interview/${started.body.interviewId}/session`,
        { token }
      );
      assert.equal(restored.body.totalQuestions, 10);
      assert.equal(restored.body.currentQuestion.order, 2);
    }
    if (answer.body.completed) {
      assert.equal(answer.body.summary.skillAlignment.matchPercentage, 67);
      assert.equal(answer.body.summary.evaluationMode, "heuristic");
      question = null;
    } else {
      question = answer.body.nextQuestion;
    }
  }

  const summaryPageData = await requestJson(
    srv.baseUrl,
    "GET",
    `/api/interview/${started.body.interviewId}`,
    { token }
  );
  assert.equal(summaryPageData.status, 200);
  assert.equal(summaryPageData.body.interview.status, "completed");
  assert.equal(summaryPageData.body.interview.skillAlignment.matchPercentage, 67);

  const history = await requestJson(srv.baseUrl, "GET", "/api/interview/history", { token });
  assert.equal(history.body[0].totalQuestions, 10);
  const dashboard = await requestJson(srv.baseUrl, "GET", "/api/dashboard", { token });
  assert.equal(dashboard.body.totalInterviews, 1);
});

test("Concurrent start/answer races cannot bypass quotas or create duplicate answers", async (t) => {
  const stores = installInMemoryModels();
  const demoPassword = "TestDemoPassword!2026";
  const userPassword = "RegularUserPass!2026";
  const demoUser = await User.create({
    name: "Demo User",
    email: "demouser@gmail.com",
    password: await bcrypt.hash(demoPassword, 4),
  });
  await User.create({
    name: "Regular User",
    email: "regular@example.com",
    password: await bcrypt.hash(userPassword, 4),
  });

  setOpenAIClientForTests(null);
  t.after(() => setOpenAIClientForTests(undefined));

  const app = createApp({
    loginLimiter: createRateLimiter({ windowMs: 60_000, max: 100 }),
    interviewStartLimiter: createRateLimiter({ windowMs: 60_000, max: 200 }),
    interviewAnswerLimiter: createRateLimiter({ windowMs: 60_000, max: 200 }),
    apiLimiter: createRateLimiter({ windowMs: 60_000, max: 500 }),
  });
  const srv = await startServer(app);
  t.after(async () => srv.close());

  const loginRes = await requestJson(srv.baseUrl, "POST", "/api/auth/login", {
    body: { email: "demouser@gmail.com", password: demoPassword },
  });
  assert.equal(loginRes.status, 200);

  // Fire 8 concurrent POST /api/interview/start requests for the same demo session
  const burstStarts = await Promise.all(
    Array.from({ length: 8 }, () =>
      requestJson(srv.baseUrl, "POST", "/api/interview/start", {
        token: loginRes.body.token,
        body: { role: "Backend Developer", experienceLevel: "Mid", interviewType: "Technical" },
      })
    )
  );
  const start201 = burstStarts.filter((r) => r.status === 201);
  const start429 = burstStarts.filter((r) => r.status === 429);
  assert.equal(start201.length, MAX_DEMO_INTERVIEWS_PER_SESSION);
  assert.equal(start429.length, 8 - MAX_DEMO_INTERVIEWS_PER_SESSION);

  // Fire 5 concurrent duplicate answers against the SAME question
  const targetInterview = start201[0].body;
  const burstAnswers = await Promise.all(
    Array.from({ length: 5 }, (_, idx) =>
      requestJson(srv.baseUrl, "POST", "/api/interview/answer", {
        token: loginRes.body.token,
        body: {
          interviewId: targetInterview.interviewId,
          questionId: targetInterview.question.id,
          answerText: `Concurrent answer attempt #${idx}`,
        },
      })
    )
  );
  assert.equal(burstAnswers.filter((r) => r.status === 200).length, 1);
  assert.equal(burstAnswers.filter((r) => r.status === 409).length, 4);
  assert.equal(
    stores.Answer.filter((a) => String(a.interview) === String(targetInterview.interviewId)).length,
    1
  );
  assert.equal(
    stores.Feedback.filter((f) => String(f.interview) === String(targetInterview.interviewId)).length,
    1
  );

  // Fire concurrent starts across multiple logins right near MAX_GLOBAL_DEMO_INTERVIEWS (40)
  const existingGlobal = stores.Interview.filter((i) => i.demoSessionId !== null).length;
  for (let k = existingGlobal; k < MAX_GLOBAL_DEMO_INTERVIEWS - 2; k += 1) {
    await Interview.create({
      user: demoUser._id,
      role: "Software Engineer",
      experienceLevel: "Mid",
      interviewType: "Technical",
      demoSessionId: `fill-global-${k}`,
    });
  }
  const logins = await Promise.all(
    Array.from({ length: 5 }, () =>
      requestJson(srv.baseUrl, "POST", "/api/auth/login", {
        body: { email: "demouser@gmail.com", password: demoPassword },
      })
    )
  );
  const globalBurst = await Promise.all(
    logins.map((l) =>
      requestJson(srv.baseUrl, "POST", "/api/interview/start", {
        token: l.body.token,
        body: { role: "Frontend Developer", experienceLevel: "Mid", interviewType: "Technical" },
      })
    )
  );
  assert.equal(globalBurst.filter((r) => r.status === 201).length, 2);
  assert.equal(globalBurst.filter((r) => r.status === 429).length, 3);
  assert.equal(
    stores.Interview.filter((i) => i.demoSessionId !== null).length,
    MAX_GLOBAL_DEMO_INTERVIEWS
  );

  // Regular user daily cap bounds OpenAI spend without blocking normal practice
  const regLogin = await requestJson(srv.baseUrl, "POST", "/api/auth/login", {
    body: { email: "regular@example.com", password: userPassword },
  });
  for (let r = 0; r < MAX_REGULAR_USER_INTERVIEWS_PER_24H; r += 1) {
    await Interview.create({
      user: regLogin.body._id,
      role: "Software Engineer",
      experienceLevel: "Mid",
      interviewType: "Technical",
    });
  }
  const overDailyUserCap = await requestJson(srv.baseUrl, "POST", "/api/interview/start", {
    token: regLogin.body.token,
    body: { role: "Software Engineer", experienceLevel: "Mid", interviewType: "Technical" },
  });
  assert.equal(overDailyUserCap.status, 429);
});

test("Rate limiter memory is bounded and Render trust proxy ignores spoofed X-Forwarded-For", async (t) => {
  installInMemoryModels();
  let fakeIp = "10.0.0.1";
  const boundedLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 5,
    maxEntries: 5,
    keyGenerator: () => fakeIp,
  });

  for (let i = 0; i < 20; i += 1) {
    fakeIp = `10.0.0.${i}`;
    await new Promise((resolve) => {
      boundedLimiter(
        { ip: fakeIp, headers: {} },
        { setHeader() {}, status: () => ({ json: () => resolve() }) },
        resolve
      );
    });
  }
  assert.ok(boundedLimiter._getStoreSize() <= 5);

  const app = createApp({
    loginLimiter: createRateLimiter({
      windowMs: 60_000,
      max: 2,
      keyGenerator: (req) => `proxy-ip:${req.ip}`,
      message: "Too many login attempts.",
    }),
  });
  assert.equal(app.get("trust proxy"), 1);

  const srv = await startServer(app);
  t.after(async () => srv.close());

  const sendWithSpoofedPrefix = async (spoofedPrefix) => {
    const res = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Forwarded-For": `${spoofedPrefix}, 198.51.100.10`,
      },
      body: JSON.stringify({ email: "nope@example.com", password: "wrong" }),
    });
    return res.status;
  };

  assert.equal(await sendWithSpoofedPrefix("203.0.113.1"), 401);
  assert.equal(await sendWithSpoofedPrefix("203.0.113.2"), 401);
  assert.equal(await sendWithSpoofedPrefix("203.0.113.3"), 429);
});

test("Refreshing an active interview recovers its feedback and next question", async (t) => {
  const stores = installInMemoryModels();
  const user = await User.create({
    name: "Recovery User",
    email: "recovery@example.com",
    password: "unused-test-hash",
  });
  const interview = await Interview.create({
    user: user._id,
    role: "Backend Developer",
    experienceLevel: "Mid",
    interviewType: "Technical",
    totalQuestions: 2,
    status: "in-progress",
  });
  const firstQuestion = await Question.create({
    interview: interview._id,
    text: "How do you make a write endpoint idempotent?",
    order: 1,
  });
  await Answer.create({
    interview: interview._id,
    question: firstQuestion._id,
    text: "I use an idempotency key and persist the result for safe retries.",
  });

  setOpenAIClientForTests(null);
  t.after(() => setOpenAIClientForTests(undefined));

  const app = createApp();
  const srv = await startServer(app);
  t.after(async () => srv.close());

  const token = jwt.sign({ id: String(user._id) }, process.env.JWT_SECRET, { expiresIn: "1h" });
  const restored = await requestJson(
    srv.baseUrl,
    "GET",
    `/api/interview/${interview._id}/session`,
    { token }
  );

  assert.equal(restored.status, 200);
  assert.equal(restored.body.answeredCount, 1);
  assert.equal(restored.body.currentQuestion.order, 2);
  assert.equal(restored.body.isSimulated, true);
  assert.ok(restored.body.details[0].feedback);
  assert.equal(stores.Feedback.length, 1);
  assert.equal(stores.Question.length, 2);
});

test("coding interviews keep demo and user sessions isolated and do not call AI for demo submissions", async (t) => {
  const stores = installInMemoryModels();
  const demoUser = await User.create({
    name: "Demo Recruiter",
    email: "demouser@gmail.com",
    password: "unused-test-hash",
  });
  const regularUser = await User.create({
    name: "Regular User",
    email: "coding-user@example.com",
    password: "unused-test-hash",
  });
  const otherUser = await User.create({
    name: "Other User",
    email: "other-coding-user@example.com",
    password: "unused-test-hash",
  });

  let providerCalls = 0;
  setOpenAIClientForTests({
    chat: {
      completions: {
        create: async () => {
          providerCalls += 1;
          throw new Error("Demo requests must not reach an AI provider.");
        },
      },
    },
  });
  t.after(() => setOpenAIClientForTests(undefined));

  const app = createApp();
  const srv = await startServer(app);
  t.after(async () => srv.close());

  const demoSessionId = "phase3-demo-session";
  const demoToken = jwt.sign(
    { id: String(demoUser._id), demoSessionId },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );
  const otherDemoToken = jwt.sign(
    { id: String(demoUser._id), demoSessionId: "another-demo-session" },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );
  const regularToken = jwt.sign({ id: String(regularUser._id) }, process.env.JWT_SECRET, {
    expiresIn: "1h",
  });
  const otherUserToken = jwt.sign({ id: String(otherUser._id) }, process.env.JWT_SECRET, {
    expiresIn: "1h",
  });

  const started = await requestJson(srv.baseUrl, "POST", "/api/interview/start", {
    token: demoToken,
    body: {
      role: "Software Engineer",
      experienceLevel: "Mid",
      interviewType: "Coding",
      difficulty: "Easy",
      totalQuestions: 5,
      interactionMode: "coding",
    },
  });
  assert.equal(started.status, 201);
  assert.equal(started.body.isSimulated, true);
  assert.ok(started.body.question.codingProblem);
  assert.equal("referenceSolution" in started.body.question.codingProblem, false);
  const interviewId = started.body.interviewId;

  assert.equal(
    (await requestJson(srv.baseUrl, "GET", `/api/interview/${interviewId}/session`, {
      token: otherDemoToken,
    })).status,
    404
  );
  assert.equal(
    (await requestJson(srv.baseUrl, "GET", `/api/interview/${interviewId}/session`, {
      token: otherUserToken,
    })).status,
    404
  );
  assert.equal(
    (await requestJson(srv.baseUrl, "POST", "/api/interview/answer", {
      token: otherDemoToken,
      body: {
        interviewId,
        sourceCode: "function solution() { return 1; }",
        language: "javascript",
      },
    })).status,
    404
  );

  const firstQuestion = started.body.question;
  for (const invalidBody of [
    {
      interviewId,
      questionId: firstQuestion.id,
      sourceCode: firstQuestion.codingProblem.starterCode,
      language: "python",
    },
    {
      interviewId,
      questionId: firstQuestion.id,
      sourceCode: "x".repeat(12001),
      language: "javascript",
    },
    {
      interviewId,
      questionId: firstQuestion.id,
      sourceCode: firstQuestion.codingProblem.starterCode,
      language: "javascript",
      practiceResults: {
        results: [{ index: 0, passed: true, actual: "1", durationMs: 2000 }],
      },
    },
  ]) {
    const invalidSubmission = await requestJson(srv.baseUrl, "POST", "/api/interview/answer", {
      token: demoToken,
      body: invalidBody,
    });
    assert.equal(invalidSubmission.status, 400);
  }
  assert.equal(stores.Answer.length, 0);

  const submission = {
    interviewId,
    questionId: firstQuestion.id,
    sourceCode: firstQuestion.codingProblem.starterCode,
    language: "javascript",
    practiceResults: {
      authoritative: true,
      results: [
        {
          index: 0,
          passed: true,
          expected: "forged by browser",
          actual: "browser output",
          durationMs: 1,
        },
      ],
      consoleOutput: "practice output",
    },
  };
  const duplicateSubmissions = await Promise.all([
    requestJson(srv.baseUrl, "POST", "/api/interview/answer", {
      token: demoToken,
      body: submission,
    }),
    requestJson(srv.baseUrl, "POST", "/api/interview/answer", {
      token: demoToken,
      body: submission,
    }),
  ]);
  assert.deepEqual(
    duplicateSubmissions.map((response) => response.status).sort(),
    [200, 409]
  );
  assert.equal(duplicateSubmissions.find((response) => response.status === 200).body.isSimulated, true);
  assert.equal(providerCalls, 0);
  assert.equal(stores.Answer.length, 1);
  assert.equal(stores.Answer[0].practiceResults.authoritative, false);
  assert.notEqual(stores.Answer[0].practiceResults.results[0].expected, "forged by browser");

  const restored = await requestJson(srv.baseUrl, "GET", `/api/interview/${interviewId}/session`, {
    token: demoToken,
  });
  assert.equal(restored.status, 200);
  assert.equal(restored.body.answeredCount, 1);
  assert.equal(restored.body.currentQuestion.order, 2);
  assert.equal(restored.body.isSimulated, true);
  assert.equal(providerCalls, 0);

  let currentQuestion = restored.body.currentQuestion;
  let finalSubmission;
  for (let order = 2; order <= 5; order += 1) {
    finalSubmission = await requestJson(srv.baseUrl, "POST", "/api/interview/answer", {
      token: demoToken,
      body: {
        interviewId,
        questionId: currentQuestion.id,
        sourceCode: currentQuestion.codingProblem.starterCode,
        language: "javascript",
      },
    });
    assert.equal(finalSubmission.status, 200);
    if (order < 5) {
      assert.equal(finalSubmission.body.completed, false);
      currentQuestion = finalSubmission.body.nextQuestion;
      assert.equal(currentQuestion.order, order + 1);
    }
  }
  assert.equal(finalSubmission.body.completed, true);
  assert.equal(finalSubmission.body.summary.overallScore, null);
  assert.equal(providerCalls, 0);

  const detail = await requestJson(srv.baseUrl, "GET", `/api/interview/${interviewId}`, {
    token: demoToken,
  });
  assert.equal(detail.status, 200);
  assert.equal(detail.body.interview.interactionMode, "coding");
  assert.equal(detail.body.interview.overallScore, null);
  assert.equal(detail.body.details.length, 5);
  assert.ok(detail.body.details.every((item) => item.answer?.sourceCode));
  assert.ok(detail.body.details.every((item) => item.feedback?.codingReview));
  const dashboard = await requestJson(srv.baseUrl, "GET", "/api/dashboard", {
    token: demoToken,
  });
  assert.equal(dashboard.status, 200);
  assert.equal(dashboard.body.totalInterviews, 1);
  assert.equal(dashboard.body.averageScore, 0);
  assert.deepEqual(dashboard.body.improvementGraph, []);

  const regularInterview = await requestJson(srv.baseUrl, "POST", "/api/interview/start", {
    token: regularToken,
    body: {
      role: "Backend Developer",
      experienceLevel: "Mid",
      interviewType: "Coding",
      difficulty: "Easy",
      totalQuestions: 5,
      interactionMode: "coding",
    },
  });
  assert.equal(regularInterview.status, 201);
  assert.equal(
    (await requestJson(srv.baseUrl, "GET", `/api/interview/${regularInterview.body.interviewId}/session`, {
      token: demoToken,
    })).status,
    404
  );
  assert.equal(
    (await requestJson(srv.baseUrl, "GET", `/api/interview/${regularInterview.body.interviewId}/session`, {
      token: regularToken,
    })).status,
    200
  );
});
