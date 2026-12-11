// pages/Dashboard.jsx
// Shows the user's overall stats: total interviews, average score,
// last interview, an improvement graph, and recent activity.

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ClipboardList, TrendingUp, Clock, Award } from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import StatCard from "../components/StatCard";
import SimpleLineChart from "../components/SimpleLineChart";
import Loader from "../components/Loader";

function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await api.get("/dashboard");
        setStats(res.data);
      } catch (error) {
        console.error("Failed to load dashboard stats", error);
        setError(true);
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, []);

  if (loading) return <Loader text="Loading your dashboard..." />;

  if (error || !stats) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <p className="text-gray-600 dark:text-gray-300 font-medium mb-2">
          Couldn&apos;t load your dashboard
        </p>
        <p className="text-sm text-gray-400">
          Make sure the backend server is running and reachable, then refresh this page.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-1">
        Welcome back, {user?.name?.split(" ")[0]} 👋
      </h1>
      <p className="text-gray-500 dark:text-gray-400 mb-6">
        Here&apos;s how your interview practice is going.
      </p>

      {/* stat tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard label="Total Interviews" value={stats.totalInterviews} icon={<ClipboardList size={20} />} />
        <StatCard label="Average Score (scored sessions)" value={`${stats.averageScore}/10`} icon={<TrendingUp size={20} />} />
        <StatCard
          label="Last Interview"
          value={stats.lastInterview ? stats.lastInterview.role : "—"}
          icon={<Clock size={20} />}
        />
        <StatCard
          label="Best Score"
          value={
            stats.improvementGraph.length > 0
              ? `${Math.max(...stats.improvementGraph.map((d) => d.score))}/10`
              : "—"
          }
          icon={<Award size={20} />}
        />
      </div>

      {/* improvement graph */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5 mb-8">
        <h2 className="font-medium text-gray-700 dark:text-gray-200 mb-3">Improvement Over Time</h2>
        <SimpleLineChart data={stats.improvementGraph} />
      </div>

      {/* recent activity */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5 mb-8">
        <h2 className="font-medium text-gray-700 dark:text-gray-200 mb-3">Recent Activity</h2>

        {stats.recentActivity.length === 0 ? (
          <p className="text-sm text-gray-400">No interviews yet - start your first one below!</p>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-700">
            {stats.recentActivity.map((interview) => (
              <li key={interview._id} className="py-3 flex items-center justify-between text-sm">
                <div>
                  <p className="font-medium text-gray-700 dark:text-gray-200">{interview.role}</p>
                  <p className="text-gray-400 text-xs">
                    {interview.interviewType === "Coding"
                      ? "JavaScript coding practice"
                      : interview.interactionMode === "voice"
                        ? "Voice interview"
                        : interview.interviewType}{" "}
                    • {new Date(interview.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <span
                  className={`px-2 py-1 rounded-full text-xs ${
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
              </li>
            ))}
          </ul>
        )}
      </div>

      <Link
        to="/interview/setup"
        className="inline-block bg-gradient-to-r from-indigo-500 to-blue-500 text-white px-5 py-2.5 rounded-lg text-sm font-medium hover:opacity-90 transition"
      >
        Start New Interview
      </Link>
    </div>
  );
}

export default Dashboard;
