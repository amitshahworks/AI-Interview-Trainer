// components/PrivateRoute.jsx
// Wraps pages that should only be visible to logged-in users.
// If there's no user, it redirects to /login.

import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function PrivateRoute({ children }) {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

export default PrivateRoute;
