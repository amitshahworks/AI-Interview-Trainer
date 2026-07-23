/**
 * Root application component.
 *
 * Defines all public and protected routes. Public registration is disabled for
 * the deployed portfolio demo, and unknown routes are redirected safely.
 */

import { Routes, Route, Navigate } from "react-router-dom";
import Navbar from "./components/Navbar";
import PrivateRoute from "./components/PrivateRoute";
import { useAuth } from "./context/AuthContext";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import InterviewSetup from "./pages/InterviewSetup";
import InterviewSession from "./pages/InterviewSession";
import InterviewSummary from "./pages/InterviewSummary";
import History from "./pages/History";
import InterviewDetail from "./pages/InterviewDetail";
import Profile from "./pages/Profile";
import Certificate from "./pages/Certificate";
import Leaderboard from "./pages/Leaderboard";

/**
 * Renders the application routes and shared navigation.
 *
 * @returns {JSX.Element} Root application component.
 */
function App() {
  const { user } = useAuth();

  const defaultRoute = user ? "/dashboard" : "/login";

  return (
    <div className="min-h-screen bg-gray-50 transition-colors dark:bg-gray-950">
      <Navbar />

      <Routes>
        <Route
          path="/"
          element={<Navigate to={defaultRoute} replace />}
        />

        <Route
          path="/login"
          element={
            user ? <Navigate to="/dashboard" replace /> : <Login />
          }
        />

        {/* Public account registration is disabled for the deployed demo. */}
        <Route
          path="/register"
          element={<Navigate to="/login" replace />}
        />

        <Route
          path="/dashboard"
          element={
            <PrivateRoute>
              <Dashboard />
            </PrivateRoute>
          }
        />

        <Route
          path="/interview/setup"
          element={
            <PrivateRoute>
              <InterviewSetup />
            </PrivateRoute>
          }
        />

        <Route
          path="/interview/session/:id"
          element={
            <PrivateRoute>
              <InterviewSession />
            </PrivateRoute>
          }
        />

        <Route
          path="/interview/summary/:id"
          element={
            <PrivateRoute>
              <InterviewSummary />
            </PrivateRoute>
          }
        />

        <Route
          path="/interview/:id"
          element={
            <PrivateRoute>
              <InterviewDetail />
            </PrivateRoute>
          }
        />

        <Route
          path="/history"
          element={
            <PrivateRoute>
              <History />
            </PrivateRoute>
          }
        />

        <Route
          path="/profile"
          element={
            <PrivateRoute>
              <Profile />
            </PrivateRoute>
          }
        />

        <Route
          path="/certificate/:id"
          element={
            <PrivateRoute>
              <Certificate />
            </PrivateRoute>
          }
        />

        <Route
          path="/leaderboard"
          element={
            <PrivateRoute>
              <Leaderboard />
            </PrivateRoute>
          }
        />

        <Route
          path="*"
          element={<Navigate to={defaultRoute} replace />}
        />
      </Routes>
    </div>
  );
}

export default App;