// Socket.IO event handlers for host actions (create, status, next, end, reset).
import { HOST_KEY } from "../config.js";
import {
  createGame,
  finishGame,
  getHostStatus,
  resetGame,
  startQuestion,
} from "../game/gameService.js";

// Safely invokes an acknowledgement callback if the client provided one.
function safeAck(ack, payload) {
  if (typeof ack === "function") ack(payload);
}

// Verifies that the payload includes the matching HOST_KEY.
function isAuthorized(payload) {
  return Boolean(payload && typeof payload.key === "string" && payload.key.trim() === HOST_KEY);
}

// Registers host:create, host:status, host:next, host:end, and host:reset handlers.
export function registerHostHandlers(io, socket) {
  // Creates a new quiz game in lobby phase and joins the hosts room.
  socket.on("host:create", async (payload, ack) => {
    try {
      if (!isAuthorized(payload)) return safeAck(ack, { ok: false, reason: "unauthorized" });
      const result = await createGame(payload);
      if (result.ok) socket.join("hosts");
      safeAck(ack, result);
    } catch (err) {
      console.error("host:create error:", err);
      safeAck(ack, { ok: false, reason: "server_error" });
    }
  });

  // Joins the hosts room and returns current game status for recovery.
  socket.on("host:status", async (payload, ack) => {
    try {
      if (!isAuthorized(payload)) return safeAck(ack, { ok: false, reason: "unauthorized" });
      socket.join("hosts");
      safeAck(ack, await getHostStatus());
    } catch (err) {
      console.error("host:status error:", err);
      safeAck(ack, { ok: false, reason: "server_error" });
    }
  });

  // Starts the next question or finishes the game if none remain.
  socket.on("host:next", async (payload, ack) => {
    try {
      if (!isAuthorized(payload)) return safeAck(ack, { ok: false, reason: "unauthorized" });
      safeAck(ack, await startQuestion(io));
    } catch (err) {
      console.error("host:next error:", err);
      safeAck(ack, { ok: false, reason: "server_error" });
    }
  });

  // Ends the quiz immediately and broadcasts the final leaderboard.
  socket.on("host:end", async (payload, ack) => {
    try {
      if (!isAuthorized(payload)) return safeAck(ack, { ok: false, reason: "unauthorized" });
      safeAck(ack, await finishGame(io));
    } catch (err) {
      console.error("host:end error:", err);
      safeAck(ack, { ok: false, reason: "server_error" });
    }
  });

  // Force-resets the active game state.
  socket.on("host:reset", async (payload, ack) => {
    try {
      if (!isAuthorized(payload)) return safeAck(ack, { ok: false, reason: "unauthorized" });
      safeAck(ack, await resetGame());
    } catch (err) {
      console.error("host:reset error:", err);
      safeAck(ack, { ok: false, reason: "server_error" });
    }
  });
}
