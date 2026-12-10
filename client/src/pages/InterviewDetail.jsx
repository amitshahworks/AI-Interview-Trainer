// pages/InterviewDetail.jsx
// Shows the full breakdown of one past interview: every question,
// the user's answer, and the feedback they got for it.

import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import toast from "react-hot-toast";
import api from "../services/api";
import Loader from "../components/Loader";

function InterviewDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDetail = async () => {
      try {
        const res = await api.get(`/interview/${id}`);
        setData(res.data);
      } catch (error) {
        toast.error("Could not load this interview");
      } finally {
        setLoading(false);
      }
    };

    fetchDetail();
  }, [id]);

  if (loading) return <Loader text="Loading interview..." />;
  if (!data) return null;

  const { interview, details } = data;

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <Link to="/history" className="text-sm text-indigo-600 mb-4 inline-block">
        ← Back to history
      </Link>

      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 mb-6">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-lg font-semibold text-gray-800 dark:text-gray-100">{interview.role}</h1>
          {interview.isSimulated && (
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
              Simulated Demo Feedback
            </span>
          )}
        </div>
        <p className="text-sm text-gray-400 mb-3">
          {interview.interviewType} • {interview.experienceLevel} •{" "}
          {new Date(interview.createdAt).toLocaleDateString()}
        </p>

        {interview.status === "completed" && (
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Overall Score: <span className="font-semibold text-indigo-600">{interview.overallScore}/10</span>
          </p>
        )}
      </div>

      <div className="space-y-4">
        {details.map(({ question, answer, feedback }) => (
          <div key={question._id} className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-5">
            <p className="text-xs text-indigo-500 font-medium mb-1">Question {question.order}</p>
            <p className="text-gray-800 dark:text-gray-100 mb-3">{question.text}</p>

            {answer ? (
              <>
                <p className="text-xs text-gray-400 mb-1">Your Answer</p>
                <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">{answer.text}</p>
              </>
            ) : (
              <p className="text-sm text-gray-400 italic">Not answered</p>
            )}

            {feedback && (
              <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-3 text-xs text-gray-600 dark:text-gray-300 grid grid-cols-2 gap-1">
                <p>Communication: {feedback.communication}/10</p>
                <p>Confidence: {feedback.confidence}/10</p>
                <p>Technical Accuracy: {feedback.technicalAccuracy}/10</p>
                <p>Grammar: {feedback.grammar}/10</p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default InterviewDetail;
