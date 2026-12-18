// Legacy lobby route redirecting directly to "/play".
import { Navigate } from "react-router-dom";

// Redirects "/lobby" visitors to the live "/play" route.
export default function LobbyPage() {
  return <Navigate to="/play" replace />;
}
