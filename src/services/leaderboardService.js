// Global leaderboard API service (all-time and weekly rankings).
import { playerRequest } from "./api";

// Fetches top global leaderboard entries and optional current player rank.
export async function getLeaderboard(range = "all") {
  return playerRequest(`/api/leaderboard?range=${encodeURIComponent(range)}&limit=50`);
}
