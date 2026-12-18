// Express REST API routes for quiz CRUD (host) and game history/reviews (player).
import express from "express";
import { ObjectId } from "mongodb";
import { HOST_KEY } from "../config.js";
import { getGameReview, getHistory } from "../db/gameRepo.js";
import { getLeaderboard } from "../db/leaderboardRepo.js";
import { getDb } from "../db/mongo.js";
import { deleteQuiz, getQuiz, listQuizzes, saveQuiz } from "../db/quizRepo.js";
import { validatePlayerId } from "../validation.js";

const router = express.Router();
const ipHits = new Map();

// Limits each IP to 60 API requests per minute.
function rateLimitIp(req, res, next) {
  const ip = req.ip || "unknown";
  const now = Date.now();
  const entry = ipHits.get(ip) || { count: 0, start: now };
  if (now - entry.start >= 60000) {
    entry.count = 0;
    entry.start = now;
  }
  entry.count += 1;
  ipHits.set(ip, entry);
  if (entry.count > 60) return res.status(429).json({ ok: false, reason: "rate_limited" });
  next();
}

// Ensures MongoDB is connected before handling DB-backed routes.
function requireDb(_req, res, next) {
  if (!getDb()) return res.status(503).json({ ok: false, reason: "db_unavailable" });
  next();
}

// Verifies the x-host-key header matches HOST_KEY.
function requireHost(req, res, next) {
  if (req.get("x-host-key") !== HOST_KEY) {
    return res.status(401).json({ ok: false, reason: "unauthorized" });
  }
  next();
}

// Validates the x-player-id header (8 to 64 characters).
function requirePlayer(req, res, next) {
  const playerId = req.get("x-player-id");
  if (validatePlayerId(playerId)) {
    return res.status(400).json({ ok: false, reason: "invalid_player_id" });
  }
  req.playerId = playerId.trim();
  next();
}

router.use(express.json({ limit: "100kb" }), rateLimitIp);

// Lists all quizzes for the host dashboard.
router.get("/quizzes", requireHost, requireDb, async (_req, res) => {
  res.json({ ok: true, quizzes: await listQuizzes() });
});

// Fetches a single quiz by id.
router.get("/quizzes/:id", requireHost, requireDb, async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ ok: false, reason: "invalid_id" });
  const quiz = await getQuiz(req.params.id);
  if (!quiz) return res.status(404).json({ ok: false, reason: "not_found" });
  res.json({ ok: true, quiz });
});

// Creates a new quiz after server-side validation.
router.post("/quizzes", requireHost, requireDb, async (req, res) => {
  const { quiz, error } = await saveQuiz(req.body);
  if (error) return res.status(400).json({ ok: false, reason: error });
  res.status(201).json({ ok: true, quiz });
});

// Updates an existing quiz after server-side validation.
router.put("/quizzes/:id", requireHost, requireDb, async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ ok: false, reason: "invalid_id" });
  const { quiz, error } = await saveQuiz({ ...req.body, id: req.params.id });
  if (error) return res.status(400).json({ ok: false, reason: error });
  res.json({ ok: true, quiz });
});

// Deletes a quiz by id.
router.delete("/quizzes/:id", requireHost, requireDb, async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ ok: false, reason: "invalid_id" });
  const deleted = await deleteQuiz(req.params.id);
  if (!deleted) return res.status(404).json({ ok: false, reason: "not_found" });
  res.json({ ok: true });
});

// Returns finished game history for the requesting player.
router.get("/history", requirePlayer, requireDb, async (req, res) => {
  const history = await getHistory(req.playerId);
  res.json({ ok: true, history });
});

// Returns question-by-question review for a finished game.
router.get("/history/:gameId", requirePlayer, requireDb, async (req, res) => {
  if (!ObjectId.isValid(req.params.gameId)) return res.status(400).json({ ok: false, reason: "invalid_id" });
  const review = await getGameReview(req.params.gameId, req.playerId);
  if (!review) return res.status(404).json({ ok: false, reason: "not_found" });
  res.json({ ok: true, review });
});

// Returns cached all-time or weekly global leaderboard with optional player rank.
router.get("/leaderboard", requireDb, async (req, res) => {
  const range = req.query.range || "all";
  if (range !== "all" && range !== "week") {
    return res.status(400).json({ ok: false, reason: "invalid_range" });
  }
  const rawLimit = Number(req.query.limit || 50);
  const limit = Number.isInteger(rawLimit) ? Math.min(100, Math.max(1, rawLimit)) : 50;
  const rawPlayerId = req.get("x-player-id");
  const playerId = rawPlayerId && !validatePlayerId(rawPlayerId) ? rawPlayerId.trim() : null;
  res.json(await getLeaderboard(range, limit, playerId));
});

export default router;
