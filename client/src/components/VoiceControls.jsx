import { useEffect, useRef } from "react";
import { Mic, Pause, Play, RotateCcw, Square, Volume2 } from "lucide-react";
import useSpeechSynthesis from "../hooks/useSpeechSynthesis";

function VoiceControls({
  question,
  autoSpeakQuestions,
  recognitionSupported,
  isListening,
  onStartListening,
  onStopListening,
  interimTranscript,
  speechError,
  processing,
}) {
  const {
    isSupported: synthesisSupported,
    voices,
    selectedVoiceURI,
    setSelectedVoiceURI,
    rate,
    setRate,
    status,
    speak,
    pause,
    resume,
    stop,
  } = useSpeechSynthesis();
  const autoSpokenQuestionRef = useRef(null);

  useEffect(() => {
    if (
      autoSpeakQuestions &&
      question?.id &&
      autoSpokenQuestionRef.current !== question.id &&
      synthesisSupported
    ) {
      autoSpokenQuestionRef.current = question.id;
      speak(question.text);
    }
  }, [autoSpeakQuestions, question?.id, question?.text, speak, synthesisSupported]);

  useEffect(() => {
    if (processing) stop();
  }, [processing, stop]);

  const toggleListening = () => {
    if (isListening) {
      onStopListening();
      return;
    }
    stop();
    onStartListening();
  };

  return (
    <section
      aria-label="Voice interviewer controls"
      className="mb-4 rounded-xl border border-indigo-100 bg-indigo-50/60 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/20"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-medium text-indigo-800 dark:text-indigo-200">
          <Volume2 size={16} aria-hidden="true" />
          Voice interviewer
        </div>
        <span className="text-xs text-gray-600 dark:text-gray-300" aria-live="polite">
          {processing
            ? "Processing answer…"
            : isListening
              ? "Listening"
              : status === "speaking"
                ? "Speaking"
                : status === "paused"
                  ? "Narration paused"
                  : "Ready"}
        </span>
      </div>

      <p className="mt-2 text-xs text-gray-600 dark:text-gray-300">
        Speech recognition may use your browser vendor’s service and may require an internet connection.
        No raw microphone recording is stored. Voice controls never submit answers automatically.
      </p>

      <div className="mt-3 flex flex-wrap items-end gap-3">
        {synthesisSupported ? (
          <>
            <button
              type="button"
              onClick={() => speak(question?.text)}
              disabled={!question?.text || processing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 px-3 py-2 text-xs text-indigo-800 hover:bg-white disabled:opacity-50 dark:border-indigo-800 dark:text-indigo-200 dark:hover:bg-gray-800"
            >
              <RotateCcw size={14} aria-hidden="true" />
              Replay question
            </button>
            {status === "speaking" ? (
              <button
                type="button"
                onClick={pause}
                aria-label="Pause narration"
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 px-3 py-2 text-xs text-indigo-800 hover:bg-white dark:border-indigo-800 dark:text-indigo-200 dark:hover:bg-gray-800"
              >
                <Pause size={14} aria-hidden="true" />
                Pause
              </button>
            ) : status === "paused" ? (
              <button
                type="button"
                onClick={resume}
                aria-label="Resume narration"
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 px-3 py-2 text-xs text-indigo-800 hover:bg-white dark:border-indigo-800 dark:text-indigo-200 dark:hover:bg-gray-800"
              >
                <Play size={14} aria-hidden="true" />
                Resume
              </button>
            ) : null}
            <button
              type="button"
              onClick={stop}
              disabled={status === "idle"}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 px-3 py-2 text-xs text-indigo-800 hover:bg-white disabled:opacity-50 dark:border-indigo-800 dark:text-indigo-200 dark:hover:bg-gray-800"
            >
              <Square size={13} aria-hidden="true" />
              Stop narration
            </button>
            <label className="text-xs text-gray-600 dark:text-gray-300">
              Voice
              <select
                value={selectedVoiceURI}
                onChange={(event) => setSelectedVoiceURI(event.target.value)}
                className="ml-2 rounded-md border border-indigo-200 bg-white px-2 py-1.5 text-xs dark:border-indigo-800 dark:bg-gray-900"
              >
                <option value="">System default</option>
                {voices.map((voice) => (
                  <option key={voice.voiceURI} value={voice.voiceURI}>
                    {voice.name} ({voice.lang})
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300">
              Speech speed {Number(rate).toFixed(2)}×
              <input
                type="range"
                min="0.75"
                max="1.5"
                step="0.05"
                value={rate}
                onChange={(event) => setRate(Number(event.target.value))}
                aria-label="Speech speed"
              />
            </label>
          </>
        ) : (
          <p className="text-xs text-amber-700 dark:text-amber-300">
            Question narration is not supported in this browser. You can continue using the text interview.
          </p>
        )}

        {recognitionSupported ? (
          <>
            <button
              type="button"
              onClick={toggleListening}
              disabled={processing || (!isListening && status === "speaking")}
              aria-label={isListening ? "Stop microphone" : "Start microphone"}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium ${
                isListening
                  ? "bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300"
                  : "bg-indigo-600 text-white hover:bg-indigo-700"
              } disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {isListening ? <Square size={14} aria-hidden="true" /> : <Mic size={14} aria-hidden="true" />}
              {isListening ? "Stop microphone" : "Start microphone"}
            </button>
            {!isListening && (
              <span className="text-xs text-gray-500 dark:text-gray-400">
                Microphone starts only when you activate it.
              </span>
            )}
          </>
        ) : (
          <span className="text-xs text-amber-700 dark:text-amber-300">
            Speech recognition is not supported in this browser. Type or edit your answer below.
          </span>
        )}
      </div>

      {interimTranscript && (
        <p className="mt-3 text-xs italic text-gray-500 dark:text-gray-400" aria-live="polite">
          Hearing: {interimTranscript}
        </p>
      )}
      {speechError && (
        <p className="mt-3 text-xs text-red-700 dark:text-red-300" role="alert">
          {speechError}
        </p>
      )}
    </section>
  );
}

export default VoiceControls;
