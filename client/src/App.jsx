// App.jsx
// Root component - sets up all our page routes and shows the
// Navbar on every page except login/register.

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

function App() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 transition-colors">
      <Navbar />

      <Routes>
        <Route path="/" element={<Navigate to={user ? "/dashboard" : "/login"} replace />} />

        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        <Route path="/dashboard" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
        <Route path="/interview/setup" element={<PrivateRoute><InterviewSetup /></PrivateRoute>} />
        <Route path="/interview/session/:id" element={<PrivateRoute><InterviewSession /></PrivateRoute>} />
        <Route path="/interview/summary/:id" element={<PrivateRoute><InterviewSummary /></PrivateRoute>} />
        <Route path="/interview/:id" element={<PrivateRoute><InterviewDetail /></PrivateRoute>} />
        <Route path="/history" element={<PrivateRoute><History /></PrivateRoute>} />
        <Route path="/profile" element={<PrivateRoute><Profile /></PrivateRoute>} />
        <Route path="/certificate/:id" element={<PrivateRoute><Certificate /></PrivateRoute>} />
        <Route path="/leaderboard" element={<PrivateRoute><Leaderboard /></PrivateRoute>} />
      </Routes>
    </div>
  );
}

export default App;
