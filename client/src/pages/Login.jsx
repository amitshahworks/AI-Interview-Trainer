/**
 * Login page for the AI Interview Trainer.
 *
 * Provides normal authentication and one-click access to a controlled demo
 * account. Public signup is intentionally removed from the deployed project.
 */

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const DEMO_EMAIL = "demouser@gmail.com";
const DEMO_PASSWORD = "Demo@123";

/**
 * Renders the application login page.
 *
 * @returns {JSX.Element} Login form with demo-account access.
 */
function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  /**
   * Authenticates a user using the provided credentials.
   *
   * @param {string} loginEmail User email address.
   * @param {string} loginPassword User password.
   * @param {string} successMessage Message displayed after authentication.
   * @returns {Promise<void>}
   */
  const authenticateUser = async (
    loginEmail,
    loginPassword,
    successMessage
  ) => {
    try {
      setLoading(true);

      const response = await api.post("/auth/login", {
        email: loginEmail.trim(),
        password: loginPassword,
      });

      login(response.data);
      toast.success(successMessage);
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

  /**
   * Handles standard login-form submission.
   *
   * @param {React.FormEvent<HTMLFormElement>} event Form submission event.
   * @returns {Promise<void>}
   */
  const handleSubmit = async (event) => {
    event.preventDefault();

    await authenticateUser(email, password, "Welcome back!");
  };

  /**
   * Authenticates the visitor using the public demo account.
   *
   * @returns {Promise<void>}
   */
  const handleDemoLogin = async () => {
    setEmail(DEMO_EMAIL);
    setPassword(DEMO_PASSWORD);

    await authenticateUser(
      DEMO_EMAIL,
      DEMO_PASSWORD,
      "Demo account opened successfully"
    );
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

        <div className="mb-6 rounded-xl border border-indigo-100 bg-indigo-50/70 p-4 dark:border-indigo-900/50 dark:bg-indigo-950/30">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
                Live demo account
              </h2>

              <p className="mt-1 text-xs leading-5 text-gray-600 dark:text-gray-400">
                Explore the deployed project instantly without creating an
                account.
              </p>
            </div>

            <span className="shrink-0 rounded-full bg-indigo-100 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300">
              Demo
            </span>
          </div>

          <div className="mt-3 space-y-2 rounded-lg border border-indigo-100 bg-white/80 p-3 text-xs dark:border-gray-700 dark:bg-gray-900/70">
            <div className="flex items-center justify-between gap-3">
              <span className="text-gray-500 dark:text-gray-400">Email</span>

              <span className="break-all text-right font-medium text-gray-800 dark:text-gray-200">
                {DEMO_EMAIL}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="text-gray-500 dark:text-gray-400">Password</span>

              <span className="font-medium text-gray-800 dark:text-gray-200">
                {DEMO_PASSWORD}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDemoLogin}
            disabled={loading}
            className="mt-3 w-full rounded-lg border border-indigo-200 bg-white px-4 py-2.5 text-sm font-medium text-indigo-700 transition hover:border-indigo-300 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-indigo-800 dark:bg-gray-900 dark:text-indigo-300 dark:hover:bg-indigo-950/50"
          >
            {loading ? "Opening demo..." : "Continue with Demo Account"}
          </button>
        </div>

        <div className="mb-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-gray-200 dark:bg-gray-700" />

          <span className="text-xs text-gray-400">or log in manually</span>

          <div className="h-px flex-1 bg-gray-200 dark:bg-gray-700" />
        </div>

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
          Public registration is disabled for this portfolio demo.
        </p>
      </section>
    </main>
  );
}

export default Login;