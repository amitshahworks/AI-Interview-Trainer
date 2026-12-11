export function detectVoiceCapabilities(target) {
  const browser = target || (typeof window !== "undefined" ? window : null);
  if (!browser) {
    return { recognition: false, synthesis: false };
  }

  return {
    recognition: Boolean(
      typeof browser.SpeechRecognition === "function" ||
        typeof browser.webkitSpeechRecognition === "function"
    ),
    synthesis: Boolean(
      browser.speechSynthesis &&
        typeof browser.speechSynthesis.speak === "function" &&
        typeof browser.SpeechSynthesisUtterance === "function"
    ),
  };
}
