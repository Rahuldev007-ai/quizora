// Socket lifecycle hook managing connection, reconnect recovery, visibility resync, and answers.
import { useCallback, useEffect, useReducer, useRef } from "react";
import { RANK_DELAY_MAX_MS } from "../config/constants";
import { clearPlayer } from "../services/playerService";
import { socket } from "../services/socket";

const INITIAL_STATE = {
  connection: "connecting",
  phase: "lobby",
  myPid: null,
  question: null,
  offsetMs: 0,
  selected: null,
  locked: false,
  message: "",
  result: null,
  myRank: null,
  final: null,
  gameId: null,
  review: null,
  reviewLoading: false,
  reviewError: "",
};

// Pure reducer handling socket connection, reconnect state, and quiz phases.
function quizReducer(state, action) {
  switch (action.type) {
    case "CONNECTION":
      return { ...state, connection: action.connection };
    case "JOINED": {
      const hasResult = action.phase === "result" && action.lastResult;
      const hasFinal = action.phase === "finished" && action.lastResult;
      return {
        ...state,
        connection: "online",
        myPid: action.pid || state.myPid,
        phase: action.phase,
        myRank: { rank: action.rank, score: action.score, total: state.myRank?.total || 0 },
        question: action.question || state.question,
        offsetMs: action.question ? action.question.serverNow - Date.now() : state.offsetMs,
        locked: Boolean(action.alreadyAnswered),
        result: hasResult ? action.lastResult : state.result,
        final: hasFinal ? action.lastResult : state.final,
        message: hasResult ? "You reconnected. Here is the latest result." : "",
      };
    }
    case "QUESTION":
      return {
        ...state,
        phase: "question",
        question: action.question,
        offsetMs: action.question.serverNow - Date.now(),
        selected: null,
        locked: false,
        message: "",
        result: null,
      };
    case "ANSWER_LOCK":
      return { ...state, selected: action.choice, locked: true, message: "" };
    case "ANSWER_REJECT":
      return {
        ...state,
        locked: action.keepLocked,
        selected: action.keepLocked ? state.selected : null,
        message: action.message,
      };
    case "RESULT":
      return { ...state, phase: "result", result: action.result, message: "" };
    case "RANK":
      return { ...state, myRank: action.myRank };
    case "FINAL":
      return { ...state, phase: "finished", final: action.final, gameId: action.gameId || null, message: "" };
    case "REVIEW_LOADING":
      return { ...state, reviewLoading: true, reviewError: "" };
    case "REVIEW_OK":
      return { ...state, reviewLoading: false, review: action.review, reviewError: "" };
    case "REVIEW_ERR":
      return { ...state, reviewLoading: false, reviewError: action.error };
    default:
      return state;
  }
}

// Connects the player socket, resyncs on visibility/reconnect, and exposes answer/leave.
export default function useQuizSocket(player, onInvalid) {
  const [state, dispatch] = useReducer(quizReducer, INITIAL_STATE);
  const rankTimerRef = useRef(null);
  const reviewTimerRef = useRef(null);

  // Requests the player's full answer review from the server.
  const requestReview = useCallback(() => {
    if (!socket.connected) {
      dispatch({ type: "REVIEW_ERR", error: "Could not load your results. Try again." });
      return;
    }
    dispatch({ type: "REVIEW_LOADING" });
    socket.emit("player:review", {}, (ack) => {
      if (ack?.ok) dispatch({ type: "REVIEW_OK", review: ack });
      else dispatch({ type: "REVIEW_ERR", error: "Could not load your results. Try again." });
    });
  }, []);

  useEffect(() => {
    if (!player) return undefined;

    // Requests player:rank after a random jitter to avoid burst traffic.
    function scheduleRankFetch() {
      window.clearTimeout(rankTimerRef.current);
      rankTimerRef.current = window.setTimeout(() => {
        socket.emit("player:rank", {}, (ack) => {
          if (ack?.ok) dispatch({ type: "RANK", myRank: ack });
        });
      }, Math.random() * RANK_DELAY_MAX_MS);
    }

    // Requests player:review after a random jitter when the game finishes.
    function scheduleReviewFetch() {
      window.clearTimeout(reviewTimerRef.current);
      reviewTimerRef.current = window.setTimeout(requestReview, Math.random() * RANK_DELAY_MAX_MS);
    }

    const emitJoin = () => {
      socket.emit("player:join", { playerId: player.playerId, name: player.name }, (ack) => {
        if (ack?.reason === "busy") {
          // Smooths reconnect storms by backing off when the server asks to retry.
          window.setTimeout(emitJoin, ack.retryAfterMs || 1000);
          return;
        }
        if (!ack?.ok) {
          clearPlayer();
          onInvalid?.();
          return;
        }
        dispatch({ type: "JOINED", ...ack });
        if (ack.phase === "finished") scheduleReviewFetch();
      });
    };

    const onVisibility = () => {
      if (document.visibilityState !== "visible") return;
      if (!socket.connected) socket.connect();
      else emitJoin();
    };

    const onDisconnect = () => dispatch({ type: "CONNECTION", connection: "reconnecting" });
    const onReconnectAttempt = () => dispatch({ type: "CONNECTION", connection: "reconnecting" });
    const onReconnectFailed = () => dispatch({ type: "CONNECTION", connection: "offline" });
    const onQuestion = (question) => dispatch({ type: "QUESTION", question });
    const onResult = (result) => { dispatch({ type: "RESULT", result }); scheduleRankFetch(); };
    const onFinal = ({ top, gameId }) => {
      dispatch({ type: "FINAL", final: top, gameId });
      scheduleRankFetch();
      scheduleReviewFetch();
    };

    socket.on("connect", emitJoin);
    socket.on("disconnect", onDisconnect);
    socket.on("question", onQuestion);
    socket.on("result", onResult);
    socket.on("final", onFinal);
    socket.io.on("reconnect_attempt", onReconnectAttempt);
    socket.io.on("reconnect_failed", onReconnectFailed);
    document.addEventListener("visibilitychange", onVisibility);
    socket.connect();

    return () => {
      window.clearTimeout(rankTimerRef.current);
      window.clearTimeout(reviewTimerRef.current);
      document.removeEventListener("visibilitychange", onVisibility);
      socket.off("connect", emitJoin);
      socket.off("disconnect", emitJoin);
      socket.off("disconnect", onDisconnect);
      socket.off("question", onQuestion);
      socket.off("result", onResult);
      socket.off("final", onFinal);
      socket.io.off("reconnect_attempt", onReconnectAttempt);
      socket.io.off("reconnect_failed", onReconnectFailed);
      socket.disconnect();
    };
  }, [player, onInvalid, requestReview]);

  // Optimistically locks the chosen option and emits player:answer to the server.
  const answer = useCallback((choice) => {
    if (state.connection !== "online" || state.locked || !state.question) return;
    if (Date.now() + state.offsetMs > state.question.endsAt) return;
    dispatch({ type: "ANSWER_LOCK", choice });
    socket.emit("player:answer", { choice }, (ack) => {
      if (ack?.ok) return;
      if (ack?.reason === "time_up") {
        dispatch({ type: "ANSWER_REJECT", keepLocked: true, message: "Time is up." });
      } else if (ack?.reason === "already_answered") {
        dispatch({ type: "ANSWER_REJECT", keepLocked: true, message: "" });
      } else {
        dispatch({ type: "ANSWER_REJECT", keepLocked: false, message: "Could not send your answer. Try again." });
      }
    });
  }, [state.connection, state.locked, state.question, state.offsetMs]);

  // Clears saved player identity and disconnects the socket.
  const leave = useCallback(() => {
    clearPlayer();
    socket.disconnect();
  }, []);

  return { ...state, answer, leave, requestReview };
}
