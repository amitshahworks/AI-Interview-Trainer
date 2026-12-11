import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { Trash2, Eye, Play } from "lucide-react";
import toast from "react-hot-toast";
import api from "../services/api";
import Loader from "../components/Loader";

function History() {
  const [interviews, setInterviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchHistory = useCallback(async () => {
    try {
      const res = await api.get("/interview/history");
      setInterviews(res.data);
    } catch {
      setError(true);
      toast.error("Could not load interview history");
    } finally {
      setLoading(false);
    }
  }, []);

  const retryHistory = () => {
    setLoading(true);
    setError(false);
    fetchHistory();
  };

  useEffect(() => {
    // State updates happen after the history request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchHistory();
  }, [fetchHistory]);

  const handleDelete = async (id) => {
    const confirmed = window.confirm("Delete this interview? This can't be undone.");
    if (!confirmed) return;

    try {
      await api.delete(`/interview/${id}`);
      setInterviews((prev) => prev.filter((i) => i._id !== id));
      toast.success("Interview deleted");
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not delete interview");
    }
  };

  if (loading) return <Loader text="Loading history..." />;

  if (error) {
    return (
      <main className="max-w-md mx-auto px-4 py-14 text-center">
        <p className="text-gray-700 dark:text-gray-200 font-medium mb-2">
          Could not load your interview history
        </p>
        <button
          type="button"
          onClick={retryHistory}
          className="mt-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm text-white hover:bg-indigo-700"
        >
          Retry
        </button>
      </main>
    );
  }

  return (
    <main className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-5">
        Previous Interviews
      </h1>

      {interviews.length === 0 ? (
        <p className="text-gray-400 text-sm">
          You haven&apos;t done any interviews yet.{" "}
          <Link to="/interview/setup" className="text-indigo-600 dark:text-indigo-400 hover:underline">
            Start one now
          </Link>
          .
        </p>
      ) : (
        <div className="space-y-3">
          {interviews.map((interview) => (
            <div
              key={interview._id}
              className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-4 flex items-center justify-between gap-3"
            >
              <div>
                <p className="font-medium text-gray-700 dark:text-gray-200">{interview.role}</p>
                <p className="text-xs text-gray-400 mt-0.5">
                  {interview.interviewType} • {interview.experienceLevel} •{" "}
                  {interview.difficulty || "Medium"} • {interview.totalQuestions || 5} questions •{" "}
                  {new Date(interview.createdAt).toLocaleDateString()}
                </p>
                <p className="text-[11px] text-gray-400 mt-1">
                  {interview.interactionMode === "coding"
                    ? "JavaScript coding practice · "
                    : interview.interactionMode === "voice"
                      ? "Voice interview · "
                      : ""}
                  {interview.personalizationMode && interview.personalizationMode !== "standard"
                    ? `${interview.personalizationMode.replace("-", " ")} · `
                    : ""}
                  {interview.aiProvider || "Local simulation"} · {interview.evaluationMode || "heuristic"}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <span
                  className={`text-xs px-2 py-1 rounded-full ${
                    interview.status === "completed"
                      ? "bg-green-50 text-green-600 dark:bg-green-900/30 dark:text-green-300"
                      : "bg-yellow-50 text-yellow-600 dark:bg-yellow-900/30 dark:text-yellow-300"
                  }`}
                >
                  {interview.status === "completed"
                    ? interview.interviewType === "Coding"
                      ? "Practice complete"
                      : `${interview.overallScore}/10`
                    : "In progress"}
                </span>

                {interview.status !== "completed" && (
                  <Link
                    to={`/interview/session/${interview._id}`}
                    className="text-indigo-500 hover:text-indigo-700"
                    title="Resume interview"
                    aria-label={`Resume ${interview.role} interview`}
                  >
                    <Play size={18} aria-hidden="true" />
                  </Link>
                )}

                <Link
                  to={`/interview/${interview._id}`}
                  className="text-gray-400 hover:text-indigo-600"
                  title="View details"
                  aria-label={`View details for ${interview.role} interview`}
                >
                  <Eye size={18} aria-hidden="true" />
                </Link>

                <button
                  type="button"
                  onClick={() => handleDelete(interview._id)}
                  className="text-gray-400 hover:text-red-500"
                  title="Delete"
                  aria-label={`Delete ${interview.role} interview`}
                >
                  <Trash2 size={18} aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}

export default History;
