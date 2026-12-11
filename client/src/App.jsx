import { Routes, Route, Navigate } from "react-router-dom";
import Navbar from "./components/Navbar";
import PrivateRoute from "./components/PrivateRoute";
import { useAuth } from "./context/AuthContext";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import InterviewSetup from "./pages/InterviewSetup";
import InterviewSession from "./pages/InterviewSession";
import InterviewSummary from "./pages/InterviewSummary";
import History from "./pages/History";
import InterviewDetail from "./pages/InterviewDetail";
import Profile from "./pages/Profile";
import Certificate from "./pages/Certificate";
import Leaderboard from "./pages/Leaderboard";
import CareerCoach from "./pages/CareerCoach";

function App() {
  const { user } = useAuth();
  const defaultRoute = user ? "/dashboard" : "/login";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <Navbar />

      <Routes>
        <Route path="/" element={<Navigate to={defaultRoute} replace />} />

        <Route
          path="/login"
          element={user ? <Navigate to="/dashboard" replace /> : <Login />}
        />

        <Route
          path="/register"
          element={user ? <Navigate to="/dashboard" replace /> : <Register />}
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
          path="/career-coach"
          element={
            <PrivateRoute>
              <CareerCoach />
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

        <Route path="*" element={<Navigate to={defaultRoute} replace />} />
      </Routes>
    </div>
  );
}

export default App;
