// Top navigation bar with brand logo, History link, and optional right slot.
import { Link } from "react-router-dom";
import { APP_NAME } from "../config/constants";

// Renders the player-facing navigation header.
export default function Navbar({ right = null }) {
  return (
    <header className="navbar">
      <div className="container navbar__inner">
        <Link to="/" className="navbar__logo">
          {APP_NAME}
        </Link>
        <div className="navbar__slot">
          <Link to="/leaderboard" className="nav-link">
            Leaderboard
          </Link>
          <Link to="/history" className="nav-link">
            History
          </Link>
          {right}
        </div>
      </div>
    </header>
  );
}
