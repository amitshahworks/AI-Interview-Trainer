// pages/Certificate.jsx
// A simple, printable "certificate of completion" - a fun bonus feature,
// not meant to be an official credential.

import { useLocation, useParams, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function Certificate() {
  const { id } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const summary = location.state?.summary;

  return (
    <div className="max-w-xl mx-auto px-4 py-10">
      <div className="border-4 border-indigo-200 dark:border-indigo-700 rounded-xl p-10 text-center bg-white dark:bg-gray-800">
        <p className="text-xs tracking-widest text-indigo-400 uppercase mb-2">
          Certificate of Completion
        </p>
        <h1 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-1">
          {user?.name}
        </h1>
        <p className="text-gray-500 dark:text-gray-400 text-sm mb-6">
          has successfully completed a mock interview practice session
        </p>

        {summary && (
          <p className="text-3xl font-bold text-indigo-600 mb-2">{summary.overallScore}/10</p>
        )}

        <p className="text-xs text-gray-400 mt-6">
          AI Interview Trainer • {new Date().toLocaleDateString()}
        </p>
      </div>

      <div className="text-center mt-6">
        <button
          onClick={() => window.print()}
          className="bg-gradient-to-r from-indigo-500 to-blue-500 text-white px-5 py-2.5 rounded-lg text-sm font-medium hover:opacity-90 transition mr-3"
        >
          Print / Save as PDF
        </button>
        <Link
          to={`/interview/${id}`}
          className="border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-700 transition"
        >
          Back to Details
        </Link>
      </div>
    </div>
  );
}

export default Certificate;
