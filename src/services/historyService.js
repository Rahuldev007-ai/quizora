// Player game history and answer-review API service.
import { playerRequest } from "./api";

// Fetches the player's finished quiz history, newest first.
export async function getHistory() {
  const data = await playerRequest("/api/history");
  return data.history || [];
}

// Fetches the question-by-question review for a finished game.
export async function getReview(gameId) {
  const data = await playerRequest(`/api/history/${gameId}`);
  return data.review || null;
}
