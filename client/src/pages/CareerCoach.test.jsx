import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter } from "react-router-dom";
import api from "../services/api";
import CareerCoach from "./CareerCoach";

vi.mock("../services/api", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
  },
}));

vi.mock("react-hot-toast", () => ({
  default: { success: vi.fn(), error: vi.fn() },
}));

const makePlan = () => ({
  targetRole: "Frontend Engineer",
  personalizationStatus: "starter",
  evidence: { scoredInterviewCount: 0 },
  skillGaps: [],
  learningPriorities: ["Complete a scored interview to identify evidence-based skill priorities."],
  sevenDayPlan: [{
    day: 1,
    focus: "Practice",
    activity: "Review frontend fundamentals.",
    durationMinutes: 25,
  }],
  thirtyDayRoadmap: [],
  technicalTopics: ["Frontend fundamentals"],
  behavioralTopics: ["STAR storytelling"],
  codingExercises: [],
  nextInterviewRecommendations: ["Start a frontend interview."],
  tasks: [{ _id: "task-1", day: 1, title: "Review frontend fundamentals.", completedAt: null }],
  evaluationMode: "heuristic",
  provider: "simulation",
  updatedAt: "2025-03-01T00:00:00.000Z",
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("career coach", () => {
  it("uses a deterministic local plan without offering enhanced AI when unavailable", async () => {
    api.get.mockResolvedValue({ data: { plan: makePlan(), enhancedAvailable: false } });
    render(<MemoryRouter><CareerCoach /></MemoryRouter>);

    expect(await screen.findByText("Local deterministic plan")).toBeInTheDocument();
    expect(screen.getByText(/Starter recommendations only/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Generate with AI/ })).not.toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith("/career-coach");
    expect(api.post).not.toHaveBeenCalled();
  });

  it("persists learning-task progress and reflects the saved completion", async () => {
    api.get.mockResolvedValue({ data: { plan: makePlan(), enhancedAvailable: false } });
    api.put.mockResolvedValue({
      data: { task: { _id: "task-1", day: 1, title: "Review frontend fundamentals.", completedAt: "2025-03-01T00:00:00.000Z" } },
    });
    render(<MemoryRouter><CareerCoach /></MemoryRouter>);

    const completeButton = await screen.findByRole("button", { name: "Mark complete: day 1" });
    fireEvent.click(completeButton);

    expect(api.put).toHaveBeenCalledWith("/career-coach/tasks/task-1", { completed: true });
    expect(await screen.findByRole("button", { name: "Mark incomplete: day 1" })).toBeInTheDocument();
    expect(screen.getByText("100%")).toBeInTheDocument();
  });
});
