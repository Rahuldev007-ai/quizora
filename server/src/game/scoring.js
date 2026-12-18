// Pure scoring calculation based on remaining answer time.
import { MAX_POINTS } from "../config.js";

// Calculates points from 0 to MAX_POINTS based on remaining time ratio.
export function calculatePoints(remainingMs, totalMs) {
  if (remainingMs <= 0 || totalMs <= 0) return 0;
  const ratio = Math.min(1, Math.max(0, remainingMs / totalMs));
  return Math.max(1, Math.round(MAX_POINTS * (0.5 + 0.5 * ratio)));
}
