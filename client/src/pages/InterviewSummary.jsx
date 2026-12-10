// pages/InterviewSummary.jsx
// Shown right after an interview finishes - overall score, strengths,
// weaknesses, topics to learn, and next steps.

import { useLocation, useNavigate, useParams } from "react-router-dom";
import { Award } from "lucide-react";

function InterviewSummary() {
  const { id: interviewId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const summary = location.state?.summary;

  // if someone lands here directly without state (e.g. refreshed the page),
  // send them to the detail page instead, which fetches everything from the API
  if (!summary) {
    navigate(`/interview/${interviewId}`, { replace: true });
    return null;
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-8 text-center mb-6">
        <Award className="mx-auto text-indigo-500 mb-2" size={36} />
        <h1 className="text-xl font-semibold text-gray-800 dark:text-gray-100">Interview Complete!</h1>
        {summary.isSimulated && (
          <p className="mt-2 inline-block rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
            Simulated Demo Feedback • Deterministic scoring (no external AI calls)
          </p>
        )}
        <p className="text-4xl font-bold text-indigo-600 mt-3">{summary.overallScore}/10</p>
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
          <h2 className="font-medium text-indigo-600 mb-2 text-sm">Topics to Learn</h2>
          <ul className="text-sm text-gray-600 dark:text-gray-300 space-y-1 list-disc list-inside">
            {summary.topicsToLearn.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5">
          <h2 className="font-medium text-blue-600 mb-2 text-sm">Suggested Next Steps</h2>
          <ul className="text-sm text-gray-600 dark:text-gray-300 space-y-1 list-disc list-inside">
            {summary.nextSteps.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="flex gap-3 justify-center">
        <button
          onClick={() => navigate("/interview/setup")}
          className="bg-gradient-to-r from-indigo-500 to-blue-500 text-white px-5 py-2.5 rounded-lg text-sm font-medium hover:opacity-90 transition"
        >
          Start Another Interview
        </button>
        <button
          onClick={() => navigate(`/certificate/${interviewId}`, { state: { summary } })}
          className="border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-700 transition"
        >
          View Certificate
        </button>
      </div>
    </div>
  );
}

export default InterviewSummary;
