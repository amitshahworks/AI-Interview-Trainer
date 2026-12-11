// controllers/dashboardController.js
// Pulls together the numbers shown on the user's dashboard:
// total interviews, average score, last interview, a graph of
// scores over time, and recent activity.

const Interview = require("../models/Interview");
const { buildInterviewScopeFilter } = require("../utils/demoAccount");

// GET /api/dashboard
const getDashboardStats = async (req, res) => {
  try {
    const scopeFilter = buildInterviewScopeFilter(req);

    const completedInterviews = await Interview.find({
      ...scopeFilter,
      status: "completed",
    })
      .select("createdAt overallScore role")
      .sort({ createdAt: 1 })
      .lean(); // oldest first, so the graph reads left-to-right

    const totalInterviews = completedInterviews.length;

    const averageScore =
      totalInterviews === 0
        ? 0
        : Math.round(
            (completedInterviews.reduce((sum, i) => sum + i.overallScore, 0) / totalInterviews) * 10
          ) / 10;

    const lastInterview = totalInterviews > 0 ? completedInterviews[totalInterviews - 1] : null;

    // data points for the "improvement graph" - just date + score
    const improvementGraph = completedInterviews.map((i) => ({
      date: i.createdAt,
      score: i.overallScore,
      role: i.role,
    }));

    // recent activity - last 5 interviews, completed or not
    const recentActivity = await Interview.find(scopeFilter)
      .select("role interviewType status overallScore createdAt")
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    res.status(200).json({
      totalInterviews,
      averageScore,
      lastInterview,
      improvementGraph,
      recentActivity,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not load dashboard stats" });
  }
};

module.exports = { getDashboardStats };
