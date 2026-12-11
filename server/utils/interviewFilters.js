const { ALLOWED_INTERVIEW_TYPES } = require("./demoAccount");

const parseDate = (value) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
};

const parseInterviewFilters = (query = {}) => {
  const filters = {};
  const normalized = { from: "", to: "", type: "" };

  if (query.type && query.type !== "all") {
    if (!ALLOWED_INTERVIEW_TYPES.includes(query.type)) {
      return { error: "Unsupported interview type filter" };
    }
    filters.interviewType = query.type;
    normalized.type = query.type;
  }

  let from;
  let to;
  if (query.from) {
    from = parseDate(query.from);
    if (!from) return { error: "From date must use YYYY-MM-DD format" };
    normalized.from = query.from;
  }
  if (query.to) {
    to = parseDate(query.to);
    if (!to) return { error: "To date must use YYYY-MM-DD format" };
    normalized.to = query.to;
  }
  if (from && to && from > to) {
    return { error: "From date must not be later than to date" };
  }
  if (from || to) {
    filters.createdAt = {};
    if (from) filters.createdAt.$gte = from;
    if (to) {
      const exclusiveEnd = new Date(to);
      exclusiveEnd.setUTCDate(exclusiveEnd.getUTCDate() + 1);
      filters.createdAt.$lt = exclusiveEnd;
    }
  }

  return { filters, normalized };
};

module.exports = { parseInterviewFilters };
