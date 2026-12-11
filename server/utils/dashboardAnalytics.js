const SCORE_MATCH = {
  status: "completed",
  interviewType: { $ne: "Coding" },
  overallScore: { $type: "number", $ne: null },
};

const buildDashboardPipeline = (match) => [
  { $match: match },
  {
    $facet: {
      counts: [
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            completed: {
              $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
            },
          },
        },
      ],
      scoreStats: [
        { $match: SCORE_MATCH },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            average: { $avg: "$overallScore" },
            best: { $max: "$overallScore" },
          },
        },
      ],
      trend: [
        { $match: SCORE_MATCH },
        { $sort: { createdAt: -1 } },
        { $limit: 100 },
        { $sort: { createdAt: 1 } },
        {
          $project: {
            _id: 0,
            date: "$createdAt",
            score: "$overallScore",
            role: 1,
            interviewType: 1,
            evaluationMode: { $ifNull: ["$evaluationMode", "heuristic"] },
            isSimulated: { $ifNull: ["$isSimulated", true] },
          },
        },
      ],
      competencies: [
        { $match: SCORE_MATCH },
        {
          $group: {
            _id: null,
            technicalAccuracy: { $avg: "$competencyBreakdown.technicalAccuracy" },
            communicationClarity: { $avg: "$competencyBreakdown.communicationClarity" },
            problemSolving: { $avg: "$competencyBreakdown.problemSolving" },
            answerRelevance: { $avg: "$competencyBreakdown.answerRelevance" },
            completeness: { $avg: "$competencyBreakdown.completeness" },
            grammarPresentation: { $avg: "$competencyBreakdown.grammarPresentation" },
          },
        },
      ],
      byType: [
        { $match: SCORE_MATCH },
        {
          $group: {
            _id: "$interviewType",
            count: { $sum: 1 },
            averageScore: { $avg: "$overallScore" },
            aiEvaluated: {
              $sum: { $cond: [{ $eq: ["$evaluationMode", "ai"] }, 1, 0] },
            },
            mixedEvaluated: {
              $sum: { $cond: [{ $eq: ["$evaluationMode", "mixed"] }, 1, 0] },
            },
          },
        },
        { $sort: { averageScore: -1 } },
      ],
      byDifficulty: [
        { $match: SCORE_MATCH },
        {
          $group: {
            _id: "$difficulty",
            count: { $sum: 1 },
            averageScore: { $avg: "$overallScore" },
            aiEvaluated: {
              $sum: { $cond: [{ $eq: ["$evaluationMode", "ai"] }, 1, 0] },
            },
            mixedEvaluated: {
              $sum: { $cond: [{ $eq: ["$evaluationMode", "mixed"] }, 1, 0] },
            },
          },
        },
        { $sort: { averageScore: -1 } },
      ],
      evaluationModes: [
        { $match: SCORE_MATCH },
        {
          $group: {
            _id: { $ifNull: ["$evaluationMode", "heuristic"] },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ],
      priorities: [
        {
          $match: {
            status: "completed",
            interviewType: { $ne: "Coding" },
          },
        },
        {
          $project: {
            items: {
              $setUnion: [
                { $ifNull: ["$learningPriorities", []] },
                { $ifNull: ["$topicsToLearn", []] },
                { $ifNull: ["$weaknesses", []] },
              ],
            },
          },
        },
        { $unwind: "$items" },
        { $group: { _id: "$items", sessions: { $sum: 1 } } },
        { $sort: { sessions: -1, _id: 1 } },
        { $limit: 5 },
      ],
      practiceDays: [
        { $match: { status: "completed" } },
        {
          $group: {
            _id: {
              $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "UTC" },
            },
            sessions: { $sum: 1 },
          },
        },
        { $sort: { _id: -1 } },
        { $limit: 365 },
      ],
      recentActivity: [
        { $sort: { createdAt: -1 } },
        { $limit: 8 },
        {
          $project: {
            role: 1,
            interviewType: 1,
            interactionMode: 1,
            status: 1,
            overallScore: 1,
            createdAt: 1,
            aiProvider: 1,
            evaluationMode: 1,
            isSimulated: 1,
          },
        },
      ],
    },
  },
];

const roundScore = (value) =>
  value !== null &&
  value !== undefined &&
  value !== "" &&
  Number.isFinite(Number(value))
    ? Math.round(Number(value) * 10) / 10
    : null;

const COMPETENCY_LABELS = {
  technicalAccuracy: "Technical accuracy",
  communicationClarity: "Communication clarity",
  problemSolving: "Problem solving",
  answerRelevance: "Answer relevance",
  completeness: "Completeness",
  grammarPresentation: "Grammar and presentation",
};

const getPracticeConsistency = (practiceDays, now = new Date()) => {
  const daySet = new Set((practiceDays || []).map((day) => day._id));
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const todayKey = today.toISOString().slice(0, 10);
  const yesterday = new Date(today);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  let cursor = daySet.has(todayKey) ? today : yesterday;
  let currentStreak = 0;

  while (daySet.has(cursor.toISOString().slice(0, 10))) {
    currentStreak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  const weekStart = new Date(today);
  weekStart.setUTCDate(weekStart.getUTCDate() - 6);
  const activeDaysLast7 = [...daySet].filter((day) => new Date(`${day}T00:00:00.000Z`) >= weekStart).length;
  return { currentStreak, activeDaysLast7 };
};

const mapDashboardAnalytics = (facets = {}, now = new Date()) => {
  const counts = facets.counts?.[0] || {};
  const scoreStats = facets.scoreStats?.[0] || {};
  const rawCompetencies = facets.competencies?.[0] || {};
  const competencies = Object.entries(COMPETENCY_LABELS)
    .map(([key, label]) => ({ key, label, score: roundScore(rawCompetencies[key]) }))
    .filter((entry) => entry.score !== null)
    .sort((a, b) => b.score - a.score);
  const trend = facets.trend || [];
  const lastTwo = trend.slice(-2);

  return {
    totalInterviews: counts.total || 0,
    completedInterviews: counts.completed || 0,
    scoredInterviewCount: scoreStats.count || 0,
    averageScore: roundScore(scoreStats.average) ?? 0,
    bestScore: roundScore(scoreStats.best),
    lastInterview: facets.recentActivity?.[0] || null,
    improvementGraph: trend.map((item) => ({ ...item, score: roundScore(item.score) })),
    scoreChange:
      lastTwo.length === 2 ? roundScore(lastTwo[1].score - lastTwo[0].score) : null,
    competencies,
    strongestSkills: competencies.slice(0, 3),
    weakestSkills: [...competencies].reverse().slice(0, 3),
    byType: (facets.byType || []).map((item) => ({
      type: item._id || "Unspecified",
      count: item.count,
      averageScore: roundScore(item.averageScore),
      aiEvaluated: item.aiEvaluated || 0,
      mixedEvaluated: item.mixedEvaluated || 0,
    })),
    byDifficulty: (facets.byDifficulty || []).map((item) => ({
      difficulty: item._id || "Unspecified",
      count: item.count,
      averageScore: roundScore(item.averageScore),
      aiEvaluated: item.aiEvaluated || 0,
      mixedEvaluated: item.mixedEvaluated || 0,
    })),
    evaluationModes: (facets.evaluationModes || []).map((item) => ({
      mode: item._id,
      count: item.count,
    })),
    improvementPriorities: (facets.priorities || []).map((item) => ({
      topic: item._id,
      sessions: item.sessions,
    })),
    practiceConsistency: getPracticeConsistency(facets.practiceDays, now),
    recentActivity: facets.recentActivity || [],
  };
};

module.exports = { buildDashboardPipeline, mapDashboardAnalytics, getPracticeConsistency };
