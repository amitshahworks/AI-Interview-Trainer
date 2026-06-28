// context/AuthContext.jsx
// This context holds the logged-in user's info so any component
// (Navbar, Dashboard, etc.) can access it without passing props around.

import { createContext, useState, useContext } from "react";

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  // try to load the user from localStorage so they stay logged in
  // after refreshing the page
  const [user, setUser] = useState(() => {
    const storedUser = localStorage.getItem("user");
    return storedUser ? JSON.parse(storedUser) : null;
  });

  // call this after a successful login/register
  const login = (userData) => {
    setUser(userData);
    localStorage.setItem("user", JSON.stringify(userData));
    localStorage.setItem("token", userData.token);
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem("user");
    localStorage.removeItem("token");
  };

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

// custom hook so components can just do: const { user, login, logout } = useAuth();
export const useAuth = () => useContext(AuthContext);
