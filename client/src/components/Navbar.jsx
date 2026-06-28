// components/Navbar.jsx
import { Link, useNavigate } from "react-router-dom";
import { Sun, Moon, LogOut } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";

function Navbar() {
  const { user, logout } = useAuth();
  const { darkMode, toggleDarkMode } = useTheme();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  // don't show the navbar on auth pages
  if (!user) return null;

  return (
    <nav className="bg-white dark:bg-gray-900 border-b border-gray-100 dark:border-gray-800 px-6 py-3 flex items-center justify-between sticky top-0 z-10">
      <Link to="/dashboard" className="font-semibold text-indigo-600 dark:text-indigo-400">
        AI Interview Trainer
      </Link>

      <div className="flex items-center gap-5 text-sm">
        <Link to="/dashboard" className="text-gray-600 dark:text-gray-300 hover:text-indigo-600">
          Dashboard
        </Link>
        <Link to="/interview/setup" className="text-gray-600 dark:text-gray-300 hover:text-indigo-600">
          New Interview
        </Link>
        <Link to="/history" className="text-gray-600 dark:text-gray-300 hover:text-indigo-600">
          History
        </Link>
        <Link to="/leaderboard" className="text-gray-600 dark:text-gray-300 hover:text-indigo-600">
          Leaderboard
        </Link>
        <Link to="/profile" className="text-gray-600 dark:text-gray-300 hover:text-indigo-600">
          Profile
        </Link>

        <button onClick={toggleDarkMode} className="text-gray-500 dark:text-gray-300">
          {darkMode ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        <button
          onClick={handleLogout}
          className="flex items-center gap-1 text-red-500 hover:underline"
        >
          <LogOut size={16} /> Logout
        </button>
      </div>
    </nav>
  );
}

export default Navbar;
