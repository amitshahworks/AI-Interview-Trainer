import { useEffect, useState } from "react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import Loader from "../components/Loader";

const sampleUsers = [
  { name: "Priya Sharma (Sample)", score: 8.7 },
  { name: "Rahul Verma (Sample)", score: 8.2 },
  { name: "Sara Khan (Sample)", score: 7.9 },
  { name: "Dev Patel (Sample)", score: 7.4 },
];

function Leaderboard() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [board, setBoard] = useState([]);

  useEffect(() => {
    let active = true;

    const buildBoard = async () => {
      try {
        const res = await api.get("/dashboard");
        const myScore = res.data?.averageScore || 0;

        const combined = [
          ...sampleUsers,
          { name: `${user?.name || "You"} (You)`, score: myScore },
        ].sort((a, b) => b.score - a.score);

        if (active) setBoard(combined);
      } catch {
        if (active) setBoard(sampleUsers);
      } finally {
        if (active) setLoading(false);
      }
    };

    buildBoard();
    return () => {
      active = false;
    };
  }, [user?.name]);

  if (loading) return <Loader text="Loading leaderboard..." />;

  return (
    <main className="max-w-md mx-auto px-4 py-10">
      <div className="flex items-center justify-between gap-2 mb-2">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-gray-100">
          Leaderboard Preview
        </h1>
        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
          Simulated Preview
        </span>
      </div>

      <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
        Other participants shown here are static placeholder entries. An opt-in cross-user leaderboard will be introduced in a later release.
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm divide-y divide-gray-100 dark:divide-gray-700">
        {board.map((entry, index) => (
          <div key={entry.name} className="flex items-center justify-between px-5 py-3 text-sm">
            <div className="flex items-center gap-3">
              <span className="w-5 text-gray-400">{index + 1}</span>
              <span
                className={`font-medium ${
                  entry.name.includes("(You)")
                    ? "text-indigo-600 dark:text-indigo-400"
                    : "text-gray-700 dark:text-gray-200"
                }`}
              >
                {entry.name}
              </span>
            </div>
            <span className="text-gray-500 dark:text-gray-400">{entry.score.toFixed(1)}/10</span>
          </div>
        ))}
      </div>
    </main>
  );
}

export default Leaderboard;
