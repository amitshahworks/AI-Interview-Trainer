import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import api from "../services/api";
import InterviewSummary from "./InterviewSummary";

vi.mock("../services/api", () => ({
  default: {
    get: vi.fn(),
  },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("interview summary recovery", () => {
  it("loads a completed summary when opened directly by URL", async () => {
    api.get.mockResolvedValue({
      data: {
        interview: {
          status: "completed",
          overallScore: 5.5,
          strengths: [],
          weaknesses: [],
          topicsToLearn: [],
          nextSteps: [],
          strongestSkills: [],
          learningPriorities: [],
          practiceTopics: [],
          competencyBreakdown: {},
          skillAlignment: null,
          aiProvider: "simulation",
          providersUsed: ["simulation"],
          evaluationMode: "heuristic",
          isSimulated: true,
        },
      },
    });

    render(
      <MemoryRouter initialEntries={["/interview/summary/interview-id"]}>
        <Routes>
          <Route path="/interview/summary/:id" element={<InterviewSummary />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByRole("heading", { name: "Interview Complete!" })).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith("/interview/interview-id");
  });
});
