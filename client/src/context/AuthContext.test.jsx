import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { AuthProvider, isTokenExpired, useAuth } from "./AuthContext";

const encode = (value) =>
  btoa(JSON.stringify(value)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");

const createToken = (expiresAt) => `header.${encode({ exp: expiresAt })}.signature`;

function AuthProbe() {
  const { user, logout } = useAuth();

  return (
    <div>
      <output>{user?.name || "signed out"}</output>
      <button type="button" onClick={logout}>
        Log out
      </button>
      <button
        type="button"
        onClick={() =>
          window.dispatchEvent(
            new CustomEvent("auth:expired", { detail: { message: "Session expired" } })
          )
        }
      >
        Expire session
      </button>
    </div>
  );
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("authentication session persistence", () => {
  it("recognizes missing, malformed, expired, and unexpired tokens", () => {
    expect(isTokenExpired(null)).toBe(true);
    expect(isTokenExpired("not-a-jwt")).toBe(true);
    expect(isTokenExpired(createToken(Math.floor(Date.now() / 1000) - 1))).toBe(true);
    expect(isTokenExpired(createToken(Math.floor(Date.now() / 1000) + 60))).toBe(false);
  });

  it("clears expired credentials instead of restoring a stale user", () => {
    localStorage.setItem("user", JSON.stringify({ name: "Amit" }));
    localStorage.setItem("token", createToken(Math.floor(Date.now() / 1000) - 1));

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    expect(screen.getByText("signed out")).toBeInTheDocument();
    expect(localStorage.getItem("user")).toBeNull();
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("restores a valid session and clears it when the API reports expiry", () => {
    localStorage.setItem("user", JSON.stringify({ name: "Amit" }));
    localStorage.setItem("token", createToken(Math.floor(Date.now() / 1000) + 60));

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    expect(screen.getByText("Amit")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Expire session" }));
    expect(screen.getByText("signed out")).toBeInTheDocument();
    expect(localStorage.getItem("user")).toBeNull();
    expect(localStorage.getItem("token")).toBeNull();
  });
});
