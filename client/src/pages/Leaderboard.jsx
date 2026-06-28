// pages/Leaderboard.jsx
// A dummy leaderboard - since this project doesn't have a backend
// endpoint for cross-user rankings yet, we mix in some sample names
// just to show what the feature would look like.

import { useEffect, useState } from "react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import Loader from "../components/Loader";

const sampleUsers = [
  { name: "Priya Sharma", score: 8.7 },
  { name: "Rahul Verma", score: 8.2 },
  { name: "Sara Khan", score: 7.9 },
  { name: "Dev Patel", score: 7.4 },
];

function Leaderboard() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [board, setBoard] = useState([]);

  useEffect(() => {
    const buildBoard = async () => {
      try {
        const res = await api.get("/dashboard");
        const myScore = res.data.averageScore || 0;

        const combined = [...sampleUsers, { name: `${user.name} (You)`, score: myScore }].sort(
          (a, b) => b.score - a.score
        );

        setBoard(combined);
      } catch (error) {
        setBoard(sampleUsers);
      } finally {
        setLoading(false);
      }
    };

    buildBoard();
  }, [user]);

  if (loading) return <Loader text="Loading leaderboard..." />;

  return (
    <div className="max-w-md mx-auto px-4 py-10">
      <h1 className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-1">Leaderboard</h1>
      <p className="text-xs text-gray-400 mb-5">
        Sample leaderboard - rankings shown for demo purposes.
      </p>

      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm divide-y divide-gray-100 dark:divide-gray-700">
        {board.map((entry, index) => (
          <div key={index} className="flex items-center justify-between px-5 py-3 text-sm">
            <div className="flex items-center gap-3">
              <span className="w-5 text-gray-400">{index + 1}</span>
              <span
                className={`font-medium ${
                  entry.name.includes("(You)") ? "text-indigo-600" : "text-gray-700 dark:text-gray-200"
                }`}
              >
                {entry.name}
              </span>
            </div>
            <span className="text-gray-500 dark:text-gray-400">{entry.score.toFixed(1)}/10</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default Leaderboard;
