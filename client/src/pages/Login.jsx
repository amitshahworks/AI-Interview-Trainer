import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

function Login() {
  const [searchParams] = useSearchParams();
  const isDemoMode = searchParams.get("demo") === "true";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [allowRegistration, setAllowRegistration] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    api
      .get("/auth/config")
      .then((res) => {
        if (active) {
          setAllowRegistration(Boolean(res.data?.allowRegistration));
        }
      })
      .catch(() => {
        // Default to conservative disabled state if config check fails
      });

    return () => {
      active = false;
    };
  }, []);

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

  const handleDemoLogin = async () => {
    try {
      setDemoLoading(true);
      const response = await api.post("/auth/demo");
      login(response.data);
      toast.success("Signed in to isolated demo session");
      navigate("/dashboard", { replace: true });
    } catch (error) {
      const message =
        error.response?.data?.message ||
        "Demo access is currently unavailable.";
      toast.error(message);
    } finally {
      setDemoLoading(false);
    }
  };

  const isBusy = loading || demoLoading;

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

        {isDemoMode && (
          <div className="mb-5 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-left dark:border-indigo-900/60 dark:bg-indigo-950/40">
            <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
              Recruiter / Portfolio Demo Mode
            </p>
            <p className="mt-1 text-xs text-indigo-600/90 dark:text-indigo-300/80">
              Launch an isolated demo session with simulated scoring and sample history.
            </p>
            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={isBusy}
              className="mt-2.5 w-full rounded-lg bg-indigo-600 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {demoLoading ? "Starting Demo Session..." : "Continue with Demo Account"}
            </button>
          </div>
        )}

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
              disabled={isBusy}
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
              disabled={isBusy}
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-white dark:focus:border-indigo-500 dark:focus:ring-indigo-950"
              placeholder="Enter your password"
            />
          </div>

          <button
            type="submit"
            disabled={isBusy}
            className="w-full rounded-lg bg-gradient-to-r from-indigo-500 to-blue-500 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-indigo-300 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:focus:ring-offset-gray-900"
          >
            {loading ? "Logging in..." : "Log In"}
          </button>
        </form>

        {!isDemoMode && (
          <button
            type="button"
            onClick={handleDemoLogin}
            disabled={isBusy}
            className="mt-3 w-full rounded-lg border border-gray-200 py-2 text-xs font-medium text-gray-700 transition hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-200 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            {demoLoading ? "Starting Demo Session..." : "Try Demo Account (Simulated Mode)"}
          </button>
        )}

        {allowRegistration ? (
          <p className="mt-5 text-center text-sm text-gray-500 dark:text-gray-400">
            New here?{" "}
            <Link to="/register" className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">
              Create an account
            </Link>
          </p>
        ) : (
          <p className="mt-5 text-center text-xs leading-5 text-gray-400">
            Public registration is disabled for this environment.
          </p>
        )}
      </section>
    </main>
  );
}

export default Login;
