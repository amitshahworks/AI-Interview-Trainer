const test = require("node:test");
const assert = require("node:assert/strict");
const {
  CODING_PROBLEMS,
  getCodingProblemForOrder,
  getCodingProblemById,
  getPublicCodingProblem,
  validateCodingQuestionBank,
} = require("../data/codingQuestionBank");
const {
  evaluateCodingAnswer,
  setOpenAIClientForTests,
  validateCodingReviewPayload,
} = require("../utils/aiHelper");
const { setProvidersForTests } = require("../services/aiProviderService");

const expectedReview = {
  score: 8,
  functionalCorrectness: "The main approach covers the stated input cases.",
  readability: "The function is easy to follow.",
  edgeCaseHandling: "Consider empty input explicitly.",
  timeComplexity: "O(n) expected.",
  spaceComplexity: "O(n).",
  strengths: ["Uses a clear lookup strategy"],
  improvementAreas: ["Document the no-match behavior"],
  suggestedApproach: "State the invariant and handle the empty case before iterating.",
};

test("coding bank has unique complete problems and all reference solutions pass examples", () => {
  assert.equal(CODING_PROBLEMS.length, 31);
  assert.equal(new Set(CODING_PROBLEMS.map((problem) => problem.id)).size, 31);
  assert.equal(validateCodingQuestionBank(), true);

  for (const problem of CODING_PROBLEMS) {
    assert.ok(problem.statement);
    assert.ok(problem.constraints.length);
    assert.ok(problem.signature);
    assert.ok(problem.starterCode.includes(problem.functionName));
    assert.ok(problem.examples.length);
    assert.ok(problem.practiceTests.length);
    assert.ok(problem.complexity.time);
    assert.ok(problem.complexity.space);
  }
  for (const topic of [
    "Arrays",
    "Strings",
    "Hash maps",
    "Searching",
    "Sorting",
    "Two pointers",
    "Stack",
    "Queue",
    "Recursion",
    "Basic problem-solving",
  ]) {
    assert.ok(CODING_PROBLEMS.some((problem) => problem.topic.includes(topic)), topic);
  }
  for (const difficulty of ["Easy", "Medium", "Hard"]) {
    assert.ok(CODING_PROBLEMS.some((problem) => problem.difficulty === difficulty));
  }
});

test("coding interview sequences provide 20 unique problems at every selected difficulty", () => {
  for (const difficulty of ["Easy", "Medium", "Hard"]) {
    const selected = [];
    for (let order = 1; order <= 20; order += 1) {
      const problem = getCodingProblemForOrder(difficulty, order, selected.map((item) => item.id));
      assert.ok(problem, `${difficulty} question ${order}`);
      selected.push(problem);
    }
    assert.equal(new Set(selected.map((problem) => problem.id)).size, 20);
  }
});

test("public coding problem data excludes reference solutions", () => {
  const internal = getCodingProblemById("array-two-sum");
  const visible = getPublicCodingProblem(internal.id);
  assert.equal(typeof internal.referenceSolution, "function");
  assert.equal("referenceSolution" in visible, false);
  assert.equal(JSON.stringify(visible).includes("referenceSolution"), false);
  assert.ok(visible.practiceTests.every((item) => "expected" in item));
});

test("coding feedback validates the review schema and separates untrusted practice claims", async () => {
  const previousProvider = process.env.AI_PROVIDER;
  const previousKey = process.env.GEMINI_API_KEY;
  process.env.AI_PROVIDER = "gemini";
  process.env.GEMINI_API_KEY = "test-only-mock";
  let request;
  let calls = 0;
  setProvidersForTests({
    gemini: {
      interactions: {
        create: async (payload) => {
          calls += 1;
          request = payload;
          return { output_text: JSON.stringify(expectedReview) };
        },
      },
    },
  });

  try {
    const sourceCode = "function twoSum(nums, target) {\n  return [];\n}";
    const problem = getCodingProblemById("array-two-sum");
    const practiceResults = { total: 3, passed: 1 };
    const simulated = await evaluateCodingAnswer(sourceCode, problem, practiceResults, {
      forceSimulated: true,
    });
    assert.equal(calls, 0);
    assert.equal(simulated.provider, "simulation");
    assert.equal(simulated.evaluationMode, "heuristic");
    assert.match(simulated.codingReview.functionalCorrectness, /Not independently verified/);

    const reviewed = await evaluateCodingAnswer(sourceCode, problem, practiceResults, {
      userId: "mock-user",
    });
    assert.equal(reviewed.provider, "gemini");
    assert.equal(reviewed.evaluationMode, "ai");
    assert.equal(reviewed.codingReview.practiceResultsNote.includes("not independently verified"), true);
    const sentInput = JSON.parse(request.input);
    assert.equal(sentInput.sourceCode, sourceCode);
    assert.deepEqual(sentInput.untrustedBrowserPracticeResults, practiceResults);
    assert.match(request.developer_instructions, /without executing it/);
    assert.match(request.developer_instructions, /user-modifiable/);

    assert.equal(validateCodingReviewPayload(expectedReview, practiceResults).score, 8);
    assert.equal(validateCodingReviewPayload({ ...expectedReview, score: 11 }, practiceResults), null);
    assert.equal(validateCodingReviewPayload({ ...expectedReview, strengths: [] }, null), null);
  } finally {
    setProvidersForTests(undefined);
    setOpenAIClientForTests(null);
    if (previousProvider === undefined) delete process.env.AI_PROVIDER;
    else process.env.AI_PROVIDER = previousProvider;
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousKey;
  }
});
