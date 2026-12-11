// utils/questionBank.js
// A small set of hand-picked questions per role.
// We use these as a backup whenever the OpenAI API key isn't set
// or the API call fails, so the app still works for a demo/offline.

const questionBank = {
  "Software Engineer": [
    "Tell me about a project you're proud of and your specific role in it.",
    "What is the difference between an array and a linked list?",
    "How do you approach debugging a piece of code that isn't working?",
    "Explain what time complexity means using a simple example.",
    "What would you do if you disagreed with a teammate's approach to a problem?",
  ],
  "Frontend Developer": [
    "What is the difference between props and state in React?",
    "How does the virtual DOM improve performance?",
    "Explain the difference between flexbox and grid in CSS.",
    "How would you make a website responsive for mobile devices?",
    "What happens when you call useState in a React component?",
  ],
  "Backend Developer": [
    "What is the difference between SQL and NoSQL databases?",
    "Explain what a REST API is, in your own words.",
    "How would you handle errors in an Express application?",
    "What is middleware, and can you give an example?",
    "How do you secure a backend API from unauthorized access?",
  ],
  "Java Developer": [
    "What is the difference between an interface and an abstract class in Java?",
    "Explain what object-oriented programming means to you.",
    "What is the purpose of exception handling in Java?",
    "How does garbage collection work in Java?",
    "What is the difference between '==' and '.equals()' for objects?",
  ],
  "Python Developer": [
    "What is the difference between a list and a tuple in Python?",
    "Explain what a decorator is in Python.",
    "How does Python handle memory management?",
    "What are list comprehensions, and why are they useful?",
    "What is the difference between 'is' and '==' in Python?",
  ],
  "Full Stack Developer": [
    "Walk me through how data flows from your frontend to your database.",
    "How do you keep frontend and backend in sync during development?",
    "What's your approach to handling authentication across an app?",
    "How would you structure a full-stack project from scratch?",
    "What challenges have you faced connecting a frontend to an API?",
  ],
  "Data Analyst": [
    "How would you handle missing values in a dataset?",
    "What's the difference between correlation and causation?",
    "Explain how you would summarize a large dataset to a non-technical person.",
    "What tools have you used for data visualization?",
    "How do you decide which chart type to use for given data?",
  ],
  "HR Interview": [
    "Tell me about yourself.",
    "Why do you want to work for this company?",
    "Describe a time you faced a conflict in a team and how you handled it.",
    "What are your biggest strengths and weaknesses?",
    "Where do you see yourself in the next few years?",
  ],
};

// Fallback list used if a role isn't found in the bank above
const genericQuestions = [
  "Tell me about yourself and your background.",
  "What interests you about this role?",
  "Describe a challenge you faced recently and how you solved it.",
  "What are you most proud of in your work so far?",
  "Do you have any questions for us?",
  "How do you decide which task to prioritize when several are urgent?",
  "Describe how you learn a new tool or technology.",
  "Tell me about feedback that changed how you work.",
  "How do you validate that a solution meets its requirements?",
  "What trade-off have you made in a recent project, and why?",
  "How do you explain a complex idea to someone outside your field?",
  "Describe a time you had to adapt to a change in direction.",
  "How do you identify risks before they affect a project?",
  "What would you improve about a project you recently completed?",
  "How do you approach collaboration when teammates disagree?",
  "What signals tell you that a project is ready to ship?",
  "How do you balance short-term delivery with long-term quality?",
  "Describe a process you improved and how you measured the result.",
  "How do you respond when an initial solution does not work?",
  "Which area of this role would you most like to develop further?",
];

const normalizeQuestion = (question) =>
  String(question || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

// Picks an unasked deterministic question, falling back to an order-specific prompt.
const getFallbackQuestion = (role, order, previousQuestions = []) => {
  const list = questionBank[role] || genericQuestions;
  const genericIndex = Math.max(0, order - list.length - 1);
  const candidates = [
    ...list.slice(Math.max(0, order - 1)),
    ...list.slice(0, Math.max(0, order - 1)),
    ...genericQuestions.slice(genericIndex),
    ...genericQuestions.slice(0, genericIndex),
  ];
  const asked = new Set(previousQuestions.map(normalizeQuestion));
  const available = candidates.find((question) => !asked.has(normalizeQuestion(question)));
  if (available) return available;
  return `For question ${order}, describe a practical challenge relevant to the ${role} role and how you would address it.`;
};

module.exports = { getFallbackQuestion };
