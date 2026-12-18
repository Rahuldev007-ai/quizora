// Socket.IO event handlers for player actions with global join-storm guard.
import {
  getPlayerReview,
  getRank,
  joinPlayer,
  scheduleHostStats,
  submitAnswer,
} from "../game/gameService.js";

const JOIN_LIMIT_PER_SEC = 500;
let joinWindowStart = Date.now();
let joinCount = 0;

// Smooths reconnect storms by rejecting >500 player:join events/sec on one instance.
function isJoinBusy() {
  const now = Date.now();
  if (now - joinWindowStart >= 1000) {
    joinWindowStart = now;
    joinCount = 0;
  }
  joinCount += 1;
  return joinCount > JOIN_LIMIT_PER_SEC;
}

// Safely invokes an acknowledgement callback if the client provided one.
function safeAck(ack, payload) {
  if (typeof ack === "function") ack(payload);
}

// Registers player:join, player:answer, player:rank, and disconnect handlers.
export function registerPlayerHandlers(io, socket, rateLimiter) {
  // Registers or reconnects a player and returns current game/question state.
  socket.on("player:join", async (payload, ack) => {
    try {
      if (isJoinBusy()) {
        const retryAfterMs = 500 + Math.floor(Math.random() * 2500);
        return safeAck(ack, { ok: false, reason: "busy", retryAfterMs });
      }
      const playerId = payload?.playerId;
      const name = payload?.name;
      const result = await joinPlayer(playerId, name);
      if (result.ok) {
        socket.data.playerId = playerId.trim();
        if (result.phase === "lobby") await scheduleHostStats(io);
      }
      safeAck(ack, result);
    } catch (err) {
      console.error("player:join error:", err);
      safeAck(ack, { ok: false, reason: "server_error" });
    }
  });

  // Submits a player's answer choice for the active question.
  socket.on("player:answer", async (payload, ack) => {
    try {
      const result = await submitAnswer(
        io,
        socket.data.playerId,
        payload?.choice,
        () => rateLimiter.isLimited(socket.id)
      );
      safeAck(ack, result);
    } catch (err) {
      console.error("player:answer error:", err);
      safeAck(ack, { ok: false, reason: "server_error" });
    }
  });

  // Returns the player's current rank, score, and total player count.
  socket.on("player:rank", async (_payload, ack) => {
    try {
      safeAck(ack, await getRank(socket.data.playerId));
    } catch (err) {
      console.error("player:rank error:", err);
      safeAck(ack, { ok: false, reason: "server_error" });
    }
  });

  // Returns full answer review only after the game phase is "finished".
  socket.on("player:review", async (_payload, ack) => {
    try {
      safeAck(ack, await getPlayerReview(socket.data.playerId));
    } catch (err) {
      console.error("player:review error:", err);
      safeAck(ack, { ok: false, reason: "server_error" });
    }
  });

  // Cleans up per-socket rate-limit state on disconnect.
  socket.on("disconnect", () => {
    rateLimiter.clear(socket.id);
  });
}
