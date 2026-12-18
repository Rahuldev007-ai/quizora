// Slim navigation bar for admin pages with active route links and logout button.
import { NavLink, useNavigate } from "react-router-dom";
import { APP_NAME } from "../config/constants";
import { logoutAdmin } from "../services/adminAuth";
import Button from "./Button";

// Renders the admin header bar with brand label, navigation links, and logout.
export default function AdminNav() {
  const navigate = useNavigate();

  // Clears admin session and navigates back to the login page.
  function handleLogout() {
    logoutAdmin();
    navigate("/admin/login");
  }

  // Returns CSS class for NavLink based on active route state.
  function linkClass({ isActive }) {
    return isActive ? "admin-nav__link admin-nav__link--active" : "admin-nav__link";
  }

  return (
    <header className="admin-nav">
      <div className="container admin-nav__inner">
        <div className="admin-nav__brand">
          <span className="navbar__logo">{APP_NAME}</span>
          <span className="admin-nav__badge">Admin</span>
        </div>
        <nav className="admin-nav__links" aria-label="Admin navigation">
          <NavLink to="/admin" end className={linkClass}>
            Dashboard
          </NavLink>
          <NavLink to="/admin/quiz/new" className={linkClass}>
            Create quiz
          </NavLink>
          <Button variant="outline" onClick={handleLogout}>
            Logout
          </Button>
        </nav>
      </div>
    </header>
  );
}
