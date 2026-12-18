// Host socket hook managing live game lifecycle, recovery via host:status, and fallback sync.
import { useCallback, useEffect, useReducer, useRef } from "react";
import { HOST_KEY, HOST_STATS_FALLBACK_MS } from "../config/constants";
import { socket } from "../services/socket";

const INITIAL_STATE = {
  connection: "connecting",
  phase: "setup",
  stats: { answered: 0, totalPlayers: 0, questionIndex: -1, total: 0 },
  question: null,
  offsetMs: 0,
  result: null,
  final: null,
  busy: false,
  error: "",
};

const ERROR_MESSAGES = {
  unauthorized: "Invalid host key.",
  bad_key: "Invalid host key.",
  game_running: "A question is currently running. End or reset the game first.",
  no_game: "No active game found.",
  invalid_phase: "Cannot advance from the current phase.",
};

// Pure reducer updating host connection, phase, stats, and errors.
function hostReducer(state, action) {
  switch (action.type) {
    case "CONNECTION":
      return { ...state, connection: action.connection };
    case "BUSY":
      return { ...state, busy: action.busy, error: action.clearError ? "" : state.error };
    case "ERROR":
      return { ...state, busy: false, error: action.error };
    case "STATUS":
      if (!action.status?.hasGame) return { ...state, connection: "online", phase: "setup" };
      return {
        ...state,
        connection: "online",
        phase: action.status.phase,
        stats: {
          answered: action.status.answered || 0,
          totalPlayers: action.status.totalPlayers || 0,
          questionIndex: action.status.questionIndex ?? -1,
          total: action.status.total || 0,
        },
        question: action.status.question || state.question,
        offsetMs: action.status.serverNow - Date.now(),
      };
    case "CREATED":
      return {
        ...state,
        busy: false,
        phase: "lobby",
        error: "",
        stats: { answered: 0, totalPlayers: 0, questionIndex: -1, total: action.totalQuestions },
      };
    case "STATS":
      return { ...state, stats: action.stats };
    case "QUESTION":
      return {
        ...state,
        busy: false,
        phase: "question",
        question: action.question,
        offsetMs: action.question.serverNow - Date.now(),
        result: null,
        stats: { ...state.stats, answered: 0, questionIndex: action.question.index, total: action.question.total },
      };
    case "RESULT":
      return { ...state, busy: false, phase: "result", result: action.result };
    case "FINAL":
      return { ...state, busy: false, phase: "finished", final: action.final };
    case "RESET":
      return { ...INITIAL_STATE, connection: state.connection };
    default:
      return state;
  }
}

// Connects the host socket, restores state on reconnect, and exposes host actions.
export default function useHostSocket(quiz, hostKey = HOST_KEY) {
  const [state, dispatch] = useReducer(hostReducer, INITIAL_STATE);
  const lastStatsRef = useRef(Date.now());

  useEffect(() => {
    const syncStatus = () => {
      socket.emit("host:status", { key: hostKey }, (ack) => {
        if (ack?.ok) dispatch({ type: "STATUS", status: ack });
      });
    };
    const onDisconnect = () => dispatch({ type: "CONNECTION", connection: "reconnecting" });
    const onReconnectAttempt = () => dispatch({ type: "CONNECTION", connection: "reconnecting" });
    const onReconnectFailed = () => dispatch({ type: "CONNECTION", connection: "offline" });
    const onStats = (stats) => {
      lastStatsRef.current = Date.now();
      dispatch({ type: "STATS", stats });
    };
    const onQuestion = (question) => dispatch({ type: "QUESTION", question });
    const onResult = (result) => dispatch({ type: "RESULT", result });
    const onFinal = ({ top }) => dispatch({ type: "FINAL", final: top });

    socket.on("connect", syncStatus);
    socket.on("disconnect", onDisconnect);
    socket.on("host:stats", onStats);
    socket.on("question", onQuestion);
    socket.on("result", onResult);
    socket.on("final", onFinal);
    socket.io.on("reconnect_attempt", onReconnectAttempt);
    socket.io.on("reconnect_failed", onReconnectFailed);
    socket.connect();

    const fallback = window.setInterval(() => {
      if (socket.connected && Date.now() - lastStatsRef.current >= HOST_STATS_FALLBACK_MS) {
        lastStatsRef.current = Date.now();
        syncStatus();
      }
    }, HOST_STATS_FALLBACK_MS);

    return () => {
      window.clearInterval(fallback);
      socket.off("connect", syncStatus);
      socket.off("disconnect", onDisconnect);
      socket.off("host:stats", onStats);
      socket.off("question", onQuestion);
      socket.off("result", onResult);
      socket.off("final", onFinal);
      socket.io.off("reconnect_attempt", onReconnectAttempt);
      socket.io.off("reconnect_failed", onReconnectFailed);
      socket.disconnect();
    };
  }, [hostKey]);

  // Creates the live game on the server using the saved quizId.
  const createGame = useCallback(() => {
    if (!quiz || state.busy) return;
    dispatch({ type: "BUSY", busy: true, clearError: true });
    socket.emit("host:create", { key: hostKey, quizId: quiz.id }, (ack) => {
      if (ack?.ok) dispatch({ type: "CREATED", totalQuestions: ack.totalQuestions });
      else dispatch({ type: "ERROR", error: ERROR_MESSAGES[ack?.reason] || ack?.reason || "Could not create game." });
    });
  }, [quiz, hostKey, state.busy]);

  // Advances to the next question or final leaderboard.
  const nextQuestion = useCallback(() => {
    if (state.busy || state.phase === "question") return;
    dispatch({ type: "BUSY", busy: true, clearError: true });
    socket.emit("host:next", { key: hostKey }, (ack) => {
      if (ack?.ok) dispatch({ type: "BUSY", busy: false });
      else dispatch({ type: "ERROR", error: ERROR_MESSAGES[ack?.reason] || ack?.reason || "Could not advance." });
    });
  }, [hostKey, state.busy, state.phase]);

  // Ends the live quiz immediately.
  const endQuiz = useCallback(() => {
    dispatch({ type: "BUSY", busy: true, clearError: true });
    socket.emit("host:end", { key: hostKey }, (ack) => {
      if (!ack?.ok) dispatch({ type: "ERROR", error: ERROR_MESSAGES[ack?.reason] || "Could not end quiz." });
    });
  }, [hostKey]);

  // Force-resets the server game back to setup phase.
  const resetGame = useCallback(() => {
    dispatch({ type: "BUSY", busy: true, clearError: true });
    socket.emit("host:reset", { key: hostKey }, (ack) => {
      if (ack?.ok) dispatch({ type: "RESET" });
      else dispatch({ type: "ERROR", error: "Could not reset game." });
    });
  }, [hostKey]);

  return { ...state, createGame, nextQuestion, endQuiz, resetGame };
}
