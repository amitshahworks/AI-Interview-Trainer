import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import useSpeechSynthesis from "./useSpeechSynthesis";

let utterances;
let synthesis;

class MockUtterance {
  constructor(text) {
    this.text = text;
    utterances.push(this);
  }
}

beforeEach(() => {
  utterances = [];
  synthesis = {
    speaking: true,
    paused: false,
    getVoices: vi.fn(() => [{ name: "Test voice", lang: "en-US", voiceURI: "test-en" }]),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    speak: vi.fn(),
    cancel: vi.fn(),
    pause: vi.fn(() => {
      synthesis.paused = true;
    }),
    resume: vi.fn(() => {
      synthesis.paused = false;
    }),
  };
  window.speechSynthesis = synthesis;
  window.SpeechSynthesisUtterance = MockUtterance;
});

afterEach(() => {
  cleanup();
  delete window.speechSynthesis;
  delete window.SpeechSynthesisUtterance;
});

describe("speech synthesis controls", () => {
  it("speaks with the selected voice and bounded speed, and supports pause/resume/stop", () => {
    const { result } = renderHook(() => useSpeechSynthesis());

    act(() => {
      result.current.setSelectedVoiceURI("test-en");
      result.current.setRate(2);
    });
    act(() => result.current.speak("Question"));

    expect(synthesis.speak).toHaveBeenCalledOnce();
    expect(utterances[0].text).toBe("Question");
    expect(utterances[0].voice.voiceURI).toBe("test-en");
    expect(utterances[0].rate).toBe(1.5);

    act(() => result.current.pause());
    expect(synthesis.pause).toHaveBeenCalledOnce();
    act(() => result.current.resume());
    expect(synthesis.resume).toHaveBeenCalledOnce();
    act(() => result.current.stop());
    expect(synthesis.cancel).toHaveBeenCalled();
  });

  it("cancels narration and removes voice listeners on unmount", () => {
    const { unmount } = renderHook(() => useSpeechSynthesis());
    const listener = synthesis.addEventListener.mock.calls[0][1];

    unmount();

    expect(synthesis.removeEventListener).toHaveBeenCalledWith("voiceschanged", listener);
    expect(synthesis.cancel).toHaveBeenCalled();
  });
});
