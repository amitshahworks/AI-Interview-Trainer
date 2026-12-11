export function appendFinalTranscript(currentText, finalText) {
  const addition = String(finalText || "").trim();
  if (!addition) return currentText;
  const existing = String(currentText || "").trimEnd();
  return existing ? `${existing} ${addition}` : addition;
}
