import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Sun, Moon, LogOut, Menu, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";

const navItems = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/interview/setup", label: "New Interview" },
  { to: "/history", label: "History" },
  { to: "/leaderboard", label: "Leaderboard" },
  { to: "/profile", label: "Profile" },
];

function Navbar() {
  const { user, logout } = useAuth();
  const { darkMode, toggleDarkMode } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [openedAtPath, setOpenedAtPath] = useState(null);
  const menuOpen = openedAtPath === location.pathname;

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpenedAtPath(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);

  const handleLogout = () => {
    setOpenedAtPath(null);
    logout();
    navigate("/login");
  };

  if (!user) return null;

  return (
    <nav
      aria-label="Primary Navigation"
      className="bg-white dark:bg-gray-900 border-b border-gray-100 dark:border-gray-800 px-4 sm:px-6 py-3 sticky top-0 z-20"
    >
      <div className="max-w-6xl mx-auto flex items-center justify-between">
        <Link
          to="/dashboard"
          className="font-semibold text-indigo-600 dark:text-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-400 rounded px-1"
        >
          AI Interview Trainer
        </Link>

        {/* Desktop links */}
        <div className="hidden md:flex items-center gap-5 text-sm">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              aria-current={location.pathname === item.to ? "page" : undefined}
              className={`rounded px-1.5 py-1 transition focus:outline-none focus:ring-2 focus:ring-indigo-400 ${
                location.pathname === item.to
                  ? "text-indigo-600 dark:text-indigo-400 font-medium"
                  : "text-gray-600 dark:text-gray-300 hover:text-indigo-600"
              }`}
            >
              {item.label}
            </Link>
          ))}

          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
            className="text-gray-500 dark:text-gray-300 p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-400"
          >
            {darkMode ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-1 text-red-500 hover:underline rounded px-1.5 py-1 focus:outline-none focus:ring-2 focus:ring-red-400"
          >
            <LogOut size={16} /> Logout
          </button>
        </div>

        {/* Mobile controls */}
        <div className="flex md:hidden items-center gap-2">
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
            className="text-gray-500 dark:text-gray-300 p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-400"
          >
            {darkMode ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button
            type="button"
            onClick={() => setOpenedAtPath(menuOpen ? null : location.pathname)}
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-menu"
            className="text-gray-600 dark:text-gray-300 p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-400"
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile menu drawer */}
      {menuOpen && (
        <div
          id="mobile-nav-menu"
          className="md:hidden mt-3 pt-3 border-t border-gray-100 dark:border-gray-800 flex flex-col gap-2 text-sm"
        >
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setOpenedAtPath(null)}
              aria-current={location.pathname === item.to ? "page" : undefined}
              className={`px-2 py-2 rounded-lg transition ${
                location.pathname === item.to
                  ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400 font-medium"
                  : "text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
              }`}
            >
              {item.label}
            </Link>
          ))}
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-2 px-2 py-2 text-left text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg"
          >
            <LogOut size={16} /> Logout
          </button>
        </div>
      )}
    </nav>
  );
}

export default Navbar;
