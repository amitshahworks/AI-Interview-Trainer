/**
 * Login page for the AI Interview Trainer.
 *
 * Silently prefills configured demo credentials only when `?demo=true` is
 * present in the query string, without auto-submitting or adding demo UI.
 */

import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const DEMO_EMAIL = (import.meta.env.VITE_DEMO_EMAIL || "").trim();
const DEMO_PASSWORD = import.meta.env.VITE_DEMO_PASSWORD || "";

/**
 * Renders the application login page.
 *
 * @returns {JSX.Element} Login form.
 */
function Login() {
  const [searchParams] = useSearchParams();
  const isDemoMode = searchParams.get("demo") === "true";

  const [email, setEmail] = useState(() => (isDemoMode && DEMO_EMAIL ? DEMO_EMAIL : ""));
  const [password, setPassword] = useState(() =>
    isDemoMode && DEMO_PASSWORD ? DEMO_PASSWORD : ""
  );
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isDemoMode) {
      if (DEMO_EMAIL) setEmail(DEMO_EMAIL);
      if (DEMO_PASSWORD) setPassword(DEMO_PASSWORD);
    } else {
      setEmail("");
      setPassword("");
    }
  }, [isDemoMode]);

  /**
   * Handles standard login-form submission.
   *
   * @param {React.FormEvent<HTMLFormElement>} event Form submission event.
   * @returns {Promise<void>}
   */
  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      setLoading(true);

      const response = await api.post("/auth/login", {
        email: email.trim(),
        password,
      });

      login(response.data);
      toast.success("Welcome back!");
      navigate("/dashboard", { replace: true });
    } catch (error) {
      const message =
        error.response?.data?.message ||
        "Unable to log in. Please verify the credentials.";

      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 px-4 py-10 dark:from-gray-950 dark:to-gray-900">
      <section className="w-full max-w-sm rounded-2xl border border-white/70 bg-white p-8 shadow-xl shadow-indigo-100/60 dark:border-gray-800 dark:bg-gray-900 dark:shadow-none">
        <header className="mb-6">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-indigo-500">
            AI Interview Trainer
          </p>

          <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">
            Welcome back
          </h1>

          <p className="mt-1 text-sm leading-6 text-gray-500 dark:text-gray-400">
            Log in to continue practicing AI-powered interviews.
          </p>
        </header>

        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label
              htmlFor="email"
              className="text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Email address
            </label>

            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              disabled={loading}
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-white dark:focus:border-indigo-500 dark:focus:ring-indigo-950"
              placeholder="you@example.com"
            />
          </div>

          <div className="mb-6">
            <label
              htmlFor="password"
              className="text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Password
            </label>

            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              disabled={loading}
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-white dark:focus:border-indigo-500 dark:focus:ring-indigo-950"
              placeholder="Enter your password"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-gradient-to-r from-indigo-500 to-blue-500 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-indigo-300 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:focus:ring-offset-gray-900"
          >
            {loading ? "Logging in..." : "Log In"}
          </button>
        </form>

        <p className="mt-5 text-center text-xs leading-5 text-gray-400">
          Public registration is disabled for this application.
        </p>
      </section>
    </main>
  );
}

export default Login;
