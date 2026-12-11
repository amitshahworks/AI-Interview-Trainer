const { CODING_PROBLEMS } = require("../data/codingQuestionBank");

const COMPETENCIES = [
  ["technicalAccuracy", "Technical accuracy"],
  ["communicationClarity", "Communication clarity"],
  ["problemSolving", "Problem solving"],
  ["answerRelevance", "Answer relevance"],
  ["completeness", "Completeness"],
  ["grammarPresentation", "Grammar and presentation"],
];

const cleanText = (value, maxLength = 180) =>
  typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, maxLength) : "";

const uniqueText = (values, max = 8) =>
  [...new Set(values.map((value) => cleanText(value)).filter(Boolean))].slice(0, max);

const getFrequencyList = (interviews, fields, max = 8) => {
  const counts = new Map();
  for (const interview of interviews) {
    for (const field of fields) {
      for (const value of Array.isArray(interview[field]) ? interview[field] : []) {
        const text = cleanText(value);
        if (text) counts.set(text, (counts.get(text) || 0) + 1);
      }
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([text]) => text)
    .slice(0, max);
};

const getSkillGaps = (scoredInterviews) =>
  COMPETENCIES.map(([key, label]) => {
    const values = scoredInterviews
      .map((interview) => interview.competencyBreakdown?.[key])
      .filter((value) => value !== null && value !== undefined && value !== "")
      .map(Number)
      .filter((value) => Number.isFinite(value) && value >= 1 && value <= 10);
    if (!values.length) return null;
    const score = Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10;
    return {
      key,
      skill: label,
      score,
      evidenceCount: values.length,
      rationale: `Observed average: ${score}/10 across ${values.length} evaluated interview${values.length === 1 ? "" : "s"}.`,
    };
  })
    .filter((entry) => entry && entry.score < 7)
    .sort((a, b) => a.score - b.score)
    .slice(0, 4);

const getCodingExercises = (topics, gapLabels) => {
  const terms = [...topics, ...gapLabels].join(" ").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const ranked = CODING_PROBLEMS.map((problem, index) => {
    const text = `${problem.topic} ${problem.title}`.toLowerCase();
    const matches = terms.filter((term) => term.length > 3 && text.includes(term)).length;
    return { problem, matches, index };
  }).sort((a, b) => b.matches - a.matches || a.index - b.index);
  return ranked.slice(0, 3).map(({ problem }) => ({
    id: problem.id,
    title: problem.title,
    difficulty: problem.difficulty,
    topic: problem.topic,
  }));
};

const buildDeterministicCoachContent = (interviews, targetRole) => {
  const scoredInterviews = interviews.filter(
    (interview) =>
      interview.interviewType !== "Coding" &&
      interview.status === "completed" &&
      interview.overallScore !== null &&
      interview.overallScore !== undefined &&
      Number.isFinite(Number(interview.overallScore))
  );
  const role = cleanText(targetRole, 80) ||
    cleanText(scoredInterviews[0]?.role, 80) ||
    cleanText(interviews[0]?.role, 80) ||
    "your target role";
  const skillGaps = getSkillGaps(scoredInterviews);
  const evidenceTopics = getFrequencyList(interviews, [
    "learningPriorities",
    "topicsToLearn",
    "weaknesses",
    "focusTopics",
  ]);
  const roleContext = interviews.flatMap((interview) => [
    ...(interview.resumeContext?.skills || []),
    ...(interview.jobDescriptionContext?.requiredSkills || []),
    ...(interview.jobDescriptionContext?.technicalCompetencies || []),
  ]);
  const technicalTopics = uniqueText([
    ...evidenceTopics,
    ...roleContext,
    ...skillGaps.filter((gap) => gap.key !== "communicationClarity" && gap.key !== "grammarPresentation").map((gap) => gap.skill),
    `Core ${role} concepts`,
  ], 6);
  const behavioralTopics = uniqueText([
    ...interviews.flatMap((interview) => interview.jobDescriptionContext?.behavioralCompetencies || []),
    "STAR storytelling",
    "Communicating trade-offs and outcomes",
  ], 6);
  const learningPriorities = skillGaps.length
    ? skillGaps.map((gap) => `Practice ${gap.skill.toLowerCase()} using specific examples and measurable outcomes.`)
    : evidenceTopics.length
      ? evidenceTopics.slice(0, 4)
      : ["Complete a scored interview to identify evidence-based skill priorities."];
  const focusList = learningPriorities.length
    ? learningPriorities
    : [`Review fundamentals for ${role}`];
  const sevenDayPlan = Array.from({ length: 7 }, (_, index) => {
    const focus = focusList[index % focusList.length];
    return {
      day: index + 1,
      focus: focus.length > 80 ? focus.slice(0, 77).trimEnd() + "..." : focus,
      activity:
        index === 6
          ? `Complete a ${role} practice interview and review the written feedback.`
          : `Spend 25 minutes on ${focus.toLowerCase()} and write one example or solution.`,
      durationMinutes: index === 6 ? 35 : 25,
    };
  });
  const thirtyDayRoadmap = [
    { week: 1, focus: focusList[0], outcome: "Build a baseline and write down key concepts to revisit." },
    { week: 2, focus: focusList[Math.min(1, focusList.length - 1)], outcome: "Practice explaining the approach and trade-offs clearly." },
    { week: 3, focus: technicalTopics[0], outcome: "Apply the concepts to a role-relevant problem or example." },
    { week: 4, focus: "Interview rehearsal", outcome: `Complete another ${role} interview and compare results with your baseline.` },
  ];
  const codingExercises = getCodingExercises(technicalTopics, skillGaps.map((gap) => gap.skill));
  const typeScores = new Map();
  for (const interview of scoredInterviews) {
    const score = Number(interview.overallScore);
    if (!Number.isFinite(score)) continue;
    const current = typeScores.get(interview.interviewType) || { total: 0, count: 0 };
    current.total += score;
    current.count += 1;
    typeScores.set(interview.interviewType, current);
  }
  const weakestType = [...typeScores.entries()].sort(
    (a, b) => a[1].total / a[1].count - b[1].total / b[1].count
  )[0];
  const nextInterviewRecommendations = scoredInterviews.length
    ? [
        weakestType
          ? `Practice another ${weakestType[0]} interview and compare the same scored competencies.`
          : `Schedule a ${role} interview to collect another comparable result.`,
        skillGaps.length
          ? `Focus the next session on ${skillGaps[0].skill.toLowerCase()}.`
          : "Use the next session to validate the skills that are already scoring consistently.",
      ]
    : [`Start a ${role} interview to create a personal performance baseline.`];

  return {
    targetRole: role,
    personalizationStatus: scoredInterviews.length ? "evidence-based" : "starter",
    evidence: {
      scoredInterviewCount: scoredInterviews.length,
      latestInterviewAt: scoredInterviews[0]?.createdAt || null,
    },
    skillGaps,
    learningPriorities,
    sevenDayPlan,
    thirtyDayRoadmap,
    technicalTopics,
    behavioralTopics,
    codingExercises,
    nextInterviewRecommendations,
  };
};

const makeCoachTasks = (sevenDayPlan, previousTasks = []) => {
  const existing = new Map(previousTasks.map((task) => [task.key, task]));
  return sevenDayPlan.map((item) => {
    const key = `${item.day}-${item.focus.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60)}`;
    const previous = existing.get(key);
    return {
      key,
      title: cleanText(item.activity, 220),
      day: item.day,
      category: cleanText(item.focus, 60),
      completedAt: previous?.completedAt || null,
      ...(previous?._id ? { _id: previous._id } : {}),
    };
  });
};

const safeCoachContext = (interviews, content) => ({
  targetRole: content.targetRole,
  personalizationStatus: content.personalizationStatus,
  skillGaps: content.skillGaps.map(({ skill, score, evidenceCount }) => ({ skill, score, evidenceCount })),
  persistedTopics: content.technicalTopics.slice(0, 8),
  persistedBehavioralTopics: content.behavioralTopics.slice(0, 6),
  interviews: interviews.slice(0, 20).map((interview) => ({
    interviewType: cleanText(interview.interviewType, 30),
    difficulty: cleanText(interview.difficulty, 20),
    overallScore:
      interview.interviewType === "Coding" ? null : Number(interview.overallScore) || null,
    learningPriorities: (interview.learningPriorities || []).slice(0, 4),
    weaknesses: (interview.weaknesses || []).slice(0, 4),
  })),
  availableCodingExercises: CODING_PROBLEMS.map(({ id, title, difficulty, topic }) => ({
    id,
    title,
    difficulty,
    topic,
  })),
});

module.exports = {
  buildDeterministicCoachContent,
  makeCoachTasks,
  safeCoachContext,
};
