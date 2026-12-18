// Manages player identity in localStorage; playerId lets the server restore scores on reconnect.
import { STORAGE_KEYS } from "../config/constants";
import { safeGet, safeRemove, safeSet } from "./storage";

// Returns the saved { playerId, name } object or null if missing/corrupt.
export function getPlayer() {
  const data = safeGet(STORAGE_KEYS.PLAYER);
  if (!data || typeof data.playerId !== "string" || typeof data.name !== "string") {
    return null;
  }
  const trimmedName = data.name.trim();
  if (!data.playerId || !trimmedName) return null;
  return { playerId: data.playerId, name: trimmedName };
}

// Saves { playerId, name } while reusing any existing playerId.
export function savePlayer(name) {
  const existing = getPlayer();
  const player = {
    playerId: existing ? existing.playerId : crypto.randomUUID(),
    name: String(name ?? "").trim(),
  };
  safeSet(STORAGE_KEYS.PLAYER, player);
  return player;
}

// Removes the saved player identity from storage.
export function clearPlayer() {
  safeRemove(STORAGE_KEYS.PLAYER);
}
