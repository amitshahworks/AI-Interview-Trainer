const test = require("node:test");
const assert = require("node:assert/strict");
const { ALLOWED_INTERVIEW_TYPES } = require("../utils/demoAccount");
const { parseInterviewFilters } = require("../utils/interviewFilters");
const {
  buildDashboardPipeline,
  mapDashboardAnalytics,
} = require("../utils/dashboardAnalytics");
const {
  buildDeterministicCoachContent,
  makeCoachTasks,
} = require("../utils/careerCoachPlan");
const { validateCareerCoachPayload } = require("../utils/aiHelper");
const { CODING_PROBLEMS } = require("../data/codingQuestionBank");
const { enhanceCareerCoachPlan } = require("../controllers/careerCoachController");
const { DEFAULT_DEMO_EMAIL } = require("../utils/demoAccount");

test("analytics filters validate types and include the selected final date", () => {
  const parsed = parseInterviewFilters({ from: "2025-03-01", to: "2025-03-31", type: "Technical" });
  assert.equal(parsed.error, undefined);
  assert.equal(parsed.filters.interviewType, "Technical");
  assert.deepEqual(parsed.filters.createdAt, {
    $gte: new Date("2025-03-01T00:00:00.000Z"),
    $lt: new Date("2025-04-01T00:00:00.000Z"),
  });
  assert.equal(parseInterviewFilters({ type: "Unknown" }).error, "Unsupported interview type filter");
  assert.equal(parseInterviewFilters({ from: "2025-04-02", to: "2025-04-01" }).error, "From date must not be later than to date");
  assert.ok(ALLOWED_INTERVIEW_TYPES.includes("Coding"));
});

test("dashboard pipeline scopes matches and excludes coding from scored facets", () => {
  const scope = {
    user: "request-user",
    $or: [{ demoSessionId: null }, { demoSessionId: "demo-session" }],
    interviewType: "Technical",
  };
  const pipeline = buildDashboardPipeline(scope);
  assert.deepEqual(pipeline[0], { $match: scope });

  const facets = pipeline[1].$facet;
  assert.equal(facets.scoreStats[0].$match.interviewType.$ne, "Coding");
  assert.equal(facets.byType[0].$match.overallScore.$type, "number");
  assert.equal(facets.trend[2].$limit, 100);
  assert.equal(facets.recentActivity[1].$limit, 8);
  assert.equal(facets.counts.length, 1);
});

test("dashboard maps persisted analytics without turning missing competencies into zero", () => {
  const now = new Date("2025-03-12T12:00:00.000Z");
  const result = mapDashboardAnalytics({
    counts: [{ total: 4, completed: 3 }],
    scoreStats: [{ count: 2, average: 7.25, best: 8 }],
    competencies: [{
      technicalAccuracy: 8,
      communicationClarity: null,
      problemSolving: 6,
      answerRelevance: null,
      completeness: null,
      grammarPresentation: null,
    }],
    trend: [
      { score: 6.5, date: new Date("2025-03-10T00:00:00.000Z") },
      { score: 8, date: new Date("2025-03-11T00:00:00.000Z") },
    ],
    practiceDays: [{ _id: "2025-03-12" }, { _id: "2025-03-11" }, { _id: "2025-03-09" }],
    evaluationModes: [{ _id: "ai", count: 1 }, { _id: "heuristic", count: 1 }],
    recentActivity: [{ _id: "latest" }],
  }, now);

  assert.equal(result.totalInterviews, 4);
  assert.equal(result.averageScore, 7.3);
  assert.equal(result.scoreChange, 1.5);
  assert.deepEqual(result.competencies.map((item) => item.key), ["technicalAccuracy", "problemSolving"]);
  assert.deepEqual(result.practiceConsistency, { currentStreak: 2, activeDaysLast7: 3 });
  assert.deepEqual(result.evaluationModes, [{ mode: "ai", count: 1 }, { mode: "heuristic", count: 1 }]);
  assert.equal(result.lastInterview._id, "latest");
});

test("coach skill gaps use scored non-coding interview evidence only", () => {
  const interviews = [
    {
      _id: "technical-1",
      status: "completed",
      interviewType: "Technical",
      role: "Backend Engineer",
      overallScore: 7,
      competencyBreakdown: {
        technicalAccuracy: 6,
        communicationClarity: 8,
        problemSolving: 6,
      },
      learningPriorities: ["Database indexing"],
      createdAt: new Date("2025-03-12T00:00:00.000Z"),
    },
    {
      _id: "coding",
      status: "completed",
      interviewType: "Coding",
      role: "Backend Engineer",
      overallScore: 0,
      competencyBreakdown: {
        technicalAccuracy: 1,
        communicationClarity: 1,
        problemSolving: 1,
      },
    },
  ];

  const content = buildDeterministicCoachContent(interviews);
  assert.equal(content.targetRole, "Backend Engineer");
  assert.equal(content.personalizationStatus, "evidence-based");
  assert.equal(content.evidence.scoredInterviewCount, 1);
  assert.deepEqual(content.skillGaps.map((gap) => gap.skill), ["Technical accuracy", "Problem solving"]);
  assert.ok(content.codingExercises.length > 0);

  const starter = buildDeterministicCoachContent([interviews[1]], "Frontend Engineer");
  assert.equal(starter.personalizationStatus, "starter");
  assert.deepEqual(starter.skillGaps, []);
  assert.equal(starter.targetRole, "Frontend Engineer");
});

test("refreshed coach tasks retain completion only for the same stable task key", () => {
  const content = buildDeterministicCoachContent([], "Frontend Engineer");
  const firstTasks = makeCoachTasks(content.sevenDayPlan);
  firstTasks[0].completedAt = new Date("2025-03-12T00:00:00.000Z");
  const refreshed = makeCoachTasks(content.sevenDayPlan, firstTasks);

  assert.equal(refreshed[0].key, firstTasks[0].key);
  assert.equal(refreshed[0].completedAt, firstTasks[0].completedAt);
  assert.equal(refreshed[1].completedAt, null);
});

test("coach task fields stay within persisted model bounds", () => {
  const tasks = makeCoachTasks(Array.from({ length: 7 }, (_, index) => ({
    day: index + 1,
    focus: "A".repeat(100),
    activity: "B".repeat(300),
  })));
  assert.ok(tasks.every((task) => task.category.length <= 60 && task.title.length <= 220));
});

test("enhanced coaching payload validates schedule ordering and known coding exercises", () => {
  const payload = {
    learningPriorities: ["Practice explaining trade-offs"],
    sevenDayPlan: Array.from({ length: 7 }, (_, index) => ({
      day: index + 1,
      focus: "System design",
      activity: "Review and explain one design decision.",
      durationMinutes: 30,
    })),
    thirtyDayRoadmap: Array.from({ length: 4 }, (_, index) => ({
      week: index + 1,
      focus: "System design",
      outcome: "Explain one design with trade-offs.",
    })),
    technicalTopics: ["API design"],
    behavioralTopics: ["STAR examples"],
    codingExerciseIds: [CODING_PROBLEMS[0].id],
    nextInterviewRecommendations: ["Practice a technical interview"],
  };

  assert.equal(validateCareerCoachPayload(payload).sevenDayPlan.length, 7);
  assert.equal(validateCareerCoachPayload({
    ...payload,
    codingExerciseIds: ["not-in-question-bank"],
  }), null);
  assert.equal(validateCareerCoachPayload({
    ...payload,
    sevenDayPlan: [{ ...payload.sevenDayPlan[0], day: 2 }, ...payload.sevenDayPlan.slice(1)],
  }), null);
});

test("public demo enhanced coaching is denied before provider access", async () => {
  const response = {
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
  await enhanceCareerCoachPlan({
    user: { _id: "demo-user", email: DEFAULT_DEMO_EMAIL },
    demoSessionId: "demo-session",
    body: {},
  }, response);
  assert.equal(response.statusCode, 403);
  assert.match(response.body.message, /disabled for demo/);
});
