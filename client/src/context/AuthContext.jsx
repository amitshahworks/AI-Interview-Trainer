import { createContext, useState, useContext, useEffect, useCallback } from "react";
import toast from "react-hot-toast";

const AuthContext = createContext();

/**
 * Checks whether a JWT token is malformed or past its `exp` timestamp.
 *
 * @param {string|null} token JWT string.
 * @returns {boolean} True if missing, invalid, or expired.
 */
export const isTokenExpired = (token) => {
  if (typeof token !== "string" || !token.includes(".")) {
    return true;
  }

  try {
    const payloadSegment = token.split(".")[1];
    const base64 = payloadSegment.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const payload = JSON.parse(atob(padded));

    if (typeof payload.exp === "number" && payload.exp * 1000 <= Date.now()) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
};

const readStoredUser = () => {
  try {
    const storedUser = localStorage.getItem("user");
    const storedToken = localStorage.getItem("token");
    if (!storedUser || !storedToken || isTokenExpired(storedToken)) {
      localStorage.removeItem("user");
      localStorage.removeItem("token");
      return null;
    }
    return JSON.parse(storedUser);
  } catch {
    localStorage.removeItem("user");
    localStorage.removeItem("token");
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(readStoredUser);

  const login = useCallback((userData) => {
    setUser(userData);
    localStorage.setItem("user", JSON.stringify(userData));
    if (userData?.token) {
      localStorage.setItem("token", userData.token);
    }
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    localStorage.removeItem("user");
    localStorage.removeItem("token");
  }, []);

  useEffect(() => {
    const handleExpired = (event) => {
      logout();
      const message = event?.detail?.message;
      if (message) {
        toast.error(message, { id: "auth-expired" });
      }
    };

    window.addEventListener("auth:expired", handleExpired);
    return () => window.removeEventListener("auth:expired", handleExpired);
  }, [logout]);

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
