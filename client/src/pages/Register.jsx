import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import toast from "react-hot-toast";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import Loader from "../components/Loader";

function Register() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkingConfig, setCheckingConfig] = useState(true);
  const [allowRegistration, setAllowRegistration] = useState(true);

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
        // Keep form visible if config probe fails; server enforces registration policy anyway
      })
      .finally(() => {
        if (active) setCheckingConfig(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await api.post("/auth/register", {
        name: name.trim(),
        email: email.trim(),
        password,
      });
      login(res.data);
      toast.success("Account created!");
      navigate("/dashboard", { replace: true });
    } catch (error) {
      const message = error.response?.data?.message || "Registration failed";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  if (checkingConfig) {
    return <Loader text="Checking registration availability..." />;
  }

  if (!allowRegistration) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 px-4 dark:from-gray-950 dark:to-gray-900">
        <section className="surface-card w-full max-w-sm p-8 text-center">
          <h1 className="text-xl font-semibold text-gray-900 dark:text-white">
            Registration Disabled
          </h1>
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
            Public account registration is currently disabled for this environment.
          </p>
          <Link
            to="/login"
            className="button-primary mt-5 w-full"
          >
            Back to Login
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 dark:bg-slate-950">
      <form
        onSubmit={handleSubmit}
        className="surface-card w-full max-w-md p-8 sm:p-9"
      >
        <h1 className="mb-1 text-2xl font-semibold text-indigo-600 dark:text-indigo-400">
          Create an account
        </h1>
        <p className="mb-6 text-sm text-gray-500 dark:text-gray-400">
          Start practicing your interview skills
        </p>

        <label htmlFor="register-name" className="text-sm font-medium text-gray-700 dark:text-gray-300">
          Full Name
        </label>
        <input
          id="register-name"
          type="text"
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          minLength={2}
          maxLength={80}
          disabled={loading}
          className="field-control mt-1 mb-4"
          placeholder="Amit Shah"
        />

        <label htmlFor="register-email" className="text-sm font-medium text-gray-700 dark:text-gray-300">
          Email
        </label>
        <input
          id="register-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          disabled={loading}
          className="field-control mt-1 mb-4"
          placeholder="you@example.com"
        />

        <label htmlFor="register-password" className="text-sm font-medium text-gray-700 dark:text-gray-300">
          Password
        </label>
        <input
          id="register-password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={8}
          disabled={loading}
          className="field-control mt-1 mb-1"
          placeholder="••••••••"
        />
        <p className="mb-6 text-xs text-gray-400">
          At least 8 characters with uppercase, lowercase, and a number.
        </p>

        <button
          type="submit"
          disabled={loading}
          className="button-primary w-full disabled:opacity-50"
        >
          {loading ? "Creating account..." : "Sign Up"}
        </button>

        <p className="mt-4 text-center text-sm text-gray-500 dark:text-gray-400">
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">
            Log in
          </Link>
        </p>
      </form>
    </main>
  );
}

export default Register;
