// Core live quiz game orchestration with optional MongoDB persistence.
import { LEADERBOARD_SIZE, RESULT_DELAY_MS, STATS_THROTTLE_MS } from "../config.js";
import { saveAnswersBulk, saveFinalResults, saveGame } from "../db/gameRepo.js";
import { applyGameStats } from "../db/leaderboardRepo.js";
import { getDb } from "../db/mongo.js";
import { getQuiz } from "../db/quizRepo.js";
import { getStore, getStoreType } from "../store/index.js";
import { validateName, validatePlayerId, validateQuiz } from "../validation.js";
import { calculatePoints } from "./scoring.js";

let memoryTimer = null;
let resultTimer = null;
let statsTimer = null;
let lastStatsAt = 0;

// Clears all active question, result, and stats timers.
export async function clearGameTimers() {
  if (memoryTimer) { clearTimeout(memoryTimer); memoryTimer = null; }
  if (resultTimer) { clearTimeout(resultTimer); resultTimer = null; }
  if (statsTimer) { clearTimeout(statsTimer); statsTimer = null; }
}

// Builds the public question payload without exposing correctIndex.
function toPublicQuestion(quiz, index, endsAt) {
  const q = quiz.questions[index];
  return {
    index, total: quiz.questions.length, text: q.text, options: q.options,
    endsAt, serverNow: Date.now(), seconds: quiz.secondsPerQuestion,
  };
}

// Throttles host:stats updates to at most once per second across all phases.
export async function scheduleHostStats(io) {
  const emitNow = async () => {
    lastStatsAt = Date.now();
    statsTimer = null;
    const store = getStore();
    const game = await store.getGame();
    const questionIndex = game ? game.questionIndex : -1;
    const answered = questionIndex >= 0 ? await store.getAnsweredCount(questionIndex) : 0;
    const totalPlayers = await store.getPlayerCount();
    io.to("hosts").emit("host:stats", {
      phase: game ? game.phase : "setup",
      questionIndex, total: game ? game.quiz.questions.length : 0, answered, totalPlayers,
    });
  };
  const elapsed = Date.now() - lastStatsAt;
  if (elapsed >= STATS_THROTTLE_MS) await emitNow();
  else if (!statsTimer) statsTimer = setTimeout(emitNow, STATS_THROTTLE_MS - elapsed);
}

// Creates a live game from quizId (MongoDB) or full quiz fallback when DB is unavailable.
export async function createGame(payload) {
  const store = getStore();
  const current = await store.getGame();
  if (current?.phase === "question") return { ok: false, reason: "game_running" };

  const db = getDb();
  let sourceQuiz = null;
  if (db && payload?.quizId) {
    sourceQuiz = await getQuiz(payload.quizId);
    if (!sourceQuiz) return { ok: false, reason: "quiz_not_found" };
  } else if (!db && payload?.quiz) {
    // Allow full quiz object only as fallback when MongoDB is unavailable.
    sourceQuiz = payload.quiz;
  } else {
    sourceQuiz = payload?.quiz || null;
  }

  const error = validateQuiz(sourceQuiz);
  if (error) return { ok: false, reason: error };

  await clearGameTimers();
  await store.resetGame();
  const cleanQuiz = {
    title: sourceQuiz.title.trim(),
    secondsPerQuestion: Number(sourceQuiz.secondsPerQuestion),
    questions: sourceQuiz.questions.map((q) => ({
      text: q.text.trim(), options: q.options.map((o) => o.trim()), correctIndex: q.correctIndex,
    })),
  };
  const gameId = db
    ? await saveGame({ quizId: payload?.quizId || null, quizSnapshot: cleanQuiz, startedAt: new Date().toISOString() })
    : null;

  await store.setGame({
    gameId, quiz: cleanQuiz, phase: "lobby", questionIndex: -1, endsAt: 0, startedAt: 0, lastResult: null,
  });
  return { ok: true, totalQuestions: cleanQuiz.questions.length, gameId };
}

// Validates and registers a player, preserving score, pid, and lastResult on rejoin.
export async function joinPlayer(playerId, name) {
  const idErr = validatePlayerId(playerId);
  if (idErr) return { ok: false, reason: idErr };
  const nameErr = validateName(name);
  if (nameErr) return { ok: false, reason: nameErr };

  const store = getStore();
  const player = await store.addPlayer(playerId.trim(), { name: name.trim(), score: 0 });
  const [rank, game] = await Promise.all([store.getRank(player.playerId), store.getGame()]);
  if (!game) {
    return {
      ok: true, pid: player.pid, score: player.score, rank,
      phase: "lobby", question: null, alreadyAnswered: false, lastResult: null,
    };
  }
  const active = game.phase === "question" && Date.now() < game.endsAt;
  const question = active ? toPublicQuestion(game.quiz, game.questionIndex, game.endsAt) : null;
  const alreadyAnswered = active ? await store.hasAnswered(game.questionIndex, player.playerId) : false;
  const lastResult = game.phase === "result" || game.phase === "finished" ? game.lastResult : null;
  return {
    ok: true, pid: player.pid, score: player.score, rank,
    phase: game.phase, question, alreadyAnswered, lastResult,
  };
}

// Advances to the next question or finishes the game if none remain.
export async function startQuestion(io) {
  const store = getStore();
  const game = await store.getGame();
  if (!game) return { ok: false, reason: "no_game" };
  if (game.phase !== "lobby" && game.phase !== "result") return { ok: false, reason: "invalid_phase" };
  await clearGameTimers();
  const nextIndex = game.questionIndex + 1;
  if (nextIndex >= game.quiz.questions.length) return finishGame(io);

  const now = Date.now();
  const durationMs = game.quiz.secondsPerQuestion * 1000;
  game.questionIndex = nextIndex;
  game.phase = "question";
  game.startedAt = now;
  game.endsAt = now + durationMs;
  await store.setGame(game);

  if (getStoreType() === "memory") memoryTimer = setTimeout(() => closeQuestion(io, false), durationMs);
  io.emit("question", toPublicQuestion(game.quiz, nextIndex, game.endsAt));
  return { ok: true, index: nextIndex };
}

// Validates an answer in strict order, scores it in live store, and records detail for bulk DB save.
export async function submitAnswer(io, playerId, choice, isRateLimited) {
  const store = getStore();
  if (!playerId || !(await store.getPlayer(playerId))) return { ok: false, reason: "not_joined" };
  const game = await store.getGame();
  if (!game || game.phase !== "question") return { ok: false, reason: "not_in_question" };
  const now = Date.now();
  if (now > game.endsAt) return { ok: false, reason: "time_up" };
  if (!Number.isInteger(choice) || choice < 0 || choice > 3) return { ok: false, reason: "invalid_choice" };
  if (isRateLimited()) return { ok: false, reason: "rate_limited" };
  if (!(await store.markAnswered(game.questionIndex, playerId))) return { ok: false, reason: "already_answered" };

  const currentQ = game.quiz.questions[game.questionIndex];
  const correct = choice === currentQ.correctIndex;
  const points = correct ? calculatePoints(game.endsAt - now, game.quiz.secondsPerQuestion * 1000) : 0;
  if (points > 0) await store.incrementScore(playerId, points);
  if (store.recordAnswer) {
    await store.recordAnswer(game.questionIndex, playerId, {
      choice, correct, points, timeMs: now - game.startedAt,
    });
  }
  await scheduleHostStats(io);
  return { ok: true, locked: true };
}

// Closes the active question, bulk-writes answers in background, and broadcasts result.
export async function closeQuestion(io, immediate = false) {
  const store = getStore();
  const game = await store.getGame();
  if (!game || game.phase !== "question") return;
  await clearGameTimers();
  game.phase = "result";

  const emitResult = async () => {
    resultTimer = null;
    if (game.gameId && getDb() && store.getQuestionAnswers) {
      store.getQuestionAnswers(game.questionIndex)
        .then((ans) => saveAnswersBulk(game.gameId, ans))
        .catch((err) => console.error("Bulk answer save error:", err.message));
    }
    const top = await store.getTopPlayers(LEADERBOARD_SIZE);
    const currentQ = game.quiz.questions[game.questionIndex];
    const isLast = game.questionIndex >= game.quiz.questions.length - 1;
    const payload = { index: game.questionIndex, correctIndex: currentQ.correctIndex, top, isLast };
    game.lastResult = payload;
    await store.setGame(game);
    io.emit("result", payload);
  };

  if (immediate) await emitResult();
  else {
    await store.setGame(game);
    resultTimer = setTimeout(emitResult, RESULT_DELAY_MS);
  }
}

// Distributed 500ms tick in Redis mode: closes expired questions via atomic lock.
export async function checkRedisTick(io) {
  const store = getStore();
  const game = await store.getGame();
  if (!game || game.phase !== "question" || Date.now() < game.endsAt + RESULT_DELAY_MS) return;
  if (store.acquireCloseLock && (await store.acquireCloseLock(game.questionIndex))) {
    await closeQuestion(io, true);
  }
}

// Returns the player's current rank, score, and total players.
export async function getRank(playerId) {
  const store = getStore();
  const player = await store.getPlayer(playerId);
  if (!player) return { ok: false, reason: "not_joined" };
  const [rank, total] = await Promise.all([store.getRank(playerId), store.getPlayerCount()]);
  return { ok: true, rank, score: player.score, total };
}

// Returns per-player answer review for a finished game; blocks running games.
export async function getPlayerReview(playerId) {
  const store = getStore();
  const player = await store.getPlayer(playerId);
  if (!player) return { ok: false, reason: "not_joined" };
  const game = await store.getGame();
  if (!game || game.phase !== "finished") {
    return { ok: false, reason: "not_finished" };
  }

  const [rank, total] = await Promise.all([store.getRank(playerId), store.getPlayerCount()]);
  const allAnswers = await Promise.all(
    game.quiz.questions.map((_, idx) =>
      store.getQuestionAnswers ? store.getQuestionAnswers(idx) : Promise.resolve([])
    )
  );

  let correctCount = 0;
  let wrongCount = 0;
  let skippedCount = 0;
  const questions = game.quiz.questions.map((q, index) => {
    const mine = allAnswers[index].find((a) => a.playerId === playerId);
    if (!mine) {
      skippedCount += 1;
      return {
        index, text: q.text, options: q.options, correctIndex: q.correctIndex,
        yourChoice: null, correct: null, points: 0,
      };
    }
    if (mine.correct) correctCount += 1;
    else wrongCount += 1;
    return {
      index, text: q.text, options: q.options, correctIndex: q.correctIndex,
      yourChoice: mine.choice, correct: Boolean(mine.correct), points: mine.points,
    };
  });

  return {
    ok: true, title: game.quiz.title, score: player.score, rank, total,
    correctCount, wrongCount, skippedCount, questions,
  };
}

// Ends the game, saves final results/stats to MongoDB, and broadcasts "final" with gameId.
export async function finishGame(io) {
  const store = getStore();
  const game = await store.getGame();
  if (!game) return { ok: false, reason: "no_game" };
  const wasInQuestion = game.phase === "question";
  await clearGameTimers();
  game.phase = "finished";

  const allAnswersByQ = await Promise.all(
    game.quiz.questions.map((_, idx) =>
      store.getQuestionAnswers ? store.getQuestionAnswers(idx) : Promise.resolve([])
    )
  );
  if (wasInQuestion && game.gameId && getDb()) {
    await saveAnswersBulk(game.gameId, allAnswersByQ[game.questionIndex] || []);
  }
  const allPlayers = store.getAllPlayers ? await store.getAllPlayers() : [];
  const top = allPlayers.slice(0, LEADERBOARD_SIZE).map(({ pid, name, score, rank }) => ({
    pid, name, score, rank,
  }));
  const playerCount = allPlayers.length;
  game.lastResult = top;
  await store.setGame(game);

  if (game.gameId && getDb()) {
    const finishedAt = new Date().toISOString();
    await saveFinalResults(game.gameId, top, playerCount, allPlayers);
    const flatAnswers = allAnswersByQ.flat();
    console.log(`game saved ${game.gameId} players=${playerCount} answers=${flatAnswers.length}`);
    applyGameStats(game.gameId, finishedAt, allPlayers, flatAnswers)
      .catch((err) => console.error("applyGameStats error:", err.message));
  }
  if (store.expireAll) await store.expireAll();
  io.emit("final", { top, gameId: game.gameId || null });
  return { ok: true, finished: true, gameId: game.gameId || null };
}

// Returns current game status for host recovery after refresh or reconnect.
export async function getHostStatus() {
  const store = getStore();
  const game = await store.getGame();
  if (!game) return { ok: true, hasGame: false };
  const totalPlayers = await store.getPlayerCount();
  const answered = game.questionIndex >= 0 ? await store.getAnsweredCount(game.questionIndex) : 0;
  const active = game.phase === "question" && Date.now() < game.endsAt;
  const question = active ? toPublicQuestion(game.quiz, game.questionIndex, game.endsAt) : null;
  return {
    ok: true, hasGame: true, phase: game.phase, questionIndex: game.questionIndex,
    total: game.quiz.questions.length, endsAt: game.endsAt, serverNow: Date.now(),
    totalPlayers, answered, title: game.quiz.title, question,
  };
}

// Force-resets all active timers and game state for the host.
export async function resetGame() {
  await clearGameTimers();
  await getStore().resetGame();
  return { ok: true };
}
