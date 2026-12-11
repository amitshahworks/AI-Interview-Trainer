import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "../context/AuthContext";
import api from "../services/api";
import InterviewSession from "./InterviewSession";

vi.mock("../services/api", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

beforeEach(() => {
  localStorage.clear();
  api.get.mockResolvedValue({
    data: {
      interview: { status: "in-progress" },
      totalQuestions: 5,
      isSimulated: true,
      currentQuestion: {
        id: "current-question",
        text: "Recovered question from the server",
        order: 2,
      },
    },
  });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
});

describe("interview session restoration", () => {
  it("uses persisted server state instead of stale router state", async () => {
    render(
      <AuthProvider>
        <MemoryRouter
          initialEntries={[
            {
              pathname: "/interview/session/interview-id",
              state: {
                question: {
                  id: "stale-question",
                  text: "Stale question from navigation state",
                  order: 1,
                },
              },
            },
          ]}
        >
          <Routes>
            <Route path="/interview/session/:id" element={<InterviewSession />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith("/interview/interview-id/session");
    });

    expect(
      await screen.findByRole("heading", { name: "Recovered question from the server" })
    ).toBeInTheDocument();
    expect(screen.queryByText("Stale question from navigation state")).not.toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");
    expect(screen.getByText("Simulated Interviewer")).toBeInTheDocument();
  });

  it("keeps a text fallback when browser voice APIs are unavailable", async () => {
    api.get.mockResolvedValue({
      data: {
        interview: { status: "in-progress", interactionMode: "voice", autoSpeakQuestions: true },
        totalQuestions: 5,
        isSimulated: true,
        currentQuestion: {
          id: "voice-question",
          text: "Question for the voice fallback",
          order: 1,
        },
      },
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/interview/session/interview-id"]}>
          <Routes>
            <Route path="/interview/session/:id" element={<InterviewSession />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    expect(
      await screen.findByText(/Speech recognition is not supported in this browser/)
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Your answer")).toBeInTheDocument();
    expect(screen.getByText(/Question narration is not supported in this browser/)).toBeInTheDocument();
  });
});
