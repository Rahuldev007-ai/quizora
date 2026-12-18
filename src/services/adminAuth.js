// Client-side check for demo only. In the real system the host key is verified by the server, and the server returns a signed token that is checked on every admin request.
import {
  ADMIN_SESSION_KEY,
  HOST_KEY,
  HOST_KEY_MAX_ATTEMPTS,
  LOCKOUT_SECONDS,
} from "../config/constants";

const ATTEMPTS_KEY = "quizora_admin_attempts";
const LOCKOUT_KEY = "quizora_admin_lockout_until";

// Safely reads a key from sessionStorage, returning null on failure.
function safeSessionGet(key) {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

// Safely writes a key to sessionStorage, returning null on failure.
function safeSessionSet(key, value) {
  try {
    window.sessionStorage.setItem(key, String(value));
    return true;
  } catch {
    return null;
  }
}

// Safely removes a key from sessionStorage, returning null on failure.
function safeSessionRemove(key) {
  try {
    window.sessionStorage.removeItem(key);
    return true;
  } catch {
    return null;
  }
}

// Verifies the host key, resets attempts on success, and stores the session flag.
export function loginAdmin(key) {
  if (String(key ?? "").trim() !== HOST_KEY) {
    return false;
  }
  safeSessionSet(ADMIN_SESSION_KEY, "true");
  safeSessionRemove(ATTEMPTS_KEY);
  safeSessionRemove(LOCKOUT_KEY);
  return true;
}

// Returns true if an admin session flag is currently stored.
export function isAdminLoggedIn() {
  return safeSessionGet(ADMIN_SESSION_KEY) === "true";
}

// Clears the admin session flag from sessionStorage.
export function logoutAdmin() {
  safeSessionRemove(ADMIN_SESSION_KEY);
}

// Returns remaining lockout seconds, or 0 if not currently locked.
export function getLockoutRemaining() {
  const raw = safeSessionGet(LOCKOUT_KEY);
  if (!raw) return 0;
  const unlockAt = Number(raw);
  const diffMs = unlockAt - Date.now();
  if (Number.isNaN(unlockAt) || diffMs <= 0) {
    safeSessionRemove(LOCKOUT_KEY);
    safeSessionRemove(ATTEMPTS_KEY);
    return 0;
  }
  return Math.ceil(diffMs / 1000);
}

// Increments failed attempts, locks after max attempts, and returns remaining tries.
export function recordFailedAttempt() {
  const current = Number(safeSessionGet(ATTEMPTS_KEY) || 0);
  const next = current + 1;
  if (next >= HOST_KEY_MAX_ATTEMPTS) {
    const unlockAt = Date.now() + LOCKOUT_SECONDS * 1000;
    safeSessionSet(LOCKOUT_KEY, unlockAt);
    safeSessionRemove(ATTEMPTS_KEY);
    return 0;
  }
  safeSessionSet(ATTEMPTS_KEY, next);
  return HOST_KEY_MAX_ATTEMPTS - next;
}
