// End-to-end Socket.IO smoke test verifying all 8 core server checks.
import { io } from "socket.io-client";
import { HOST_KEY, PORT } from "../src/config.js";

const URL = `http://localhost:${PORT}`;
let failed = false;

// Prints PASS or FAIL for a check and tracks failure state.
function check(label, condition) {
  if (condition) {
    console.log(`PASS: ${label}`);
  } else {
    console.error(`FAIL: ${label}`);
    failed = true;
  }
}

// Wraps socket.emit with acknowledgement into a Promise.
function emitAck(socket, event, payload) {
  return new Promise((resolve) => socket.emit(event, payload, resolve));
}

// Connects a WebSocket-only Socket.IO client and waits for connect.
function connectClient() {
  return new Promise((resolve, reject) => {
    const client = io(URL, { transports: ["websocket"] });
    client.once("connect", () => resolve(client));
    client.once("connect_error", reject);
  });
}

// Waits for a specified number of milliseconds.
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Runs all 8 smoke test checks against the running Quizora server.
async function run() {
  const host = await connectClient();
  const pA = await connectClient();
  const pB = await connectClient();
  const pC = await connectClient();

  const quiz = {
    title: "Smoke Test Quiz",
    secondsPerQuestion: 5,
    questions: [
      { text: "What is 2 + 2?", options: ["3", "4", "5", "6"], correctIndex: 1 },
      { text: "Capital of France?", options: ["Rome", "Paris", "Berlin", "Madrid"], correctIndex: 1 },
    ],
  };

  // 1) host:create returns ok, and host:status reports hasGame true
  const createRes = await emitAck(host, "host:create", { key: HOST_KEY, quiz });
  const statusRes = await emitAck(host, "host:status", { key: HOST_KEY });
  check(
    "1) host:create returns ok and host:status returns hasGame true",
    createRes.ok === true && createRes.totalQuestions === 2 && statusRes.hasGame === true
  );

  // 2) 3 players join (including duplicate display names); bad name rejected
  const jA = await emitAck(pA, "player:join", { playerId: "player-aaa-1111", name: "Alice" });
  const jB = await emitAck(pB, "player:join", { playerId: "player-bbb-2222", name: "Sam" });
  const jC = await emitAck(pC, "player:join", { playerId: "player-ccc-3333", name: "Sam" });
  const bad = await emitAck(pC, "player:join", { playerId: "player-bad-4444", name: "X" });
  check(
    "2) 3 players join, duplicate names get different pids, bad name rejected",
    jA.ok && jB.ok && jC.ok && jB.pid && jC.pid && jB.pid !== jC.pid && bad.ok === false
  );

  // 3) host:next broadcasts question without correctIndex
  const qPromise = new Promise((resolve) => pA.once("question", resolve));
  const resultPromise = new Promise((resolve) => pA.once("result", resolve));
  const nextRes = await emitAck(host, "host:next", { key: HOST_KEY });
  const qPayload = await qPromise;
  const conflictRes = await emitAck(host, "host:create", { key: HOST_KEY, quiz });
  check(
    "3) host:next broadcasts question without correctIndex and blocks host:create during question",
    nextRes.ok && qPayload.index === 0 && !("correctIndex" in qPayload) && conflictRes.reason === "game_running"
  );

  // 4) Player A answers correctly, then again -> already_answered
  const a1 = await emitAck(pA, "player:answer", { choice: 1 });
  await sleep(250);
  const a2 = await emitAck(pA, "player:answer", { choice: 1 });
  check("4) Player A first answer ok, second returns already_answered", a1.ok && a1.locked && a2.ok === false && a2.reason === "already_answered");

  // 5) Player B answers after endsAt -> time_up (or not_in_question if timer already closed)
  await sleep(5000);
  const bLate = await emitAck(pB, "player:answer", { choice: 1 });
  check("5) Player B late answer rejected (time_up / not_in_question)", bLate.ok === false && (bLate.reason === "time_up" || bLate.reason === "not_in_question"));

  // 6) Result event leaderboard order: Alice > tied Sams (both rank 2)
  const resPayload = await resultPromise;
  const aliceEntry = resPayload.top.find((p) => p.pid === jA.pid);
  const sam1 = resPayload.top.find((p) => p.pid === jB.pid);
  const sam2 = resPayload.top.find((p) => p.pid === jC.pid);
  check(
    "6) Result leaderboard order is correct and ties share rank",
    resPayload.top[0]?.pid === jA.pid &&
      aliceEntry.score > sam1.score &&
      sam1.rank === 2 &&
      sam2.rank === 2
  );

  // 7) Rejoin of Player A during result phase keeps score, pid, and returns lastResult
  const pA2 = await connectClient();
  const rejoin = await emitAck(pA2, "player:join", { playerId: "player-aaa-1111", name: "Alice" });
  check(
    "7) Player A rejoin keeps score, pid, and returns lastResult",
    rejoin.ok &&
      rejoin.score === aliceEntry.score &&
      rejoin.pid === jA.pid &&
      rejoin.phase === "result" &&
      rejoin.lastResult?.correctIndex === 1
  );

  // 8) Wrong host key rejected (socket and REST), and player:review blocked before finish
  const wrongKey = await emitAck(host, "host:next", { key: "wrong" });
  const unauthRes = await fetch(`${URL}/api/quizzes`, { headers: { "x-host-key": "wrong" } });
  const earlyReview = await emitAck(pA, "player:review", {});
  const finalPromise = new Promise((resolve) => pA.once("final", resolve));
  await emitAck(host, "host:end", { key: HOST_KEY });
  const finalPayload = await finalPromise;
  const finalReview = await emitAck(pA, "player:review", {});
  const zeroScoreInFinal = finalPayload.top.some((p) => p.pid === jB.pid && p.score === 0);
  check(
    "8) Wrong host key rejected, 0-point player in final top, and player:review gated by phase",
    wrongKey.ok === false &&
      wrongKey.reason === "unauthorized" &&
      unauthRes.status === 401 &&
      earlyReview.ok === false &&
      earlyReview.reason === "not_finished" &&
      zeroScoreInFinal &&
      finalReview.ok === true &&
      finalReview.questions?.length === 2
  );

  // 9) Optional MongoDB REST history & review checks (when MongoDB is running)
  const createApi = await fetch(`${URL}/api/quizzes`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-host-key": HOST_KEY },
    body: JSON.stringify(quiz),
  });
  if (createApi.status === 201) {
    const { quiz: savedQuiz } = await createApi.json();
    const c2 = await emitAck(host, "host:create", { key: HOST_KEY, quizId: savedQuiz.id });
    await emitAck(pA, "player:join", { playerId: "player-aaa-1111", name: "Alice" });
    await emitAck(host, "host:next", { key: HOST_KEY });
    await emitAck(pA, "player:answer", { choice: 1 });
    const runningReview = await fetch(`${URL}/api/history/${c2.gameId}`, { headers: { "x-player-id": "player-aaa-1111" } });
    const endRes = await emitAck(host, "host:end", { key: HOST_KEY });
    const histRes = await fetch(`${URL}/api/history`, { headers: { "x-player-id": "player-aaa-1111" } });
    const histJson = await histRes.json();
    const revRes = await fetch(`${URL}/api/history/${endRes.gameId}`, { headers: { "x-player-id": "player-aaa-1111" } });
    const revJson = await revRes.json();
    check(
      "9) MongoDB history & review work and block running game review",
      runningReview.status === 404 &&
        histJson.history?.some((g) => g.gameId === endRes.gameId) &&
        revJson.review?.questions?.[0]?.correct === true &&
        revJson.review?.questions?.[0]?.yourChoice === 1
    );

    // 10) Play a second game, finish twice (idempotent), check global leaderboard gamesPlayed === 2
    const uniqId = `lb-alice-${Date.now()}`;
    const uniqBob = `lb-bob-${Date.now()}`;
    for (let g = 0; g < 2; g++) {
      await emitAck(host, "host:create", { key: HOST_KEY, quizId: savedQuiz.id });
      await emitAck(pA, "player:join", { playerId: uniqId, name: "LB_Alice" });
      await emitAck(pB, "player:join", { playerId: uniqBob, name: "LB_Bob" });
      await emitAck(host, "host:next", { key: HOST_KEY });
      await emitAck(pA, "player:answer", { choice: 1 });
      await emitAck(host, "host:end", { key: HOST_KEY });
    }
    await emitAck(host, "host:end", { key: HOST_KEY });
    await sleep(300);
    const lbRes = await fetch(`${URL}/api/leaderboard?range=all`, { headers: { "x-player-id": uniqId } });
    const lbJson = await lbRes.json();
    const lbAlice = lbJson.entries?.find((e) => e.pid === lbJson.me?.pid);
    check(
      "10) Global leaderboard counts gamesPlayed=2 and ignores duplicate finish",
      lbJson.ok === true && lbJson.me?.games === 2 && lbAlice?.games === 2
    );
  } else {
    console.log("SKIP: 9) MongoDB not running on this machine (503 db_unavailable)");
  }

  [host, pA, pA2, pB, pC].forEach((c) => c.close());
  process.exit(failed ? 1 : 0);
}

run().catch((err) => {
  console.error("FAIL: smokeTest error:", err);
  process.exit(1);
});
