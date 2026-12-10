// pages/InterviewSession.jsx
// This is where the actual interview happens: AI asks a question,
// the user answers (typed or spoken), we show feedback, then move on.

import { useState, useEffect } from "react";
import { useParams, useLocation, useNavigate } from "react-router-dom";
import { Mic, Square, Timer } from "lucide-react";
import toast from "react-hot-toast";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import ProgressBar from "../components/ProgressBar";
import Loader from "../components/Loader";
import useSpeechToText from "../hooks/useSpeechToText";

function InterviewSession() {
  const { id: interviewId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();

  // the setup page passes the first question via navigation state
  const [question, setQuestion] = useState(location.state?.question || null);
  const totalQuestions = location.state?.totalQuestions || 5;
  const isSimulated = Boolean(location.state?.isSimulated || user?.isDemo);

  const [answerText, setAnswerText] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [secondsElapsed, setSecondsElapsed] = useState(0);

  const { isSupported, isListening, transcript, startListening, stopListening, resetTranscript } =
    useSpeechToText();

  // simple timer that counts up for the whole session
  useEffect(() => {
    const interval = setInterval(() => setSecondsElapsed((s) => s + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  // whenever speech-to-text produces a transcript, drop it into the textbox
  useEffect(() => {
    if (transcript) setAnswerText(transcript);
  }, [transcript]);

  const formatTime = (totalSeconds) => {
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const handleSubmitAnswer = async () => {
    if (!answerText.trim()) {
      toast.error("Please type or speak an answer first");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post("/interview/answer", {
        interviewId,
        questionId: question.id,
        answerText,
      });

      setFeedback(res.data.feedback);

      if (res.data.completed) {
        // small delay so the user can see their last feedback before redirecting
        setTimeout(() => {
          navigate(`/interview/summary/${interviewId}`, { state: { summary: res.data.summary } });
        }, 1800);
      } else {
        // wait a moment, then move to the next question
        setTimeout(() => {
          setQuestion(res.data.nextQuestion);
          setAnswerText("");
          setFeedback(null);
          resetTranscript();
        }, 1800);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not submit your answer. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!question) {
    return <Loader text="Loading question..." />;
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-4 text-sm text-gray-500 dark:text-gray-400">
        <ProgressBar current={question.order} total={totalQuestions} />
        <div className="flex items-center gap-1 ml-4 whitespace-nowrap">
          <Timer size={16} /> {formatTime(secondsElapsed)}
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 mb-4">
        <div className="flex items-center justify-between gap-2 mb-2">
          <p className="text-xs text-indigo-500 font-medium">
            {isSimulated ? "Simulated Interviewer" : "AI Interviewer"}
          </p>
          {isSimulated && (
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
              Simulated Demo Mode
            </span>
          )}
        </div>
        <p className="text-gray-800 dark:text-gray-100 text-lg">{question.text}</p>
      </div>

      {feedback ? (
        // show feedback briefly before auto-advancing
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 animate-pulse">
          <div className="flex items-center justify-between gap-2 mb-2">
            <p className="text-sm font-medium text-indigo-600">
              {feedback.isSimulated || isSimulated
                ? "Simulated Demo Feedback"
                : "Feedback on that answer"}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 text-sm text-gray-600 dark:text-gray-300 mb-2">
            <p>Communication: {feedback.communication}/10</p>
            <p>Confidence: {feedback.confidence}/10</p>
            <p>Technical Accuracy: {feedback.technicalAccuracy}/10</p>
            <p>Grammar: {feedback.grammar}/10</p>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Score: <span className="font-semibold">{feedback.score}/10</span>
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6">
          <textarea
            value={answerText}
            onChange={(e) => setAnswerText(e.target.value)}
            rows={5}
            placeholder="Type your answer here..."
            className="w-full border border-gray-200 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 rounded-lg p-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
          />

          <div className="flex items-center justify-between mt-3">
            {isSupported ? (
              <button
                type="button"
                onClick={isListening ? stopListening : startListening}
                className={`flex items-center gap-2 text-sm px-3 py-1.5 rounded-lg border ${
                  isListening
                    ? "border-red-300 text-red-500"
                    : "border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300"
                }`}
              >
                {isListening ? <Square size={14} /> : <Mic size={14} />}
                {isListening ? "Stop" : "Speak Answer"}
              </button>
            ) : (
              <span className="text-xs text-gray-400">Voice input not supported in this browser</span>
            )}

            <button
              onClick={handleSubmitAnswer}
              disabled={submitting}
              className="bg-gradient-to-r from-indigo-500 to-blue-500 text-white px-5 py-2 rounded-lg text-sm font-medium hover:opacity-90 transition disabled:opacity-50"
            >
              {submitting ? "Evaluating..." : "Submit Answer"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default InterviewSession;
