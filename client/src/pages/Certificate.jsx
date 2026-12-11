import { useEffect, useState } from "react";
import { useLocation, useParams, Link } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import Loader from "../components/Loader";

function Certificate() {
  const { id } = useParams();
  const location = useLocation();
  const { user } = useAuth();

  const initialSummary = location.state?.summary || null;
  const [certData, setCertData] = useState(
    initialSummary ? { summary: initialSummary, interview: null } : null
  );
  const [loading, setLoading] = useState(!initialSummary);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (initialSummary) return undefined;

    let active = true;
    const fetchCertificate = async () => {
      try {
        const res = await api.get(`/interview/${id}`);
        const interview = res.data?.interview;
        if (!active) return;

        if (!interview || interview.status !== "completed") {
          setError("A certificate is available once the interview is completed.");
          return;
        }

        setCertData({
          interview,
          summary: {
            overallScore: interview.overallScore,
            interviewType: interview.interviewType || "",
            interactionMode: interview.interactionMode || "text",
            isSimulated: Boolean(interview.isSimulated),
            provider: interview.aiProvider || "simulation",
            evaluationMode: interview.evaluationMode || "heuristic",
          },
        });
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || "Could not load certificate.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchCertificate();
    return () => {
      active = false;
    };
  }, [id, initialSummary]);

  if (loading) return <Loader text="Loading certificate..." />;

  if (error || !certData) {
    return (
      <main className="page-shell max-w-md text-center">
        <div className="surface-card p-6">
          <h1 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-2">
            Certificate Unavailable
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-5">
            {error || "Certificate could not be generated."}
          </p>
          <Link
            to={`/interview/${id}`}
            className="inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Back to Details
          </Link>
        </div>
      </main>
    );
  }

  const { summary, interview } = certData;
  const isCodingPractice =
    interview?.interviewType === "Coding" ||
    summary?.interviewType === "Coding" ||
    summary?.interactionMode === "coding";
  const dateText = interview?.createdAt
    ? new Date(interview.createdAt).toLocaleDateString()
    : new Date().toLocaleDateString();

  return (
    <main className="page-shell max-w-2xl">
      <div className="surface-card certificate-card p-10 text-center">
        <p className="text-xs tracking-widest text-indigo-400 uppercase mb-2">
          {isCodingPractice ? "Coding Practice Record" : "Certificate of Completion"}
        </p>
        <h1 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-1">
          {user?.name}
        </h1>
        <p className="text-gray-500 dark:text-gray-400 text-sm mb-6">
          has successfully completed a{interview?.role ? ` ${interview.role}` : ""} mock interview practice session
        </p>

        {summary && !isCodingPractice && (
          <p className="text-3xl font-bold text-indigo-600 dark:text-indigo-400 mb-2">
            {summary.overallScore}/10
          </p>
        )}

        {isCodingPractice && (
          <p className="mx-auto mt-3 max-w-md text-xs text-gray-600 dark:text-gray-300">
            Practice record only. Browser-visible test results are user-modifiable and do not
            represent an authoritative score or coding certification.
          </p>
        )}

        {summary?.isSimulated && (
          <p className="mt-2 inline-block rounded-full bg-amber-50 px-3 py-0.5 text-[11px] font-medium text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
            Simulated Practice Session
          </p>
        )}

        <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
          {summary?.evaluationMode === "ai"
            ? `AI-generated evaluation · ${summary.provider || "AI provider"}`
            : "Simulated heuristic evaluation"}
        </p>

        <p className="text-xs text-gray-400 mt-6">
          AI Interview Trainer • {dateText}
        </p>
      </div>

      <div className="text-center mt-6 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => window.print()}
          className="no-print button-primary"
        >
          Print / Save as PDF
        </button>
        <Link
          to={`/interview/${id}`}
          className="no-print button-secondary"
        >
          Back to Details
        </Link>
      </div>
    </main>
  );
}

export default Certificate;
