import { useCallback, useEffect, useRef, useState } from "react";
import { detectVoiceCapabilities } from "../utils/voiceCapabilities";

const useSpeechSynthesis = () => {
  const { synthesis: isSupported } = detectVoiceCapabilities();
  const [voices, setVoices] = useState([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState("");
  const [rate, setRate] = useState(1);
  const [status, setStatus] = useState("idle");
  const mountedRef = useRef(true);
  const utteranceRef = useRef(null);

  useEffect(() => {
    mountedRef.current = true;
    if (!isSupported) return undefined;

    const synthesis = window.speechSynthesis;
    const updateVoices = () => {
      if (mountedRef.current) setVoices(synthesis.getVoices());
    };
    updateVoices();
    synthesis.addEventListener?.("voiceschanged", updateVoices);

    return () => {
      mountedRef.current = false;
      synthesis.removeEventListener?.("voiceschanged", updateVoices);
      synthesis.cancel();
      utteranceRef.current = null;
    };
  }, [isSupported]);

  const speak = useCallback(
    (text) => {
      if (!isSupported || !String(text || "").trim()) return false;
      const synthesis = window.speechSynthesis;
      try {
        synthesis.cancel();
        const utterance = new window.SpeechSynthesisUtterance(text);
        const selectedVoice = voices.find((voice) => voice.voiceURI === selectedVoiceURI);
        if (selectedVoice) utterance.voice = selectedVoice;
        utterance.rate = Math.min(1.5, Math.max(0.75, Number(rate) || 1));
        utterance.onstart = () => mountedRef.current && setStatus("speaking");
        utterance.onend = () => {
          utteranceRef.current = null;
          if (mountedRef.current) setStatus("idle");
        };
        utterance.onerror = () => {
          utteranceRef.current = null;
          if (mountedRef.current) setStatus("idle");
        };
        utteranceRef.current = utterance;
        setStatus("speaking");
        synthesis.speak(utterance);
        return true;
      } catch {
        utteranceRef.current = null;
        setStatus("idle");
        return false;
      }
    },
    [isSupported, rate, selectedVoiceURI, voices]
  );

  const pause = useCallback(() => {
    if (!isSupported || !window.speechSynthesis.speaking) return;
    window.speechSynthesis.pause();
    setStatus("paused");
  }, [isSupported]);

  const resume = useCallback(() => {
    if (!isSupported || !window.speechSynthesis.paused) return;
    window.speechSynthesis.resume();
    setStatus("speaking");
  }, [isSupported]);

  const stop = useCallback(() => {
    if (isSupported) window.speechSynthesis.cancel();
    utteranceRef.current = null;
    setStatus("idle");
  }, [isSupported]);

  return {
    isSupported,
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
  };
};

export default useSpeechSynthesis;
