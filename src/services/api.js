// Fetch wrapper with 10-second timeout, JSON parsing, and host/player auth headers.
import { HOST_KEY, SERVER_URL } from "../config/constants";
import { isAdminLoggedIn } from "./adminAuth";
import { getPlayer } from "./playerService";

const TIMEOUT_MS = 10000;

// Sends an HTTP request to the backend API with timeout and readable errors.
async function request(path, options = {}) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${SERVER_URL}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.ok === false) {
      throw new Error(data.reason || `Request failed (${res.status}).`);
    }
    return data;
  } catch (err) {
    if (err.name === "AbortError") throw new Error("Request timed out.");
    if (err instanceof TypeError) {
      throw new Error("Could not reach the server. Please check if it is running.");
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

// Sends a host-authenticated API request with the x-host-key header.
export function hostRequest(path, options = {}) {
  const headers = isAdminLoggedIn() ? { "x-host-key": HOST_KEY } : {};
  return request(path, { ...options, headers: { ...headers, ...(options.headers || {}) } });
}

// Sends a player-authenticated API request with the x-player-id header.
export function playerRequest(path, options = {}) {
  const player = getPlayer();
  const headers = player?.playerId ? { "x-player-id": player.playerId } : {};
  return request(path, { ...options, headers: { ...headers, ...(options.headers || {}) } });
}
