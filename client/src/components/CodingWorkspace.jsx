import { useMemo, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { javascript } from "@codemirror/lang-javascript";
import { Play, RotateCcw, Send } from "lucide-react";
import ProgressBar from "./ProgressBar";
import {
  DEFAULT_EXECUTION_TIMEOUT_MS,
  isBrowserExecutionSupported,
  runPracticeCode,
} from "../utils/codeSandbox";

const formatValue = (value) => JSON.stringify(value, null, 2);

function CodingWorkspace({
  question,
  totalQuestions,
  secondsElapsed,
  submitting,
  feedback,
  pendingCompletion,
  onSubmit,
  onAdvance,
}) {
  const problem = question?.codingProblem;
  const [sourceCode, setSourceCode] = useState(problem?.starterCode || "");
  const [practiceResults, setPracticeResults] = useState(null);
  const [runState, setRunState] = useState("idle");
  const [runMessage, setRunMessage] = useState("");
  const [executionAvailable, setExecutionAvailable] = useState(() =>
    isBrowserExecutionSupported()
  );
  const extensions = useMemo(() => [javascript()], []);

  const runCode = async () => {
    if (!problem || !executionAvailable || runState === "running") return;
    setRunState("running");
    setRunMessage("Running visible practice tests in an isolated browser worker…");
    setPracticeResults(null);
    try {
      const result = await runPracticeCode({
        source: sourceCode,
        functionName: problem.functionName,
        practiceTests: problem.practiceTests,
        timeoutMs: DEFAULT_EXECUTION_TIMEOUT_MS,
      });
      if (result.status === "unsupported" || result.status === "sandbox-unavailable") {
        setExecutionAvailable(false);
        setRunState("disabled");
        setRunMessage(`${result.message} Code-review-only mode is available.`);
        return;
      }
      if (result.status === "timeout") {
        setPracticeResults(null);
        setRunState("timeout");
        setRunMessage(result.message);
        return;
      }
      if (result.status !== "completed") {
        setRunState("error");
        setRunMessage(result.message || "The solution could not be run.");
        return;
      }
      const passed = result.results.filter((item) => item.passed).length;
      setPracticeResults({
        source: "browser-practice",
        authoritative: false,
        total: result.results.length,
        passed,
        failed: result.results.length - passed,
        results: result.results,
        consoleOutput: result.consoleOutput || "",
        consoleOverflow: Boolean(result.consoleOverflow),
      });
      setRunState(passed === result.results.length ? "passed" : "failed");
      setRunMessage(
        passed === result.results.length
          ? `All ${result.results.length} visible practice tests passed.`
          : `${passed} of ${result.results.length} visible practice tests passed.`
      );
    } catch (error) {
      setRunState("error");
      setRunMessage(error.message || "The solution could not be run.");
    }
  };

  const resetCode = () => {
    setSourceCode(problem?.starterCode || "");
    setPracticeResults(null);
    setRunState("idle");
    setRunMessage("");
  };

  if (!problem) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10" role="alert">
        <h1 className="text-lg font-semibold text-gray-800 dark:text-gray-100">
          Coding problem unavailable
        </h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
          This saved coding question is not available. Your interview progress remains saved.
        </p>
      </main>
    );
  }

  const isComplete = Boolean(pendingCompletion);

  return (
    <main className="mx-auto max-w-7xl px-3 py-5 sm:px-5 lg:px-6">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="min-w-[220px] flex-1">
          <ProgressBar current={question.order} total={totalQuestions} />
        </div>
        <p className="whitespace-nowrap text-xs text-gray-500 dark:text-gray-400" aria-label="Elapsed time">
          Time {Math.floor(secondsElapsed / 60)}:{String(secondsElapsed % 60).padStart(2, "0")}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <section className="min-w-0 rounded-xl bg-white p-5 shadow-sm dark:bg-gray-800">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                Coding practice · JavaScript
              </p>
              <h1 className="mt-1 text-xl font-semibold text-gray-800 dark:text-gray-100">
                {problem.title}
              </h1>
            </div>
            <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs text-gray-700 dark:bg-gray-700 dark:text-gray-200">
              {problem.difficulty}
            </span>
          </div>
          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">{problem.topic}</p>
          <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-gray-700 dark:text-gray-200">
            {problem.statement}
          </p>

          <h2 className="mt-5 text-sm font-semibold text-gray-800 dark:text-gray-100">Constraints</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-gray-600 dark:text-gray-300">
            {problem.constraints.map((constraint) => <li key={constraint}>{constraint}</li>)}
          </ul>

          <h2 className="mt-5 text-sm font-semibold text-gray-800 dark:text-gray-100">Examples</h2>
          <div className="mt-2 space-y-2">
            {problem.examples.map((example, index) => (
              <div key={`${question.id}-example-${index}`} className="rounded-lg bg-gray-50 p-3 dark:bg-gray-900">
                <p className="text-[11px] font-medium text-gray-500 dark:text-gray-400">
                  Example {index + 1}
                </p>
                <pre className="mt-1 overflow-x-auto text-xs text-gray-700 dark:text-gray-200">
                  Input: {formatValue(example.input)}
                  {"\n"}Output: {formatValue(example.output)}
                </pre>
              </div>
            ))}
          </div>

          <details className="mt-4 rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-200">
            <summary className="cursor-pointer font-medium">
              About practice tests and code isolation
            </summary>
            <p className="mt-2">
              The visible practice cases run locally in a sandboxed browser frame and worker with a
              time limit. They are intentionally visible and can be altered by the user; results are
              not tamper-proof and are not authoritative assessment or certification scores. No
              server-side code execution is performed.
            </p>
          </details>
        </section>

        <section className="min-w-0 rounded-xl bg-white p-4 shadow-sm dark:bg-gray-800 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                JavaScript solution
              </h2>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                Signature: <code>{problem.signature}</code>
              </p>
            </div>
            <label className="text-xs text-gray-600 dark:text-gray-300">
              Language
              <select
                value="javascript"
                disabled
                aria-label="Programming language"
                className="ml-2 rounded-md border border-gray-200 bg-gray-50 px-2 py-1.5 dark:border-gray-700 dark:bg-gray-900"
              >
                <option value="javascript">JavaScript · browser practice</option>
              </select>
            </label>
          </div>

          <div className="overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700">
            <CodeMirror
              value={sourceCode}
              onChange={(value) => setSourceCode(value)}
              extensions={extensions}
              height="340px"
              readOnly={Boolean(feedback)}
              aria-label="JavaScript solution editor"
              basicSetup={{
                lineNumbers: true,
                foldGutter: false,
                highlightActiveLine: true,
              }}
            />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={resetCode}
              disabled={Boolean(feedback) || submitting}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-700"
            >
              <RotateCcw size={14} aria-hidden="true" />
              Reset code
            </button>
            <button
              type="button"
              onClick={runCode}
              disabled={!executionAvailable || Boolean(feedback) || submitting || runState === "running"}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gray-900 px-3 py-2 text-xs font-medium text-white hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-gray-700 dark:hover:bg-gray-600"
            >
              <Play size={14} aria-hidden="true" />
              {runState === "running" ? "Running…" : "Run visible tests"}
            </button>
            <button
              type="button"
              onClick={() => onSubmit({
                sourceCode,
                language: "javascript",
                practiceResults,
              })}
              disabled={submitting || Boolean(feedback) || !sourceCode.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send size={14} aria-hidden="true" />
              {submitting ? "Submitting…" : "Submit solution"}
            </button>
          </div>

          {!executionAvailable && (
            <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-200" role="status">
              Isolated execution is unavailable in this browser. Execution is disabled; you can
              submit source for clearly labeled code-review-only feedback.
            </p>
          )}

          <section className="mt-4 rounded-lg border border-gray-200 dark:border-gray-700" aria-label="Execution results">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 px-3 py-2 dark:border-gray-700">
              <h3 className="text-xs font-semibold text-gray-800 dark:text-gray-100">Practice output</h3>
              {practiceResults && (
                <span className="text-xs text-gray-600 dark:text-gray-300">
                  {practiceResults.passed}/{practiceResults.total} passed · {practiceResults.failed} failed
                </span>
              )}
            </div>
            <p
              className="px-3 py-2 text-xs text-gray-600 dark:text-gray-300"
              role="status"
              aria-live="polite"
            >
              {runMessage || "Run code to check the visible practice cases."}
            </p>
            {practiceResults?.results?.length > 0 && (
              <div className="space-y-2 border-t border-gray-200 p-3 dark:border-gray-700">
                <p className="text-[11px] text-amber-700 dark:text-amber-300">
                  Browser-reported practice results; not tamper-proof.
                </p>
                {practiceResults.results.map((result) => (
                  <div
                    key={result.index}
                    className={`rounded-md p-2 text-xs ${
                      result.passed
                        ? "bg-green-50 text-green-800 dark:bg-green-950/30 dark:text-green-200"
                        : "bg-red-50 text-red-800 dark:bg-red-950/30 dark:text-red-200"
                    }`}
                  >
                    <p className="font-medium">
                      Test {result.index + 1}: {result.passed ? "Passed" : "Failed"} · {result.durationMs} ms
                    </p>
                    {!result.passed && (
                      <p className="mt-1 break-words">
                        Expected {result.expected}; received {result.actual}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
            {practiceResults?.consoleOutput && (
              <div className="border-t border-gray-200 p-3 dark:border-gray-700">
                <p className="mb-1 text-[11px] font-medium text-gray-500 dark:text-gray-400">
                  Console {practiceResults.consoleOverflow ? "(output capped)" : ""}
                </p>
                <pre className="max-h-28 overflow-auto whitespace-pre-wrap break-words text-xs text-gray-700 dark:text-gray-200">
                  {practiceResults.consoleOutput}
                </pre>
              </div>
            )}
          </section>
        </section>
      </div>

      {feedback && (
        <section className="mt-4 rounded-xl bg-white p-5 shadow-sm dark:bg-gray-800" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-100">Coding feedback</h2>
            <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
              {feedback.evaluationMode === "ai" && !feedback.isSimulated
                ? "AI code review · not code execution"
                : "Simulated code review · heuristic, not AI analysis"}
            </span>
          </div>
          <p className="mt-2 text-xs text-gray-600 dark:text-gray-300">
            Practice results above are reported by your browser and are separate from this review.
            The review does not certify that the solution is correct.
          </p>
          {feedback.codingReview && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {[
                ["Functional correctness", feedback.codingReview.functionalCorrectness],
                ["Readability", feedback.codingReview.readability],
                ["Edge cases", feedback.codingReview.edgeCaseHandling],
                ["Time complexity", feedback.codingReview.timeComplexity],
                ["Space complexity", feedback.codingReview.spaceComplexity],
                ["Suggested approach", feedback.codingReview.suggestedApproach],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg bg-gray-50 p-3 dark:bg-gray-900">
                  <h3 className="text-xs font-medium text-gray-700 dark:text-gray-200">{label}</h3>
                  <p className="mt-1 text-xs text-gray-600 dark:text-gray-300">{value}</p>
                </div>
              ))}
              <div className="rounded-lg bg-gray-50 p-3 dark:bg-gray-900">
                <h3 className="text-xs font-medium text-gray-700 dark:text-gray-200">Strengths</h3>
                <ul className="mt-1 list-disc pl-4 text-xs text-gray-600 dark:text-gray-300">
                  {feedback.codingReview.strengths?.map((item, index) => <li key={index}>{item}</li>)}
                </ul>
              </div>
              <div className="rounded-lg bg-gray-50 p-3 dark:bg-gray-900">
                <h3 className="text-xs font-medium text-gray-700 dark:text-gray-200">Improvement areas</h3>
                <ul className="mt-1 list-disc pl-4 text-xs text-gray-600 dark:text-gray-300">
                  {feedback.codingReview.improvementAreas?.map((item, index) => <li key={index}>{item}</li>)}
                </ul>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={onAdvance}
            className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            {isComplete ? "View interview summary" : "Next coding problem"}
          </button>
        </section>
      )}
    </main>
  );
}

export default CodingWorkspace;
