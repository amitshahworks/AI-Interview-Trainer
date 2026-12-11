import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import useSpeechToText from "./useSpeechToText";
import { detectVoiceCapabilities } from "../utils/voiceCapabilities";
import { appendFinalTranscript } from "../utils/transcript";

let recognitionInstance;

class MockSpeechRecognition {
  constructor() {
    recognitionInstance = this;
    this.start = vi.fn(() => {
      if (MockSpeechRecognition.startError) throw MockSpeechRecognition.startError;
    });
    this.stop = vi.fn();
    this.abort = vi.fn();
  }
}

beforeEach(() => {
  MockSpeechRecognition.startError = null;
  recognitionInstance = null;
  window.SpeechRecognition = MockSpeechRecognition;
});

afterEach(() => {
  cleanup();
  delete window.SpeechRecognition;
  delete window.webkitSpeechRecognition;
});

describe("voice capabilities and speech recognition", () => {
  it("detects available browser speech APIs and provides an unsupported fallback", () => {
    expect(detectVoiceCapabilities({})).toEqual({ recognition: false, synthesis: false });
    expect(detectVoiceCapabilities({ SpeechRecognition: MockSpeechRecognition }).recognition).toBe(true);
    expect(
      detectVoiceCapabilities({
        speechSynthesis: { speak: vi.fn() },
        SpeechSynthesisUtterance: function Utterance() {},
      }).synthesis
    ).toBe(true);
  });

  it("shows interim speech and emits only final transcript segments", () => {
    const { result } = renderHook(() => useSpeechToText());

    act(() => result.current.startListening());
    expect(recognitionInstance.continuous).toBe(true);
    expect(recognitionInstance.interimResults).toBe(true);

    act(() => {
      recognitionInstance.onresult({
        resultIndex: 0,
        results: [{ isFinal: false, 0: { transcript: "working answer" } }],
      });
    });
    expect(result.current.interimTranscript).toBe("working answer");
    expect(result.current.lastSegment).toBeNull();

    act(() => {
      recognitionInstance.onresult({
        resultIndex: 0,
        results: [{ isFinal: true, 0: { transcript: "final answer" } }],
      });
    });
    expect(result.current.lastSegment.text).toBe("final answer");
    expect(result.current.interimTranscript).toBe("");
  });

  it("reports microphone permission rejection and keeps typed text intact when appending speech", () => {
    MockSpeechRecognition.startError = Object.assign(new Error("denied"), {
      name: "NotAllowedError",
    });
    const { result } = renderHook(() => useSpeechToText());

    act(() => result.current.startListening());
    expect(result.current.error).toMatch(/Microphone access was denied/);
    expect(appendFinalTranscript("Manually typed answer", "dictated addition")).toBe(
      "Manually typed answer dictated addition"
    );
    expect(appendFinalTranscript("Keep this", "  ")).toBe("Keep this");
  });

  it("aborts recognition when the interview session unmounts", () => {
    const { result, unmount } = renderHook(() => useSpeechToText());
    act(() => result.current.startListening());
    const recognition = recognitionInstance;

    unmount();

    expect(recognition.abort).toHaveBeenCalledOnce();
    expect(recognition.onresult).toBeNull();
  });
});
