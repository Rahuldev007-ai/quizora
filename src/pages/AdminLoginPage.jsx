// Host authentication page at "/admin/login" with show/hide toggle and lockout timer.
import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import Button from "../components/Button";
import Card from "../components/Card";
import Input from "../components/Input";
import SectionLabel from "../components/SectionLabel";
import { APP_NAME } from "../config/constants";
import useForm from "../hooks/useForm";
import {
  getLockoutRemaining,
  isAdminLoggedIn,
  loginAdmin,
  recordFailedAttempt,
} from "../services/adminAuth";
import { validateHostKey } from "../utils/validators";

// Validates the host login form fields.
function validateLoginForm(values) {
  return { hostKey: validateHostKey(values.hostKey) };
}

// Renders host sign-in form with lockout countdown and return-route redirect.
export default function AdminLoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [showKey, setShowKey] = useState(false);
  const [authError, setAuthError] = useState("");
  const [remaining, setRemaining] = useState(null);
  const [lockout, setLockout] = useState(() => getLockoutRemaining());

  useEffect(() => {
    document.title = `Host sign in | ${APP_NAME}`;
  }, []);

  useEffect(() => {
    if (lockout <= 0) return undefined;
    const timer = window.setInterval(() => {
      const next = getLockoutRemaining();
      setLockout(next);
      if (next <= 0) setAuthError("");
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockout]);

  // Verifies host key, redirects on success, or records failed attempts.
  function handleLogin(values) {
    if (getLockoutRemaining() > 0) return;
    if (loginAdmin(values.hostKey)) {
      const dest = location.state?.from?.pathname || "/admin";
      navigate(dest, { replace: true });
      return;
    }
    const left = recordFailedAttempt();
    setAuthError("Incorrect host key.");
    setRemaining(left);
    if (left === 0) setLockout(getLockoutRemaining());
  }

  const { values, errors, submitting, handleChange, handleBlur, handleSubmit } =
    useForm({
      initialValues: { hostKey: "" },
      validate: validateLoginForm,
      onSubmit: handleLogin,
    });

  if (isAdminLoggedIn()) {
    return <Navigate to="/admin" replace />;
  }

  const isLocked = lockout > 0;
  const fieldError = errors.hostKey || authError;

  return (
    <section className="container container--form fade-in">
      <SectionLabel>Host access</SectionLabel>
      <h1>
        Welcome, <em>host.</em>
      </h1>
      <p className="page-subtitle">Enter your host key to manage quizzes.</p>
      <Card>
        <form onSubmit={handleSubmit} noValidate>
          <div className="input-row">
            <Input
              label="Host key"
              name="hostKey"
              type={showKey ? "text" : "password"}
              value={values.hostKey}
              onChange={(e) => {
                setAuthError("");
                handleChange(e);
              }}
              onBlur={handleBlur}
              error={fieldError}
              placeholder="Enter host key"
              disabled={isLocked}
            />
            <button
              type="button"
              className="toggle-btn"
              onClick={() => setShowKey((prev) => !prev)}
              disabled={isLocked}
            >
              {showKey ? "Hide" : "Show"}
            </button>
          </div>
          {!isLocked && remaining !== null && remaining > 0 && (
            <p className="attempts-text">{remaining} attempts remaining.</p>
          )}
          {isLocked && (
            <p className="lockout-text" role="alert">
              Too many attempts. Try again in {lockout} seconds.
            </p>
          )}
          <Button type="submit" loading={submitting} disabled={submitting || isLocked}>
            Sign in
          </Button>
        </form>
      </Card>
      <Link to="/" className="host-link">
        Player? Join the quiz
      </Link>
    </section>
  );
}
