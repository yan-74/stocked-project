// client/src/auth/ProtectedRoute.jsx

import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./useAuth";

export default function ProtectedRoute() {
  const { isLoggedIn, initializing } = useAuth();
  const location = useLocation();

  // While we’re restoring session from Supabase (page refresh), we don’t redirect yet
  if (initializing) {
    return <div style={{ padding: 16 }}>Loading...</div>;
  }

  // Not logged in -> send to login and remember where they were trying to go
  if (!isLoggedIn) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  // Logged in -> render the nested protected routes
  return <Outlet />;
}