import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "./useAuth";

export default function PartnerLearnerRouteGuard() {
  const { initializing, isLoggedIn, isPartner, roleLoaded } = useAuth();

  if (initializing || (isLoggedIn && !roleLoaded)) {
    return <div style={{ padding: 16 }}>Loading...</div>;
  }

  if (isLoggedIn && isPartner) {
    return <Navigate to="/profile" replace />;
  }

  return <Outlet />;
}
