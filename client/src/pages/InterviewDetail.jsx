import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Printer } from "lucide-react";
import api from "../services/api";
import Loader from "../components/Loader";

function InterviewDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;

    const fetchDetail = async () => {
      try {
        const res = await api.get(`/interview/${id}`);
        if (active) setData(res.data);
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || "Could not load this interview.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchDetail();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) return <Loader text="Loading interview..." />;

  if (error || !data) {
    return (
      <main className="page-shell max-w-md text-center">
        <div className="surface-card p-6">
          <h1 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-2">
            Interview Unavailable
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-5">
            {error || "This interview could not be found."}
          </p>
          <Link
            to="/history"
            className="inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Back to History
          </Link>
        </div>
      </main>
    );
  }

  const { interview, details } = data;

  return (
    <main className="page-shell max-w-3xl">
      <Link to="/history" className="no-print text-sm text-indigo-600 dark:text-indigo-400 mb-4 inline-block hover:underline">
        ← Back to history
      </Link>

      <section className="surface-card mb-6 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-50">
                {interview.role}
              </h1>
              {interview.isSimulated && (
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                  Simulated Practice Session
                </span>
              )}
            </div>
            <p className="mb-3 mt-2 text-sm text-slate-500 dark:text-slate-400">
              {interview.interviewType} · {interview.experienceLevel} · {interview.difficulty || "Medium"} ·{" "}
              {interview.totalQuestions || 5} questions ·{" "}
              {interview.status === "completed" ? "Completed" : "Started"}{" "}
              {new Date(interview.status === "completed" ? interview.updatedAt || interview.createdAt : interview.createdAt).toLocaleDateString()}
            </p>
            <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">
              {interview.interactionMode === "coding"
                ? "JavaScript coding practice"
                : interview.interactionMode === "voice"
                  ? "Voice interview"
                  : "Text interview"}{" "}
              · Personalization: {(interview.personalizationMode || "standard").replace("-", " ")}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Provider: {interview.aiProvider || "Local simulation"} · Evaluation: {interview.evaluationMode || "heuristic"}
            </p>
          </div>
          {interview.status === "completed" && (
            <button type="button" onClick={() => window.print()} className="no-print button-secondary">
              <Printer size={16} aria-hidden="true" /> Save report as PDF
            </button>
          )}
        </div>

        {interview.status === "completed" ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            {interview.interviewType === "Coding" ? (
              <p className="text-sm text-gray-600 dark:text-gray-300">
                Coding practice record · no authoritative score
              </p>
            ) : (
              <p className="text-sm text-gray-600 dark:text-gray-300">
                Overall Score:{" "}
                <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                  {interview.overallScore}/10
                </span>
              </p>
            )}
            <Link
              to={`/certificate/${interview._id}`}
              className="no-print text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              View Certificate →
            </Link>
          </div>
        ) : (
          <Link
            to={`/interview/session/${interview._id}`}
            className="no-print inline-block rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
          >
            Resume Interview
          </Link>
        )}
      </section>

      {interview.status === "completed" && (
        <section className="grid sm:grid-cols-2 gap-4 mb-6">
          {Object.keys(interview.competencyBreakdown || {}).length > 0 && (
            <div className="surface-card p-5">
              <h2 className="font-medium text-indigo-600 dark:text-indigo-400 mb-2 text-sm">
                Competency breakdown
              </h2>
              <ul className="text-xs text-gray-600 dark:text-gray-300 space-y-1">
                {Object.entries(interview.competencyBreakdown).map(([field, score]) => (
                  <li key={field}>
                    {field.replace(/([A-Z])/g, " $1").replace(/^./, (letter) => letter.toUpperCase())}: {score}/10
                  </li>
                ))}
              </ul>
            </div>
          )}
          {interview.strengths?.length > 0 && (
            <div className="surface-card p-5">
              <h2 className="font-medium text-green-600 mb-2 text-sm">Strengths</h2>
              <ul className="text-xs text-gray-600 dark:text-gray-300 space-y-1 list-disc list-inside">
                {interview.strengths.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          )}

          {interview.weaknesses?.length > 0 && (
            <div className="surface-card p-5">
              <h2 className="font-medium text-amber-600 mb-2 text-sm">Weaknesses</h2>
              <ul className="text-xs text-gray-600 dark:text-gray-300 space-y-1 list-disc list-inside">
                {interview.weaknesses.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {interview.topicsToLearn?.length > 0 && (
            <div className="surface-card p-5">
              <h2 className="font-medium text-indigo-600 dark:text-indigo-400 mb-2 text-sm">
                Topics to Learn
              </h2>
              <ul className="text-xs text-gray-600 dark:text-gray-300 space-y-1 list-disc list-inside">
                {interview.topicsToLearn.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            </div>
          )}

          {interview.nextSteps?.length > 0 && (
            <div className="surface-card p-5">
              <h2 className="font-medium text-blue-600 dark:text-blue-400 mb-2 text-sm">
                Recommended Next Steps
              </h2>
              <ul className="text-xs text-gray-600 dark:text-gray-300 space-y-1 list-disc list-inside">
                {interview.nextSteps.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </div>
          )}
          {interview.strongestSkills?.length > 0 && (
            <div className="surface-card p-5">
              <h2 className="font-medium text-green-600 mb-2 text-sm">Strongest skills</h2>
              <ul className="text-xs text-gray-600 dark:text-gray-300 space-y-1 list-disc list-inside">
                {interview.strongestSkills.map((item, index) => <li key={index}>{item}</li>)}
              </ul>
            </div>
          )}
          {interview.learningPriorities?.length > 0 && (
            <div className="surface-card p-5">
              <h2 className="font-medium text-indigo-600 dark:text-indigo-400 mb-2 text-sm">
                Learning priorities
              </h2>
              <ul className="text-xs text-gray-600 dark:text-gray-300 space-y-1 list-disc list-inside">
                {interview.learningPriorities.map((item, index) => <li key={index}>{item}</li>)}
              </ul>
            </div>
          )}
          {interview.skillAlignment?.matchPercentage !== null &&
            interview.skillAlignment?.matchPercentage !== undefined && (
              <div className="surface-card p-5">
                <h2 className="font-medium text-indigo-600 dark:text-indigo-400 mb-2 text-sm">
                  Resume and job description skill overlap
                </h2>
                <p className="text-sm">{interview.skillAlignment.matchPercentage}% overlap</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Not a hiring probability or a measure of job fit.
                </p>
              </div>
            )}
        </section>
      )}

      <div className="space-y-4">
        {details.map(({ question, answer, feedback }) => (
          <article key={question._id} className="surface-card p-5">
            <p className="text-xs text-indigo-500 font-medium mb-1">
              Question {question.order}
            </p>
            <p className="text-gray-800 dark:text-gray-100 mb-3">{question.text}</p>

            {answer ? (
              <>
                <p className="text-xs text-gray-400 mb-1">
                  {answer.sourceCode ? "Submitted JavaScript solution" : "Your Answer"}
                </p>
                {answer.sourceCode ? (
                  <pre className="mb-3 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-gray-50 p-3 text-xs text-gray-700 dark:bg-gray-900 dark:text-gray-200">
                    {answer.sourceCode}
                  </pre>
                ) : (
                  <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">{answer.text}</p>
                )}
                {answer.practiceResults && (
                  <p className="mb-3 text-xs text-amber-700 dark:text-amber-300">
                    Browser-reported practice results: {answer.practiceResults.passed}/
                    {answer.practiceResults.total} passed, {answer.practiceResults.failed} failed.
                    These results are user-modifiable and not authoritative.
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-gray-400 italic">Not answered yet</p>
            )}

            {feedback?.codingReview ? (
              <div className="rounded-lg bg-gray-50 p-3 text-xs text-gray-600 dark:bg-gray-900 dark:text-gray-300">
                <p className="font-medium text-gray-700 dark:text-gray-200">
                  {feedback.isSimulated
                    ? "Simulated code review · heuristic, not AI analysis"
                    : "AI code review · not code execution"}
                </p>
                <p className="mt-1">{feedback.codingReview.practiceResultsNote}</p>
                <dl className="mt-3 grid gap-2 sm:grid-cols-2">
                  {[
                    ["Functional correctness", feedback.codingReview.functionalCorrectness],
                    ["Readability", feedback.codingReview.readability],
                    ["Edge cases", feedback.codingReview.edgeCaseHandling],
                    ["Time complexity", feedback.codingReview.timeComplexity],
                    ["Space complexity", feedback.codingReview.spaceComplexity],
                    ["Suggested approach", feedback.codingReview.suggestedApproach],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="font-medium text-gray-700 dark:text-gray-200">{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-3 font-medium">Strengths</p>
                <ul className="list-disc pl-4">
                  {feedback.codingReview.strengths?.map((item, index) => <li key={index}>{item}</li>)}
                </ul>
                <p className="mt-3 font-medium">Improvement areas</p>
                <ul className="list-disc pl-4">
                  {feedback.codingReview.improvementAreas?.map((item, index) => <li key={index}>{item}</li>)}
                </ul>
              </div>
            ) : feedback && (
              <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-3 text-xs text-gray-600 dark:text-gray-300">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium text-gray-700 dark:text-gray-200">
                    {feedback.isSimulated
                      ? "Simulated Estimate (Heuristic)"
                      : "Evaluation Scores"}
                  </span>
                  <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                    {feedback.score}/10
                  </span>
                </div>
                {feedback.isSimulated ? (
                  <p className="mb-2">
                    Heuristic response-structure score only; technical correctness and vocal traits were not measured.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 mb-2">
                    {Object.entries(feedback.competencyScores || {}).map(([field, score]) => (
                      <p key={field}>
                        {field.replace(/([A-Z])/g, " $1").replace(/^./, (letter) => letter.toUpperCase())}: {score}/10
                      </p>
                    ))}
                  </div>
                )}
                {feedback.behavioralScores && (
                  <p className="mb-2">
                    STAR · S: {feedback.behavioralScores.situation}/10 · T: {feedback.behavioralScores.task}/10 · A: {feedback.behavioralScores.action}/10 · R: {feedback.behavioralScores.result}/10
                  </p>
                )}
                {feedback.personalizedModelAnswer && (
                  <p className="border-t border-gray-200 dark:border-gray-800 pt-2 mt-2">
                    <span className="font-medium">Personalized model answer: </span>
                    {feedback.personalizedModelAnswer}
                  </p>
                )}
                {Array.isArray(feedback.tips) && feedback.tips.length > 0 && (
                  <ul className="border-t border-gray-200 dark:border-gray-800 pt-2 mt-2 list-disc list-inside space-y-1 text-gray-500 dark:text-gray-400">
                    {feedback.tips.map((tip, idx) => (
                      <li key={idx}>{tip}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </article>
        ))}
      </div>
    </main>
  );
}

export default InterviewDetail;
