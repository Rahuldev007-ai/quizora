// MongoDB repository for all-time and weekly global leaderboards with 30s cache.
import { ObjectId } from "mongodb";
import { getDb } from "./mongo.js";

const CACHE_TTL_MS = 30000;
const cache = new Map();

// Assigns tie-aware ranks (1, 2, 2, 4) to sorted leaderboard entries.
function assignRanks(rows) {
  let prevRank = 1;
  return rows.map((row, idx) => {
    const rank = idx > 0 && row.score === rows[idx - 1].score ? prevRank : idx + 1;
    prevRank = rank;
    return { ...row, rank };
  });
}

// Idempotently updates player_stats and game_results when a game finishes.
export async function applyGameStats(gameId, finishedAt, players, allAnswers) {
  if (!gameId || !ObjectId.isValid(gameId) || !players.length) return;
  const db = getDb();
  const lock = await db.collection("games").findOneAndUpdate(
    { _id: new ObjectId(gameId), statsApplied: { $ne: true } },
    { $set: { statsApplied: true } }
  );
  if (!lock) return;

  const ansByPlayer = new Map();
  allAnswers.forEach((a) => {
    const cur = ansByPlayer.get(a.playerId) || { correct: 0, answered: 0 };
    cur.answered += 1;
    if (a.correct) cur.correct += 1;
    ansByPlayer.set(a.playerId, cur);
  });

  const ops = players.map((p) => {
    const counts = ansByPlayer.get(p.playerId) || { correct: 0, answered: 0 };
    return {
      updateOne: {
        filter: { playerId: p.playerId },
        update: {
          $inc: {
            totalScore: p.score,
            gamesPlayed: 1,
            correctAnswers: counts.correct,
            answeredQuestions: counts.answered,
          },
          $min: { bestRank: p.rank },
          $set: { name: p.name, pid: p.pid, updatedAt: finishedAt },
        },
        upsert: true,
      },
    };
  });

  const results = players.map((p) => ({
    gameId, playerId: p.playerId, pid: p.pid, name: p.name,
    score: p.score, rank: p.rank, finishedAt,
  }));

  await Promise.all([
    db.collection("player_stats").bulkWrite(ops),
    db.collection("game_results").insertMany(results),
  ]);
  cache.clear();
}

// Queries all-time or weekly leaderboard entries and optional player rank ("me").
export async function getLeaderboard(range, limit, playerId = null) {
  const db = getDb();
  const cacheKey = `${range}:${limit}`;
  const cached = cache.get(cacheKey);
  let entries;
  let updatedAt;

  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    entries = cached.entries;
    updatedAt = cached.updatedAt;
  } else {
    if (range === "week") {
      const since = new Date(Date.now() - 7 * 86400 * 1000).toISOString();
      const rows = await db.collection("game_results").aggregate([
        { $match: { finishedAt: { $gte: since } } },
        { $group: { _id: "$playerId", pid: { $last: "$pid" }, name: { $last: "$name" }, score: { $sum: "$score" }, games: { $sum: 1 } } },
        { $sort: { score: -1, name: 1 } },
        { $limit: limit },
      ]).toArray();
      entries = assignRanks(rows.map((r) => ({ pid: r.pid, name: r.name, score: r.score, games: r.games, accuracy: null })));
    } else {
      const rows = await db.collection("player_stats")
        .find()
        .sort({ totalScore: -1, name: 1 })
        .limit(limit)
        .toArray();
      entries = assignRanks(rows.map((r) => ({
        pid: r.pid,
        name: r.name,
        score: r.totalScore,
        games: r.gamesPlayed,
        accuracy: r.answeredQuestions > 0 ? Math.round((r.correctAnswers / r.answeredQuestions) * 100) : 0,
      })));
    }
    updatedAt = new Date().toISOString();
    cache.set(cacheKey, { at: Date.now(), entries, updatedAt });
  }

  let me = null;
  if (playerId) {
    const stat = await db.collection("player_stats").findOne({ playerId });
    if (stat) {
      const higher = await db.collection("player_stats").countDocuments({ totalScore: { $gt: stat.totalScore } });
      me = { rank: higher + 1, pid: stat.pid, score: stat.totalScore, games: stat.gamesPlayed };
    }
  }

  return { ok: true, range, updatedAt, entries, me };
}
