import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { StrictMode } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import api from "../services/api";
import { AuthProvider } from "../context/AuthContext";
import Login from "./Login";

vi.mock("../services/api", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
});

describe("portfolio demo login", () => {
  it("automatically starts one isolated demo session for ?demo=true, including in StrictMode", async () => {
    const demoUser = {
      _id: "demo-user",
      name: "Demo User",
      isDemo: true,
      token: "header.eyJleHAiOjk5OTk5OTk5OTl9.signature",
    };
    api.get.mockResolvedValue({ data: { allowRegistration: false } });
    api.post.mockResolvedValue({ data: demoUser });

    render(
      <StrictMode>
        <AuthProvider>
          <MemoryRouter initialEntries={["/login?demo=true"]}>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/dashboard" element={<h1>Demo dashboard</h1>} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </StrictMode>
    );

    expect(await screen.findByRole("heading", { name: "Demo dashboard" })).toBeInTheDocument();
    await waitFor(() => expect(api.post).toHaveBeenCalledOnce());
    expect(api.post).toHaveBeenCalledWith("/auth/demo");
    expect(JSON.parse(localStorage.getItem("user"))).toMatchObject({ isDemo: true });
    expect(localStorage.getItem("token")).toBe(demoUser.token);
  });
});
