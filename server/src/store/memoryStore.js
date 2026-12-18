// In production this file is replaced by a Redis version: hash for players, sorted set for scores, SADD for answered.
import crypto from "node:crypto";

let currentGame = null;
const players = new Map();
const answeredByQuestion = new Map();
const answersDetailByQuestion = new Map();

// Sorts players by score desc, then name asc, and assigns tie-aware ranks (1, 2, 2, 4).
function sortPlayers() {
  const sorted = Array.from(players.entries())
    .map(([playerId, data]) => ({ playerId, ...data }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

  let prevRank = 1;
  return sorted.map((player, idx) => {
    const rank = idx > 0 && player.score === sorted[idx - 1].score ? prevRank : idx + 1;
    prevRank = rank;
    return { ...player, rank };
  });
}

// Plain-object data store with async methods so Redis can replace it later.
export const memoryStore = {
  // Returns the current game state or null.
  async getGame() {
    return currentGame;
  },

  // Stores the current game state object.
  async setGame(game) {
    currentGame = game;
    return currentGame;
  },

  // Clears all game, player, and answer state.
  async resetGame() {
    currentGame = null;
    players.clear();
    answeredByQuestion.clear();
    answersDetailByQuestion.clear();
  },

  // Adds a player or updates name while keeping existing score and publicId on rejoin.
  async addPlayer(playerId, { name, score = 0 }) {
    const existing = players.get(playerId);
    const next = existing
      ? { pid: existing.pid, name, score: existing.score }
      : { pid: crypto.randomUUID().slice(0, 8), name, score };
    players.set(playerId, next);
    return { playerId, ...next };
  },

  // Returns a single player record by playerId or null.
  async getPlayer(playerId) {
    const data = players.get(playerId);
    return data ? { playerId, ...data } : null;
  },

  // Adds points to an existing player's score.
  async incrementScore(playerId, points) {
    const data = players.get(playerId);
    if (!data) return null;
    data.score += points;
    return data.score;
  },

  // Atomically records first answer per player per question; returns false on repeat.
  async markAnswered(questionIndex, playerId) {
    let set = answeredByQuestion.get(questionIndex);
    if (!set) {
      set = new Set();
      answeredByQuestion.set(questionIndex, set);
    }
    if (set.has(playerId)) return false;
    set.add(playerId);
    return true;
  },

  // Returns true if the player has already answered the given question.
  async hasAnswered(questionIndex, playerId) {
    const set = answeredByQuestion.get(questionIndex);
    return Boolean(set && set.has(playerId));
  },

  // Returns how many players have answered the given question.
  async getAnsweredCount(questionIndex) {
    const set = answeredByQuestion.get(questionIndex);
    return set ? set.size : 0;
  },

  // Returns the top N players with pid, name, score, and tie-aware rank.
  async getTopPlayers(n) {
    return sortPlayers()
      .slice(0, n)
      .map(({ pid, name, score, rank }) => ({ pid, name, score, rank }));
  },

  // Returns all players with playerId, pid, name, score, and tie-aware rank.
  async getAllPlayers() {
    return sortPlayers().map(({ playerId, pid, name, score, rank }) => ({
      playerId, pid, name, score, rank,
    }));
  },

  // Returns 1-based tie-aware rank for a playerId, or null if not found.
  async getRank(playerId) {
    const found = sortPlayers().find((p) => p.playerId === playerId);
    return found ? found.rank : null;
  },

  // Returns total number of joined players.
  async getPlayerCount() {
    return players.size;
  },

  // Stores detailed answer payload in memory for bulk MongoDB write at question close.
  async recordAnswer(questionIndex, playerId, detail) {
    const list = answersDetailByQuestion.get(questionIndex) || [];
    list.push({ playerId, questionIndex, ...detail });
    answersDetailByQuestion.set(questionIndex, list);
  },

  // Returns all detailed answers recorded for a question.
  async getQuestionAnswers(questionIndex) {
    return answersDetailByQuestion.get(questionIndex) || [];
  },
};
