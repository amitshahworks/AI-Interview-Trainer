// controllers/dashboardController.js
// Pulls together the numbers shown on the user's dashboard:
// total interviews, average score, last interview, a graph of
// scores over time, and recent activity.

const Interview = require("../models/Interview");
const { buildInterviewScopeFilter } = require("../utils/demoAccount");
const { parseInterviewFilters } = require("../utils/interviewFilters");
const { buildDashboardPipeline, mapDashboardAnalytics } = require("../utils/dashboardAnalytics");

// GET /api/dashboard
const getDashboardStats = async (req, res) => {
  try {
    const parsedFilters = parseInterviewFilters(req.query);
    if (parsedFilters.error) {
      return res.status(400).json({ message: parsedFilters.error });
    }
    const match = { ...buildInterviewScopeFilter(req), ...parsedFilters.filters };
    const [facets = {}] = await Interview.aggregate(buildDashboardPipeline(match));
    res.status(200).json({
      ...mapDashboardAnalytics(facets),
      filters: parsedFilters.normalized,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not load dashboard stats" });
  }
};

module.exports = { getDashboardStats };
