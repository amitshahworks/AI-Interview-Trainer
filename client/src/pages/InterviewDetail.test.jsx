import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import api from "../services/api";
import InterviewDetail from "./InterviewDetail";

vi.mock("../services/api", () => ({
  default: { get: vi.fn() },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe("printable interview report", () => {
  it("shows persisted interview evidence and opens the browser PDF print flow", async () => {
    api.get.mockResolvedValue({
      data: {
        interview: {
          _id: "interview-1",
          role: "Frontend Engineer",
          interviewType: "Technical",
          experienceLevel: "Mid",
          difficulty: "Medium",
          totalQuestions: 5,
          createdAt: "2025-03-01T10:00:00.000Z",
          updatedAt: "2025-03-02T10:00:00.000Z",
          status: "completed",
          overallScore: 7.5,
          interactionMode: "voice",
          personalizationMode: "job-description",
          aiProvider: "simulation",
          evaluationMode: "heuristic",
          isSimulated: true,
          competencyBreakdown: { technicalAccuracy: 7 },
          strengths: ["Explained a clear approach"],
          weaknesses: ["Add a measurable result"],
          topicsToLearn: ["API design"],
          nextSteps: ["Practice one system design example"],
          strongestSkills: ["Problem solving"],
          learningPriorities: ["Communication"],
          skillAlignment: null,
        },
        details: [{
          question: { _id: "question-1", order: 1, text: "How would you design a resilient API?" },
          answer: { text: "I would use clear timeouts and retries." },
          feedback: {
            score: 7.5,
            isSimulated: true,
            competencyScores: { technicalAccuracy: 7 },
            behavioralScores: null,
            tips: ["Discuss retry limits."],
          },
        }],
      },
    });
    const printSpy = vi.fn();
    Object.defineProperty(window, "print", { configurable: true, value: printSpy });

    render(
      <MemoryRouter initialEntries={["/interview/interview-1"]}>
        <Routes>
          <Route path="/interview/:id" element={<InterviewDetail />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText("How would you design a resilient API?")).toBeInTheDocument();
    expect(screen.getByText("I would use clear timeouts and retries.")).toBeInTheDocument();
    expect(screen.getByText("Simulated Practice Session")).toBeInTheDocument();
    expect(screen.getByText(/Personalization: job description/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save report as PDF" }));
    expect(printSpy).toHaveBeenCalledOnce();
  });
});
