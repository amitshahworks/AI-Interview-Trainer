// pages/History.jsx
// Lists all of the user's past interviews, with options to view details
// or delete them.

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Trash2, Eye } from "lucide-react";
import toast from "react-hot-toast";
import api from "../services/api";
import Loader from "../components/Loader";

function History() {
  const [interviews, setInterviews] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchHistory = async () => {
    try {
      const res = await api.get("/interview/history");
      setInterviews(res.data);
    } catch (error) {
      toast.error("Could not load interview history");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const handleDelete = async (id) => {
    const confirmed = window.confirm("Delete this interview? This can't be undone.");
    if (!confirmed) return;

    try {
      await api.delete(`/interview/${id}`);
      setInterviews((prev) => prev.filter((i) => i._id !== id));
      toast.success("Interview deleted");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not delete interview");
    }
  };

  if (loading) return <Loader text="Loading history..." />;

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-5">
        Previous Interviews
      </h1>

      {interviews.length === 0 ? (
        <p className="text-gray-400 text-sm">
          You haven't done any interviews yet.{" "}
          <Link to="/interview/setup" className="text-indigo-600">
            Start one now
          </Link>
          .
        </p>
      ) : (
        <div className="space-y-3">
          {interviews.map((interview) => (
            <div
              key={interview._id}
              className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-4 flex items-center justify-between"
            >
              <div>
                <p className="font-medium text-gray-700 dark:text-gray-200">{interview.role}</p>
                <p className="text-xs text-gray-400 mt-0.5">
                  {interview.interviewType} • {interview.experienceLevel} •{" "}
                  {new Date(interview.createdAt).toLocaleDateString()}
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
                  {interview.status === "completed" ? `${interview.overallScore}/10` : "In progress"}
                </span>

                <Link
                  to={`/interview/${interview._id}`}
                  className="text-gray-400 hover:text-indigo-600"
                  title="View details"
                >
                  <Eye size={18} />
                </Link>

                <button
                  onClick={() => handleDelete(interview._id)}
                  className="text-gray-400 hover:text-red-500"
                  title="Delete"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default History;
