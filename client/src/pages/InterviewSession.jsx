import { lazy, Suspense, useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { Timer, ArrowRight } from "lucide-react";
import toast from "react-hot-toast";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import ProgressBar from "../components/ProgressBar";
import Loader from "../components/Loader";
import VoiceControls from "../components/VoiceControls";
import useSpeechToText from "../hooks/useSpeechToText";
import { appendFinalTranscript } from "../utils/transcript";

const CodingWorkspace = lazy(() => import("../components/CodingWorkspace"));

function InterviewSession() {
  const { id: interviewId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isDemoUser = Boolean(user?.isDemo);

  const [question, setQuestion] = useState(null);
  const [totalQuestions, setTotalQuestions] = useState(5);
  const [isSimulated, setIsSimulated] = useState(
    Boolean(user?.isDemo)
  );
  const [provider, setProvider] = useState(user?.isDemo ? "simulation" : "simulation");
  const [evaluationMode, setEvaluationMode] = useState(user?.isDemo ? "heuristic" : "heuristic");
  const [interactionMode, setInteractionMode] = useState("text");
  const [autoSpeakQuestions, setAutoSpeakQuestions] = useState(false);
  const [loadingSession, setLoadingSession] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [answerText, setAnswerText] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [pendingNext, setPendingNext] = useState(null);
  const [pendingCompletion, setPendingCompletion] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [secondsElapsed, setSecondsElapsed] = useState(0);

  const advanceTimerRef = useRef(null);
  const lastSegmentIdRef = useRef(0);

  const {
    isSupported: recognitionSupported,
    isListening,
    lastSegment,
    interimTranscript,
    error: speechError,
    startListening,
    stopListening,
    resetTranscript,
  } = useSpeechToText();

  const loadSessionFromServer = useCallback(async () => {
    try {
      const res = await api.get(`/interview/${interviewId}/session`);
      const data = res.data;

      if (data.interview?.status === "completed") {
        navigate(`/interview/summary/${interviewId}`, {
          replace: true,
          state: {
            summary: {
              overallScore: data.interview.overallScore,
              interviewType: data.interview.interviewType,
              interactionMode: data.interview.interactionMode || "text",
              strengths: data.interview.strengths || [],
              weaknesses: data.interview.weaknesses || [],
              topicsToLearn: data.interview.topicsToLearn || [],
              nextSteps: data.interview.nextSteps || [],
              strongestSkills: data.interview.strongestSkills || [],
              learningPriorities: data.interview.learningPriorities || [],
              practiceTopics: data.interview.practiceTopics || [],
              competencyBreakdown: data.interview.competencyBreakdown || {},
              skillAlignment: data.interview.skillAlignment || null,
              provider: data.interview.aiProvider || "simulation",
              providersUsed: data.interview.providersUsed || [],
              evaluationMode: data.interview.evaluationMode || "heuristic",
              isSimulated: Boolean(data.interview.isSimulated || data.isSimulated),
            },
          },
        });
        return;
      }

      setTotalQuestions(data.totalQuestions || 5);
      setIsSimulated(Boolean(data.isSimulated || isDemoUser));
      setProvider(data.provider || "simulation");
      setEvaluationMode(data.evaluationMode || "heuristic");
      setInteractionMode(data.interview?.interactionMode || "text");
      setAutoSpeakQuestions(Boolean(data.interview?.autoSpeakQuestions));
      setQuestion(data.currentQuestion || null);

      if (!data.currentQuestion) {
        setLoadError({ status: 404, message: "No active question found for this interview." });
      }
    } catch (error) {
      const status = error.response?.status || 500;
      const message =
        error.response?.data?.message || "Could not load your interview session.";
      setLoadError({ status, message });
    } finally {
      setLoadingSession(false);
    }
  }, [interviewId, isDemoUser, navigate]);

  const retrySessionLoad = () => {
    setLoadError(null);
    setLoadingSession(true);
    loadSessionFromServer();
  };

  useEffect(() => {
    // The server is authoritative on entry and refresh so stale router state cannot replay a question.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadSessionFromServer();
  }, [loadSessionFromServer]);

  useEffect(() => {
    const interval = setInterval(() => setSecondsElapsed((s) => s + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current) {
        clearTimeout(advanceTimerRef.current);
      }
    };
  }, []);

  // Append newly dictated speech chunks without overwriting manual edits.
  useEffect(() => {
    if (lastSegment && lastSegment.id !== lastSegmentIdRef.current) {
      lastSegmentIdRef.current = lastSegment.id;
      setAnswerText((previous) => appendFinalTranscript(previous, lastSegment.text));
    }
  }, [lastSegment]);

  const formatTime = (totalSeconds) => {
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const advanceStep = useCallback(() => {
    if (advanceTimerRef.current) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }

    if (pendingCompletion) {
      navigate(`/interview/summary/${interviewId}`, {
        replace: true,
        state: { summary: pendingCompletion },
      });
      return;
    }

    if (pendingNext) {
      setQuestion(pendingNext);
      setPendingNext(null);
      setAnswerText("");
      setFeedback(null);
      resetTranscript();
    }
  }, [interviewId, navigate, pendingCompletion, pendingNext, resetTranscript]);

  const handleSubmitAnswer = async () => {
    if (!answerText.trim()) {
      toast.error("Please type or speak an answer first");
      return;
    }

    if (isListening) {
      stopListening();
    }

    setSubmitting(true);
    try {
      const res = await api.post("/interview/answer", {
        interviewId,
        questionId: question.id,
        answerText,
      });

      setFeedback(res.data.feedback);
      setIsSimulated((previous) => previous || Boolean(res.data.isSimulated));
      setProvider(res.data.provider || res.data.feedback?.provider || "simulation");
      setEvaluationMode(res.data.evaluationMode || res.data.feedback?.evaluationMode || "heuristic");

      if (res.data.completed) {
        setPendingCompletion(res.data.summary);
        advanceTimerRef.current = setTimeout(() => {
          navigate(`/interview/summary/${interviewId}`, {
            replace: true,
            state: { summary: res.data.summary },
          });
        }, 4000);
      } else {
        setPendingNext(res.data.nextQuestion);
      }
    } catch (error) {
      const status = error.response?.status;
      if (status === 409 || status === 400) {
        toast.error(error.response?.data?.message || "Syncing latest question state...");
        await loadSessionFromServer();
      } else {
        toast.error(
          error.response?.data?.message || "Could not submit your answer. Please try again."
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitCodingSolution = async ({ sourceCode, language, practiceResults }) => {
    if (!sourceCode.trim()) {
      toast.error("Add a JavaScript solution before submitting.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post("/interview/answer", {
        interviewId,
        questionId: question.id,
        sourceCode,
        language,
        practiceResults,
      });

      setFeedback(res.data.feedback);
      setIsSimulated((previous) => previous || Boolean(res.data.isSimulated));
      setProvider(res.data.provider || res.data.feedback?.provider || "simulation");
      setEvaluationMode(res.data.evaluationMode || res.data.feedback?.evaluationMode || "heuristic");

      if (res.data.completed) {
        setPendingCompletion(res.data.summary);
      } else {
        setPendingNext(res.data.nextQuestion);
      }
    } catch (error) {
      const status = error.response?.status;
      if (status === 409 || status === 400) {
        toast.error(error.response?.data?.message || "Syncing latest question state...");
        await loadSessionFromServer();
      } else {
        toast.error(
          error.response?.data?.message || "Could not submit your solution. Please try again."
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingSession) {
    return <Loader text="Restoring interview session..." />;
  }

  if (loadError) {
    return (
      <main className="max-w-lg mx-auto px-4 py-14 text-center">
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6">
          <h1 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-2">
            {loadError.status === 403
              ? "Access Restricted"
              : loadError.status === 404
                ? "Interview Not Found"
                : "Unable to Load Session"}
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-5">{loadError.message}</p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={retrySessionLoad}
              className="rounded-lg border border-gray-200 dark:border-gray-700 px-4 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700"
            >
              Retry
            </button>
            <Link
              to="/history"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Go to History
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (!question) {
    return <Loader text="Loading question..." />;
  }

  const showingSimulated = Boolean(feedback?.isSimulated);
  const providerLabel = {
    gemini: "Gemini",
    openai: "OpenAI",
    simulation: "Local simulation",
    mixed: "Mixed providers",
  }[provider] || "Local simulation";

  if (interactionMode === "coding") {
    return (
      <Suspense fallback={<Loader text="Loading coding workspace..." />}>
        <CodingWorkspace
          key={question.id}
          question={question}
          totalQuestions={totalQuestions}
          secondsElapsed={secondsElapsed}
          submitting={submitting}
          feedback={feedback}
          pendingCompletion={pendingCompletion}
          onSubmit={handleSubmitCodingSolution}
          onAdvance={advanceStep}
        />
      </Suspense>
    );
  }

  return (
    <main className="max-w-2xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-4 text-sm text-gray-500 dark:text-gray-400">
        <ProgressBar current={question.order} total={totalQuestions} />
        <div className="flex items-center gap-1 ml-4 whitespace-nowrap" aria-label="Elapsed time">
          <Timer size={16} aria-hidden="true" /> {formatTime(secondsElapsed)}
        </div>
      </div>

      <section className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 mb-4">
        <div className="flex items-center justify-between gap-2 mb-2">
          <p className="text-xs text-indigo-500 font-medium">
            {isSimulated ? "Simulated Interviewer" : `${providerLabel} Interviewer`}
          </p>
          {isSimulated && (
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
              {evaluationMode === "mixed" ? "Mixed AI / simulated" : "Simulated Mode"}
            </span>
          )}
        </div>
        <h1 className="text-gray-800 dark:text-gray-100 text-lg font-medium">{question.text}</h1>
        {question.focusArea && (
          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            Focus: {question.focusArea}
          </p>
        )}
      </section>

      {feedback ? (
        <section
          aria-live="polite"
          className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6"
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">
              {showingSimulated
                ? "Simulated Feedback (Heuristic Estimate)"
                : "Evaluation Feedback"}
            </h2>
            <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400">
              {feedback.score}/10
            </span>
          </div>

          {showingSimulated && (
            <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 rounded-lg px-3 py-2 mb-3">
              Simulated estimate based on written response length and structure — not live AI technical grading or vocal analysis.
            </p>
          )}

          {showingSimulated ? (
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-4">
              Heuristic response-structure score: {feedback.score}/10. No competency or technical-correctness measurement is made.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-gray-600 dark:text-gray-300 mb-4">
              {Object.entries(feedback.competencyScores || {}).map(([label, score]) => (
                <p key={label}>
                  {label.replace(/([A-Z])/g, " $1").replace(/^./, (letter) => letter.toUpperCase())}: {score}/10
                </p>
              ))}
            </div>
          )}

          {feedback.behavioralScores && (
            <div className="mb-4 border-t border-gray-100 dark:border-gray-700 pt-3">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5">
                Behavioral STAR rubric
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs text-gray-600 dark:text-gray-300">
                {Object.entries(feedback.behavioralScores).map(([label, score]) => (
                  <p key={label}>{label[0].toUpperCase() + label.slice(1)}: {score}/10</p>
                ))}
              </div>
            </div>
          )}

          {Array.isArray(feedback.strengths) && feedback.strengths.length > 0 && (
            <div className="mb-3">
              <p className="text-xs font-medium text-green-600 mb-1">Strengths</p>
              <ul className="list-disc list-inside space-y-1 text-xs text-gray-600 dark:text-gray-300">
                {feedback.strengths.map((item, index) => <li key={index}>{item}</li>)}
              </ul>
            </div>
          )}
          {Array.isArray(feedback.weaknesses) && feedback.weaknesses.length > 0 && (
            <div className="mb-3">
              <p className="text-xs font-medium text-amber-600 mb-1">Areas to improve</p>
              <ul className="list-disc list-inside space-y-1 text-xs text-gray-600 dark:text-gray-300">
                {feedback.weaknesses.map((item, index) => <li key={index}>{item}</li>)}
              </ul>
            </div>
          )}
          {feedback.personalizedModelAnswer && (
            <div className="mb-4 rounded-lg bg-indigo-50 dark:bg-indigo-950/30 p-3">
              <p className="text-xs font-medium text-indigo-700 dark:text-indigo-300 mb-1">
                Personalized model answer
              </p>
              <p className="text-xs text-gray-700 dark:text-gray-300">
                {feedback.personalizedModelAnswer}
              </p>
            </div>
          )}

          {Array.isArray(feedback.tips) && feedback.tips.length > 0 && (
            <div className="mb-4 border-t border-gray-100 dark:border-gray-700 pt-3">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5">
                Improvement Tips
              </p>
              <ul className="list-disc list-inside space-y-1 text-xs text-gray-600 dark:text-gray-300">
                {feedback.tips.map((tip, index) => (
                  <li key={index}>{tip}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={advanceStep}
              className="inline-flex items-center gap-1.5 bg-gradient-to-r from-indigo-500 to-blue-500 text-white px-5 py-2 rounded-lg text-sm font-medium hover:opacity-90 transition"
            >
              {pendingCompletion ? "View Final Summary" : "Next Question"}
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </section>
      ) : (
        <section className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6">
          <label htmlFor="interview-answer" className="sr-only">
            Your answer
          </label>
          <textarea
            id="interview-answer"
            value={answerText}
            onChange={(e) => setAnswerText(e.target.value)}
            rows={5}
            maxLength={4000}
            placeholder="Type your answer here..."
            className="w-full border border-gray-200 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 rounded-lg p-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
          />

          <div className="flex flex-wrap items-center justify-between gap-3 mt-3">
            <button
              type="button"
              onClick={handleSubmitAnswer}
              disabled={submitting}
              className="bg-gradient-to-r from-indigo-500 to-blue-500 text-white px-5 py-2 rounded-lg text-sm font-medium hover:opacity-90 transition disabled:opacity-50"
            >
              {submitting ? "Evaluating..." : "Submit Answer"}
            </button>
          </div>
        </section>
      )}

      {interactionMode === "voice" && !feedback && (
        <VoiceControls
          question={question}
          autoSpeakQuestions={autoSpeakQuestions}
          recognitionSupported={recognitionSupported}
          isListening={isListening}
          onStartListening={startListening}
          onStopListening={stopListening}
          interimTranscript={interimTranscript}
          speechError={speechError}
          processing={submitting}
        />
      )}
    </main>
  );
}

export default InterviewSession;
