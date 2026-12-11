import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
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
      <main className="max-w-md mx-auto px-4 py-14 text-center">
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6">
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
    <main className="max-w-2xl mx-auto px-4 py-8">
      <Link to="/history" className="text-sm text-indigo-600 dark:text-indigo-400 mb-4 inline-block hover:underline">
        ← Back to history
      </Link>

      <section className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-lg font-semibold text-gray-800 dark:text-gray-100">
            {interview.role}
          </h1>
          {interview.isSimulated && (
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
              Simulated Practice Session
            </span>
          )}
        </div>
        <p className="text-sm text-gray-400 mb-3">
          {interview.interviewType} • {interview.experienceLevel} • {interview.difficulty || "Medium"} •{" "}
          {interview.totalQuestions || 5} questions •{" "}
          {new Date(interview.createdAt).toLocaleDateString()}
        </p>
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
          Provider: {interview.aiProvider || "Local simulation"} · Evaluation: {interview.evaluationMode || "heuristic"}
        </p>

        {interview.status === "completed" ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-gray-600 dark:text-gray-300">
              Overall Score:{" "}
              <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                {interview.overallScore}/10
              </span>
            </p>
            <Link
              to={`/certificate/${interview._id}`}
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              View Certificate →
            </Link>
          </div>
        ) : (
          <Link
            to={`/interview/session/${interview._id}`}
            className="inline-block rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
          >
            Resume Interview
          </Link>
        )}
      </section>

      {interview.status === "completed" && (
        <section className="grid sm:grid-cols-2 gap-4 mb-6">
          {Object.keys(interview.competencyBreakdown || {}).length > 0 && (
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5">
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
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5">
              <h2 className="font-medium text-green-600 mb-2 text-sm">Strengths</h2>
              <ul className="text-xs text-gray-600 dark:text-gray-300 space-y-1 list-disc list-inside">
                {interview.strengths.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          )}

          {interview.weaknesses?.length > 0 && (
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5">
              <h2 className="font-medium text-amber-600 mb-2 text-sm">Weaknesses</h2>
              <ul className="text-xs text-gray-600 dark:text-gray-300 space-y-1 list-disc list-inside">
                {interview.weaknesses.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {interview.topicsToLearn?.length > 0 && (
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5">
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
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5">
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
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5">
              <h2 className="font-medium text-green-600 mb-2 text-sm">Strongest skills</h2>
              <ul className="text-xs text-gray-600 dark:text-gray-300 space-y-1 list-disc list-inside">
                {interview.strongestSkills.map((item, index) => <li key={index}>{item}</li>)}
              </ul>
            </div>
          )}
          {interview.learningPriorities?.length > 0 && (
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5">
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
              <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5">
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
          <article key={question._id} className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5">
            <p className="text-xs text-indigo-500 font-medium mb-1">
              Question {question.order}
            </p>
            <p className="text-gray-800 dark:text-gray-100 mb-3">{question.text}</p>

            {answer ? (
              <>
                <p className="text-xs text-gray-400 mb-1">Your Answer</p>
                <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">{answer.text}</p>
              </>
            ) : (
              <p className="text-sm text-gray-400 italic">Not answered yet</p>
            )}

            {feedback && (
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
