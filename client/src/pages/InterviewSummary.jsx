import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams, Link } from "react-router-dom";
import { Award } from "lucide-react";
import api from "../services/api";
import Loader from "../components/Loader";

function InterviewSummary() {
  const { id: interviewId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const providerLabels = {
    gemini: "Gemini",
    openai: "OpenAI",
    simulation: "Local simulation",
    mixed: "Mixed providers",
  };
  const initialSummary = location.state?.summary || null;
  const [summary, setSummary] = useState(
    initialSummary
      ? {
          ...initialSummary,
          interviewType: initialSummary.interviewType || "",
          interactionMode: initialSummary.interactionMode || "text",
          strengths: initialSummary.strengths || [],
          weaknesses: initialSummary.weaknesses || [],
          topicsToLearn: initialSummary.topicsToLearn || [],
          nextSteps: initialSummary.nextSteps || [],
          strongestSkills: initialSummary.strongestSkills || [],
          learningPriorities: initialSummary.learningPriorities || [],
          practiceTopics: initialSummary.practiceTopics || [],
          competencyBreakdown: initialSummary.competencyBreakdown || {},
          provider: initialSummary.provider || "simulation",
          evaluationMode: initialSummary.evaluationMode || "heuristic",
        }
      : null
  );
  const [loading, setLoading] = useState(!initialSummary);
  const [error, setError] = useState(null);
  const competencyEntries = Object.entries(summary?.competencyBreakdown || {}).filter(
    ([, score]) => Number.isFinite(Number(score)) && Number(score) > 0
  );
  const isCodingSummary =
    summary?.interviewType === "Coding" || summary?.interactionMode === "coding";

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
          interviewType: interview.interviewType || "",
          interactionMode: interview.interactionMode || "text",
          strengths: interview.strengths || [],
          weaknesses: interview.weaknesses || [],
          topicsToLearn: interview.topicsToLearn || [],
          nextSteps: interview.nextSteps || [],
          strongestSkills: interview.strongestSkills || [],
          learningPriorities: interview.learningPriorities || [],
          practiceTopics: interview.practiceTopics || [],
          competencyBreakdown: interview.competencyBreakdown || {},
          skillAlignment: interview.skillAlignment || null,
          provider: interview.aiProvider || "simulation",
          providersUsed: interview.providersUsed || [],
          evaluationMode: interview.evaluationMode || "heuristic",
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
          {isCodingSummary ? "Coding Practice Complete!" : "Interview Complete!"}
        </h1>
        {isCodingSummary ? (
          <p className="mt-2 inline-block rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
            Practice only · browser test results are not authoritative
          </p>
        ) : summary.evaluationMode !== "ai" && (
          <p className="mt-2 inline-block rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
            {summary.evaluationMode === "mixed"
              ? "Mixed AI and heuristic feedback"
              : "Simulated practice • Heuristic scoring"}
          </p>
        )}
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
          Provider: {providerLabels[summary.provider] || "Local simulation"} · Evaluation: {summary.evaluationMode === "ai" ? "AI-generated" : summary.evaluationMode === "mixed" ? "Mixed" : "Heuristic"}
        </p>
        {isCodingSummary ? (
          <p className="mx-auto mt-3 max-w-lg text-sm text-gray-600 dark:text-gray-300">
            Coding feedback is shown for practice. Browser-visible test results are user-modifiable,
            and this session does not issue an authoritative coding score or certification.
          </p>
        ) : (
          <>
            <p className="text-4xl font-bold text-indigo-600 dark:text-indigo-400 mt-3">
              {summary.overallScore}/10
            </p>
            <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">Overall Score</p>
          </>
        )}
      </div>

      {competencyEntries.length > 0 && (
        <section className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5 mb-6">
          <h2 className="font-medium text-gray-700 dark:text-gray-200 mb-4 text-sm">
            AI-evaluated competency breakdown
          </h2>
          {summary.evaluationMode === "mixed" && (
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
              Includes AI-evaluated answers only; simulated answers are excluded.
            </p>
          )}
          <div className="space-y-3">
            {competencyEntries.map(([competency, score]) => (
              <div key={competency}>
                <div className="flex justify-between gap-3 text-xs text-gray-600 dark:text-gray-300 mb-1">
                  <span>{competency.replace(/([A-Z])/g, " $1").replace(/^./, (letter) => letter.toUpperCase())}</span>
                  <span>{score}/10</span>
                </div>
                <div
                  className="h-2 rounded-full bg-gray-100 dark:bg-gray-700"
                  role="progressbar"
                  aria-label={competency}
                  aria-valuemin={0}
                  aria-valuemax={10}
                  aria-valuenow={Number(score) || 0}
                >
                  <div
                    className="h-2 rounded-full bg-indigo-500"
                    style={{ width: `${Math.min(100, Math.max(0, Number(score) * 10))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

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

      {(summary.strongestSkills?.length > 0 || summary.learningPriorities?.length > 0) && (
        <div className="grid sm:grid-cols-2 gap-4 mb-6">
          {summary.strongestSkills?.length > 0 && (
            <section className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5">
              <h2 className="font-medium text-green-600 mb-2 text-sm">Strongest skills</h2>
              <ul className="text-sm text-gray-600 dark:text-gray-300 space-y-1 list-disc list-inside">
                {summary.strongestSkills.map((item, index) => <li key={index}>{item}</li>)}
              </ul>
            </section>
          )}
          {summary.learningPriorities?.length > 0 && (
            <section className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5">
              <h2 className="font-medium text-indigo-600 dark:text-indigo-400 mb-2 text-sm">
                Personalized learning priorities
              </h2>
              <ul className="text-sm text-gray-600 dark:text-gray-300 space-y-1 list-disc list-inside">
                {summary.learningPriorities.map((item, index) => <li key={index}>{item}</li>)}
              </ul>
            </section>
          )}
        </div>
      )}

      {summary.practiceTopics?.length > 0 && (
        <section className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5 mb-6">
          <h2 className="font-medium text-indigo-600 dark:text-indigo-400 mb-2 text-sm">
            Recommended practice topics
          </h2>
          <ul className="text-sm text-gray-600 dark:text-gray-300 space-y-1 list-disc list-inside">
            {summary.practiceTopics.map((topic, index) => <li key={index}>{topic}</li>)}
          </ul>
        </section>
      )}

      {summary.skillAlignment?.matchPercentage !== null &&
        summary.skillAlignment?.matchPercentage !== undefined && (
          <section className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5 mb-6">
            <h2 className="font-medium text-indigo-600 dark:text-indigo-400 mb-2 text-sm">
              Resume and job description alignment
            </h2>
            <p className="text-2xl font-semibold text-gray-700 dark:text-gray-200">
              {summary.skillAlignment.matchPercentage}%
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Skill overlap only; this is not a hiring probability or a measure of job fit.
            </p>
            <div className="grid sm:grid-cols-2 gap-4 mt-3 text-sm">
              <p className="text-green-700 dark:text-green-300">
                Matched: {summary.skillAlignment.matchedSkills?.join(", ") || "None"}
              </p>
              <p className="text-amber-700 dark:text-amber-300">
                Missing: {summary.skillAlignment.missingSkills?.join(", ") || "None"}
              </p>
            </div>
          </section>
        )}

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
