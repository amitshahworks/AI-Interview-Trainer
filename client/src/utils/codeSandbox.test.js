import { describe, expect, it, vi } from "vitest";
import {
  isBrowserExecutionSupported,
  MAX_SOURCE_LENGTH,
  runPracticeCode,
  validatePracticeSubmission,
} from "./codeSandbox";

const validSubmission = {
  source: "function solve(value) { return value; }",
  functionName: "solve",
  practiceTests: [{ input: [1], expected: 1 }],
};

describe("isolated coding practice capability checks", () => {
  it("requires a sandboxed iframe, workers, and blob URL support", () => {
    const supportedBrowser = {
      document: { createElement: () => ({ sandbox: "" }) },
      Blob: function Blob() {},
      Worker: function Worker() {},
      URL: { createObjectURL: vi.fn() },
      addEventListener: vi.fn(),
    };
    expect(isBrowserExecutionSupported(supportedBrowser)).toBe(true);

    expect(isBrowserExecutionSupported({ ...supportedBrowser, Worker: undefined })).toBe(false);
    expect(
      isBrowserExecutionSupported({
        ...supportedBrowser,
        document: { createElement: () => ({}) },
      })
    ).toBe(false);
  });

  it("rejects empty, oversized, malformed and unbounded practice inputs", () => {
    expect(() => validatePracticeSubmission(validSubmission)).not.toThrow();
    expect(() =>
      validatePracticeSubmission({ ...validSubmission, source: "x".repeat(MAX_SOURCE_LENGTH + 1) })
    ).toThrow(/characters or fewer/);
    expect(() =>
      validatePracticeSubmission({ ...validSubmission, functionName: "solve(); self.postMessage" })
    ).toThrow(/invalid function signature/);
    expect(() =>
      validatePracticeSubmission({ ...validSubmission, practiceTests: [] })
    ).toThrow(/visible test cases/);
    expect(() =>
      validatePracticeSubmission({
        ...validSubmission,
        practiceTests: [{ input: "not-an-argument-array" }],
      })
    ).toThrow(/input array/);
  });

  it("disables execution rather than falling back to the application context", async () => {
    const result = await runPracticeCode(validSubmission);
    expect(result.status).toBe("unsupported");
    expect(result.message).toMatch(/code-review-only mode/i);
  });
});
