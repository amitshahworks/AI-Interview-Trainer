import { useState, useRef, useEffect, useCallback } from "react";

const useSpeechToText = () => {
  const [isListening, setIsListening] = useState(false);
  const [lastSegment, setLastSegment] = useState(null);
  const recognitionRef = useRef(null);
  const segmentIdRef = useRef(0);

  const isSupported =
    typeof window !== "undefined" &&
    ("webkitSpeechRecognition" in window || "SpeechRecognition" in window);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort?.();
      } catch {
        // Ignore cleanup errors when recognition is inactive
      }
    };
  }, []);

  const startListening = useCallback(() => {
    if (!isSupported || isListening) return;

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = "en-US";

    recognition.onresult = (event) => {
      let appended = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        if (event.results[i]?.isFinal) {
          const piece = event.results[i][0]?.transcript?.trim();
          if (piece) {
            appended = appended ? `${appended} ${piece}` : piece;
          }
        }
      }
      if (appended) {
        segmentIdRef.current += 1;
        setLastSegment({ id: segmentIdRef.current, text: appended });
      }
    };

    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  }, [isSupported, isListening]);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop?.();
    } catch {
      // Ignore stop errors if already stopped
    }
    setIsListening(false);
  }, []);

  const resetTranscript = useCallback(() => {
    setLastSegment(null);
  }, []);

  return {
    isSupported,
    isListening,
    lastSegment,
    startListening,
    stopListening,
    resetTranscript,
  };
};

export default useSpeechToText;
