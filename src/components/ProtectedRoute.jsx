// Route guard that redirects unauthenticated hosts to /admin/login with return state.
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { isAdminLoggedIn } from "../services/adminAuth";

// Renders child routes when logged in, otherwise redirects to login.
export default function ProtectedRoute() {
  const location = useLocation();

  if (!isAdminLoggedIn()) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}
