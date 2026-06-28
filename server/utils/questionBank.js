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
];

// Picks a question by order (1-based) for a given role.
// If we run out of questions in the bank, it just cycles back around.
const getFallbackQuestion = (role, order) => {
  const list = questionBank[role] || genericQuestions;
  return list[(order - 1) % list.length];
};

module.exports = { getFallbackQuestion };
