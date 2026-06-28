// hooks/useSpeechToText.js
// Wraps the browser's built-in SpeechRecognition API so users can
// speak their answer instead of typing it. This works in Chrome/Edge;
// not all browsers support it, so we check for that.

import { useState, useRef } from "react";

const useSpeechToText = () => {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const recognitionRef = useRef(null);

  const isSupported = "webkitSpeechRecognition" in window || "SpeechRecognition" in window;

  const startListening = () => {
    if (!isSupported) return;

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = "en-US";

    recognition.onresult = (event) => {
      const text = event.results[0][0].transcript;
      setTranscript((prev) => (prev ? `${prev} ${text}` : text));
    };

    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  const stopListening = () => {
    recognitionRef.current?.stop();
    setIsListening(false);
  };

  const resetTranscript = () => setTranscript("");

  return { isSupported, isListening, transcript, startListening, stopListening, resetTranscript };
};

export default useSpeechToText;
