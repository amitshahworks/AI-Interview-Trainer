import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams, Link } from "react-router-dom";
import { Award } from "lucide-react";
import api from "../services/api";
import Loader from "../components/Loader";

function InterviewSummary() {
  const { id: interviewId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const initialSummary = location.state?.summary || null;
  const [summary, setSummary] = useState(initialSummary);
  const [loading, setLoading] = useState(!initialSummary);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (initialSummary) return undefined;

    let active = true;
    const fetchSummary = async () => {
      try {
        const res = await api.get(`/interview/${interviewId}`);
        const interview = res.data?.interview;

        if (!active) return;

        if (!interview) {
          setError("Interview summary not found.");
          return;
        }

        if (interview.status !== "completed") {
          navigate(`/interview/session/${interviewId}`, { replace: true });
          return;
        }

        setSummary({
          overallScore: interview.overallScore,
          strengths: interview.strengths || [],
          weaknesses: interview.weaknesses || [],
          topicsToLearn: interview.topicsToLearn || [],
          nextSteps: interview.nextSteps || [],
          isSimulated: Boolean(interview.isSimulated),
        });
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || "Could not load interview summary.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchSummary();
    return () => {
      active = false;
    };
  }, [initialSummary, interviewId, navigate]);

  if (loading) return <Loader text="Loading interview summary..." />;

  if (error || !summary) {
    return (
      <main className="max-w-md mx-auto px-4 py-14 text-center">
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6">
          <h1 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-2">
            Summary Unavailable
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-5">
            {error || "Could not find this interview summary."}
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

  return (
    <main className="max-w-2xl mx-auto px-4 py-10">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-8 text-center mb-6">
        <Award className="mx-auto text-indigo-500 mb-2" size={36} aria-hidden="true" />
        <h1 className="text-xl font-semibold text-gray-800 dark:text-gray-100">
          Interview Complete!
        </h1>
        {summary.isSimulated && (
          <p className="mt-2 inline-block rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
            Simulated Practice Session • Heuristic scoring
          </p>
        )}
        <p className="text-4xl font-bold text-indigo-600 dark:text-indigo-400 mt-3">
          {summary.overallScore}/10
        </p>
        <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">Overall Score</p>
      </div>

      <div className="grid sm:grid-cols-2 gap-4 mb-6">
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5">
          <h2 className="font-medium text-green-600 mb-2 text-sm">Strengths</h2>
          <ul className="text-sm text-gray-600 dark:text-gray-300 space-y-1 list-disc list-inside">
            {summary.strengths.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5">
          <h2 className="font-medium text-amber-600 mb-2 text-sm">Weaknesses</h2>
          <ul className="text-sm text-gray-600 dark:text-gray-300 space-y-1 list-disc list-inside">
            {summary.weaknesses.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5">
          <h2 className="font-medium text-indigo-600 dark:text-indigo-400 mb-2 text-sm">
            Topics to Learn
          </h2>
          <ul className="text-sm text-gray-600 dark:text-gray-300 space-y-1 list-disc list-inside">
            {summary.topicsToLearn.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5">
          <h2 className="font-medium text-blue-600 dark:text-blue-400 mb-2 text-sm">
            Suggested Next Steps
          </h2>
          <ul className="text-sm text-gray-600 dark:text-gray-300 space-y-1 list-disc list-inside">
            {summary.nextSteps.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 justify-center">
        <button
          type="button"
          onClick={() => navigate("/interview/setup")}
          className="bg-gradient-to-r from-indigo-500 to-blue-500 text-white px-5 py-2.5 rounded-lg text-sm font-medium hover:opacity-90 transition"
        >
          Start Another Interview
        </button>
        <Link
          to={`/interview/${interviewId}`}
          className="border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-700 transition"
        >
          View Q&amp;A Breakdown
        </Link>
        <button
          type="button"
          onClick={() => navigate(`/certificate/${interviewId}`, { state: { summary } })}
          className="border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-700 transition"
        >
          View Certificate
        </button>
      </div>
    </main>
  );
}

export default InterviewSummary;
