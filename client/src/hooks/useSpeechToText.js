import { useState, useRef, useEffect, useCallback } from "react";
import { detectVoiceCapabilities } from "../utils/voiceCapabilities";

const speechErrorMessage = (code) => {
  if (code === "not-allowed" || code === "service-not-allowed") {
    return "Microphone access was denied. Allow access in your browser or type your answer.";
  }
  if (code === "network") {
    return "Speech recognition needs a network connection. You can type your answer instead.";
  }
  if (code === "no-speech") {
    return "No speech was detected. Try again or type your answer.";
  }
  return "Voice input stopped unexpectedly. You can try again or type your answer.";
};

const useSpeechToText = () => {
  const [isListening, setIsListening] = useState(false);
  const [lastSegment, setLastSegment] = useState(null);
  const [interimTranscript, setInterimTranscript] = useState("");
  const [error, setError] = useState("");
  const recognitionRef = useRef(null);
  const segmentIdRef = useRef(0);
  const mountedRef = useRef(true);
  const { recognition: isSupported } = detectVoiceCapabilities();

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      if (recognition) {
        recognition.onresult = null;
        recognition.onend = null;
        recognition.onerror = null;
        try {
          recognition.abort();
        } catch {
          // Recognition can already be inactive during route cleanup.
        }
      }
    };
  }, []);

  const startListening = useCallback(() => {
    if (!isSupported || recognitionRef.current) return false;

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";
      recognition.onresult = (event) => {
        let finalText = "";
        let interimText = "";
        for (let index = event.resultIndex; index < event.results.length; index += 1) {
          const result = event.results[index];
          const transcript = result?.[0]?.transcript?.trim();
          if (!transcript) continue;
          if (result.isFinal) {
            finalText = finalText ? `${finalText} ${transcript}` : transcript;
          } else {
            interimText = interimText ? `${interimText} ${transcript}` : transcript;
          }
        }
        if (finalText && mountedRef.current) {
          segmentIdRef.current += 1;
          setLastSegment({ id: segmentIdRef.current, text: finalText });
        }
        if (mountedRef.current) setInterimTranscript(interimText);
      };
      recognition.onend = () => {
        recognitionRef.current = null;
        if (mountedRef.current) {
          setIsListening(false);
          setInterimTranscript("");
        }
      };
      recognition.onerror = (event) => {
        recognitionRef.current = null;
        if (mountedRef.current) {
          setIsListening(false);
          setInterimTranscript("");
          if (event.error !== "aborted") setError(speechErrorMessage(event.error));
        }
      };

      recognitionRef.current = recognition;
      setError("");
      setInterimTranscript("");
      recognition.start();
      setIsListening(true);
      return true;
    } catch (startError) {
      recognitionRef.current = null;
      setIsListening(false);
      setError(
        startError?.name === "NotAllowedError"
          ? speechErrorMessage("not-allowed")
          : "Could not start voice input. Check microphone permissions or type your answer."
      );
      return false;
    }
  }, [isSupported]);

  const stopListening = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    try {
      recognition.stop();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
    }
  }, []);

  const resetTranscript = useCallback(() => {
    setLastSegment(null);
    setInterimTranscript("");
    setError("");
  }, []);

  return {
    isSupported,
    isListening,
    lastSegment,
    interimTranscript,
    error,
    startListening,
    stopListening,
    resetTranscript,
  };
};

export default useSpeechToText;
