// pages/InterviewSetup.jsx
// Lets the user choose what kind of interview they want to practice,
// then kicks off the session.

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import api from "../services/api";

const roles = [
  "Software Engineer",
  "Frontend Developer",
  "Backend Developer",
  "Java Developer",
  "Python Developer",
  "Full Stack Developer",
  "Data Analyst",
  "HR Interview",
];

const experienceLevels = ["Fresher", "Mid", "Senior"];
const interviewTypes = ["Technical", "HR"];

function InterviewSetup() {
  const [role, setRole] = useState(roles[0]);
  const [experienceLevel, setExperienceLevel] = useState(experienceLevels[0]);
  const [interviewType, setInterviewType] = useState(interviewTypes[0]);
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  const handleStart = async () => {
    setLoading(true);
    try {
      const res = await api.post("/interview/start", { role, experienceLevel, interviewType });
      // pass the first question along via navigation state so the
      // session page doesn't need a second API call right away
      navigate(`/interview/session/${res.data.interviewId}`, {
        state: {
          question: res.data.question,
          totalQuestions: res.data.totalQuestions,
          isSimulated: Boolean(res.data.isSimulated),
        },
      });
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not start the interview. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-10">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-1">
          Set up your mock interview
        </h1>
        <p className="text-gray-500 dark:text-gray-400 text-sm mb-6">
          Choose a role and we'll generate questions for you.
        </p>

        <label className="text-sm text-gray-600 dark:text-gray-300">Role</label>
        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="w-full border border-gray-200 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 rounded-lg px-3 py-2 mt-1 mb-4 text-sm"
        >
          {roles.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>

        <label className="text-sm text-gray-600 dark:text-gray-300">Experience Level</label>
        <div className="flex gap-2 mt-1 mb-4">
          {experienceLevels.map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setExperienceLevel(level)}
              className={`flex-1 text-sm py-2 rounded-lg border transition ${
                experienceLevel === level
                  ? "bg-indigo-600 text-white border-indigo-600"
                  : "border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300"
              }`}
            >
              {level}
            </button>
          ))}
        </div>

        <label className="text-sm text-gray-600 dark:text-gray-300">Interview Type</label>
        <div className="flex gap-2 mt-1 mb-6">
          {interviewTypes.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setInterviewType(type)}
              className={`flex-1 text-sm py-2 rounded-lg border transition ${
                interviewType === type
                  ? "bg-indigo-600 text-white border-indigo-600"
                  : "border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300"
              }`}
            >
              {type}
            </button>
          ))}
        </div>

        <button
          onClick={handleStart}
          disabled={loading}
          className="w-full bg-gradient-to-r from-indigo-500 to-blue-500 text-white rounded-lg py-2.5 text-sm font-medium hover:opacity-90 transition disabled:opacity-50"
        >
          {loading ? "Starting..." : "Start Interview"}
        </button>
      </div>
    </div>
  );
}

export default InterviewSetup;
