const { ALLOWED_ROLES } = require("../utils/demoAccount");

const SKILL_TERMS = [
  "JavaScript",
  "TypeScript",
  "Python",
  "Java",
  "C++",
  "C#",
  "Go",
  "Ruby",
  "PHP",
  "SQL",
  "HTML",
  "CSS",
  "React",
  "Next.js",
  "Node.js",
  "Express",
  "MongoDB",
  "PostgreSQL",
  "MySQL",
  "Redis",
  "GraphQL",
  "REST APIs",
  "AWS",
  "Azure",
  "Google Cloud",
  "Docker",
  "Kubernetes",
  "Git",
  "CI/CD",
  "Jest",
  "Playwright",
  "Machine Learning",
  "Data Analysis",
  "Tableau",
  "Excel",
  "Power BI",
  "Agile",
  "System Design",
  "API Design",
  "Database Design",
  "Distributed Systems",
  "Algorithms",
  "Data Structures",
  "Debugging",
  "Performance Optimization",
  "Cybersecurity",
  "Accessibility",
  "Leadership",
  "Communication",
  "Teamwork",
  "Problem Solving",
];

const PROGRAMMING_LANGUAGES = new Set([
  "JavaScript",
  "TypeScript",
  "Python",
  "Java",
  "C++",
  "C#",
  "Go",
  "Ruby",
  "PHP",
  "SQL",
]);

const RESPONSIBILITY_TERMS = [
  ["System design", /\b(architect|system design|scalab|distributed systems)\b/i],
  ["Frontend development", /\b(front.?end|user interface|web application)\b/i],
  ["Backend development", /\b(back.?end|server.?side|api development)\b/i],
  ["Data analysis", /\b(data analysis|reporting|dashboard|analytics)\b/i],
  ["Cloud operations", /\b(cloud|deployment|infrastructure|devops)\b/i],
  ["Testing and quality", /\b(testing|quality assurance|automated tests)\b/i],
  ["Team leadership", /\b(leadership|mentor|manage a team|team lead)\b/i],
  ["Project delivery", /\b(deliver|roadmap|project management|stakeholder)\b/i],
];

const BEHAVIORAL_TERMS = [
  ["Communication", /\b(communication|present|stakeholder)\b/i],
  ["Teamwork", /\b(collaborat\w*|teamwork|cross-functional)\b/i],
  ["Leadership", /\b(leadership|mentor|lead a team)\b/i],
  ["Problem solving", /\b(problem.?solving|troubleshoot|resolve issues)\b/i],
  ["Adaptability", /\b(adapt|flexible|changing priorities)\b/i],
  ["Ownership", /\b(ownership|accountability|initiative)\b/i],
  ["Conflict resolution", /\b(conflict|disagreement|negotiate)\b/i],
];

const cleanText = (value, maxLength) =>
  Array.from(String(value || ""))
    .filter((character) => {
      const codePoint = character.codePointAt(0);
      return codePoint >= 32 && codePoint !== 127;
    })
    .join("")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);

const containsTerm = (text, term) => {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i").test(text);
};

const extractSkills = (text) => SKILL_TERMS.filter((term) => containsTerm(text, term)).slice(0, 20);

const extractSectionItems = (text, headings, maxItems = 5) => {
  const lines = text.split(/\r?\n/).map((line) => line.trim());
  let active = false;
  const items = [];
  for (const line of lines) {
    const normalized = line.replace(/^(?:[-*•]\s*|\d+[.)]\s*)/, "").trim();
    const heading = headings.some((name) =>
      new RegExp(`^${name}(?:\\s*[:\\-]?\\s*)$`, "i").test(normalized)
    );
    if (heading) {
      active = true;
      continue;
    }
    if (
      /^(?:(?:technical )?skills?|projects?|selected projects|experience|professional experience|work experience|employment history|education|academic background|certifications?|licenses?|achievements?|accomplishments?)(?:\s*[:-]?\s*)$/i.test(
        normalized
      ) ||
      /^[A-Z][A-Z\s&/]{2,45}$/.test(normalized)
    ) {
      active = false;
      continue;
    }
    if (active && normalized.length >= 8) {
      const item = cleanText(normalized, 180);
      if (item && !items.includes(item)) items.push(item);
      if (items.length >= maxItems) break;
    }
  }
  return items;
};

const parseResumeText = (rawText) => {
  const text = String(rawText || "").slice(0, 25000);
  const skills = extractSkills(text);
  const experience = extractSectionItems(text, ["experience", "work experience", "employment history"]);
  const experienceYearsMatch =
    text.match(/(\d{1,2})\+?\s*(?:years?|yrs?)\s+(?:of\s+)?experience/i) ||
    experience.join(" ").match(/\b(\d{1,2})\+?\s*(?:years?|yrs?)\b/i);
  return {
    skills,
    programmingLanguages: skills.filter((skill) => PROGRAMMING_LANGUAGES.has(skill)),
    projects: extractSectionItems(text, ["projects?", "selected projects?"]),
    education: extractSectionItems(text, ["education", "academic background"]),
    experience,
    certifications: extractSectionItems(text, ["certifications?", "licenses?"]),
    achievements: extractSectionItems(text, ["achievements?", "accomplishments?"]),
    experienceYears: experienceYearsMatch ? Math.min(60, Number(experienceYearsMatch[1])) : 0,
  };
};

const parseJobDescription = (rawText, maxLength = 15000) => {
  const text = String(rawText || "").slice(0, maxLength);
  const firstLines = text
    .split(/\r?\n/)
    .map((line) => cleanText(line, 120))
    .filter(Boolean)
    .slice(0, 5);
  const roleMatch = ALLOWED_ROLES.find((role) =>
    firstLines.some((line) => line.toLowerCase().includes(role.toLowerCase()))
  );
  const experienceMatch = text.match(/(\d{1,2})\+?\s*(?:years?|yrs?)\s+(?:of\s+)?experience/i);
  const skills = extractSkills(text);
  return {
    targetRole: roleMatch || "",
    requiredSkills: skills,
    technicalCompetencies: skills.filter((skill) =>
      !["Leadership", "Communication", "Teamwork", "Problem Solving"].includes(skill)
    ),
    responsibilityAreas: RESPONSIBILITY_TERMS.filter(([, pattern]) => pattern.test(text)).map(
      ([label]) => label
    ),
    behavioralCompetencies: BEHAVIORAL_TERMS.filter(([, pattern]) => pattern.test(text)).map(
      ([label]) => label
    ),
    experienceRequirement: experienceMatch
      ? `${Math.min(60, Number(experienceMatch[1]))}+ years`
      : "",
  };
};

const sanitizeResumeContext = (context = {}) => {
  const stringArray = (value, maxItems, maxLength) =>
    Array.isArray(value)
      ? value
          .filter((item) => typeof item === "string")
          .map((item) => cleanText(item, maxLength))
          .filter(Boolean)
          .slice(0, maxItems)
      : [];
  const candidateSkills = extractSkills(stringArray(context.skills, 20, 80).join(" "));
  const candidateLanguages = extractSkills(
    stringArray(context.programmingLanguages, 12, 80).join(" ")
  ).filter((skill) => PROGRAMMING_LANGUAGES.has(skill));
  return {
    skills: candidateSkills,
    programmingLanguages: candidateLanguages,
    projects: stringArray(context.projects, 5, 120),
    education: stringArray(context.education, 3, 120),
    experience: stringArray(context.experience, 5, 120),
    certifications: stringArray(context.certifications, 5, 100),
    achievements: stringArray(context.achievements, 5, 140),
    experienceYears: Math.floor(
      Math.min(60, Math.max(0, Number(context.experienceYears) || 0))
    ),
    projectCount: Math.floor(
      Math.min(20, Math.max(0, Number(context.projectCount ?? context.projects?.length) || 0))
    ),
  };
};

const sanitizeJobDescriptionContext = (context = {}) => {
  const stringArray = (value) =>
    Array.isArray(value)
      ? value.filter((item) => typeof item === "string").map((item) => cleanText(item, 80))
      : [];
  const skills = extractSkills(stringArray(context.requiredSkills).join(" "));
  const allowedResponsibilities = new Set(RESPONSIBILITY_TERMS.map(([label]) => label));
  const allowedBehavioral = new Set(BEHAVIORAL_TERMS.map(([label]) => label));
  return {
    targetRole: ALLOWED_ROLES.includes(context.targetRole) ? context.targetRole : "",
    requiredSkills: skills,
    technicalCompetencies: extractSkills(
      stringArray(context.technicalCompetencies).join(" ")
    ).filter((skill) => !["Leadership", "Communication", "Teamwork", "Problem Solving"].includes(skill)),
    responsibilityAreas: stringArray(context.responsibilityAreas)
      .filter((item) => allowedResponsibilities.has(item))
      .slice(0, 8),
    behavioralCompetencies: stringArray(context.behavioralCompetencies)
      .filter((item) => allowedBehavioral.has(item))
      .slice(0, 8),
    experienceRequirement: cleanText(context.experienceRequirement, 40).replace(
      /[^0-9+ years]/gi,
      ""
    ),
  };
};

module.exports = {
  SKILL_TERMS,
  extractSkills,
  parseResumeText,
  parseJobDescription,
  sanitizeResumeContext,
  sanitizeJobDescriptionContext,
};
