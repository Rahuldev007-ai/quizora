// Socket.IO load test measuring join, question fan-out, answer, and rank latencies.
import { io } from "socket.io-client";
import { HOST_KEY } from "../src/config.js";

// Parses CLI flags (--players, --ramp, --seconds, --url) with defaults.
function parseArgs() {
  const args = process.argv.slice(2);
  const get = (flag, fallback) => {
    const idx = args.indexOf(flag);
    return idx >= 0 && args[idx + 1] ? args[idx + 1] : fallback;
  };
  return {
    players: Number(get("--players", 1000)),
    ramp: Number(get("--ramp", 10)),
    seconds: Number(get("--seconds", 10)),
    url: get("--url", "http://localhost:4000"),
  };
}

// Computes p50, p95, and p99 percentiles in milliseconds.
function percentiles(values) {
  if (!values.length) return { p50: 0, p95: 0, p99: 0 };
  const sorted = [...values].sort((a, b) => a - b);
  const at = (p) => Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))]);
  return { p50: at(0.5), p95: at(0.95), p99: at(0.99) };
}

// Emits a Socket.IO event and resolves with ack + round-trip duration in ms.
function emitTimed(socket, event, payload) {
  const t0 = performance.now();
  return new Promise((resolve) => {
    socket.emit(event, payload, (ack) => resolve({ ack, ms: performance.now() - t0 }));
  });
}

// Connects one player socket and joins with a unique playerId and name.
function connectAndJoin(url, idx, joinLatencies, errors) {
  return new Promise((resolve) => {
    const client = io(url, { transports: ["websocket"] });
    client.once("connect_error", () => { errors.count += 1; resolve(null); });
    client.once("connect", async () => {
      const attempt = async () => {
        const { ack, ms } = await emitTimed(client, "player:join", {
          playerId: `load-player-${idx}-${Date.now()}`,
          name: `Player_${idx}`,
        });
        if (ack?.reason === "busy") {
          setTimeout(attempt, ack.retryAfterMs || 800);
          return;
        }
        if (ack?.ok) joinLatencies.push(ms);
        else errors.count += 1;
        resolve(client);
      };
      attempt();
    });
  });
}

// Runs the full load test and prints latency percentiles and pass/fail status.
async function run() {
  const opts = parseArgs();
  const testStart = performance.now();
  const joinMs = [], qMs = [], ansMs = [], rankMs = [];
  const errors = { count: 0 };
  let dupAccepted = 0;

  const host = io(opts.url, { transports: ["websocket"] });
  await new Promise((res) => host.once("connect", res));
  const quiz = {
    title: "Load Test Quiz",
    secondsPerQuestion: opts.seconds,
    questions: [{ text: "Load test question one?", options: ["A", "B", "C", "D"], correctIndex: 0 }],
  };
  await emitTimed(host, "host:create", { key: HOST_KEY, quiz });

  const clients = [];
  const stepMs = (opts.ramp * 1000) / Math.max(1, opts.players);
  for (let i = 0; i < opts.players; i++) {
    clients.push(connectAndJoin(opts.url, i, joinMs, errors));
    if (stepMs >= 1) await new Promise((r) => setTimeout(r, stepMs));
  }
  const connected = (await Promise.all(clients)).filter(Boolean);

  let qStart = 0;
  const qPromises = connected.map((c) => new Promise((res) => c.once("question", () => { qMs.push(performance.now() - qStart); res(); })));
  const rPromises = connected.map((c) => new Promise((res) => c.once("result", res)));

  qStart = performance.now();
  await emitTimed(host, "host:next", { key: HOST_KEY });
  await Promise.all(qPromises);

  const ansMaxDelay = Math.max(600, (opts.seconds - 2) * 1000);
  await Promise.all(connected.map(async (c, idx) => {
    await new Promise((r) => setTimeout(r, 500 + Math.random() * (ansMaxDelay - 500)));
    const { ack, ms } = await emitTimed(c, "player:answer", { choice: idx % 4 });
    if (ack?.ok) ansMs.push(ms);
    else errors.count += 1;
    if (idx < 10) {
      await new Promise((r) => setTimeout(r, 250));
      const dup = await emitTimed(c, "player:answer", { choice: idx % 4 });
      if (dup.ack?.ok) dupAccepted += 1;
    }
  }));

  await Promise.all(rPromises);
  await Promise.all(connected.map(async (c) => {
    await new Promise((r) => setTimeout(r, Math.random() * 1500));
    const { ack, ms } = await emitTimed(c, "player:rank", {});
    if (ack?.ok) rankMs.push(ms);
    else errors.count += 1;
  }));

  let health = {};
  try { health = await (await fetch(`${opts.url}/health`)).json(); } catch {}
  const ansP = percentiles(ansMs);
  console.table({
    playersConnected: connected.length,
    store: health.store || "unknown",
    join: percentiles(joinMs),
    questionDelivery: percentiles(qMs),
    answerAck: ansP,
    rankAck: percentiles(rankMs),
    errors: errors.count,
    duplicateAccepted: dupAccepted,
    serverMemoryMb: health.memoryMb ?? "n/a",
    totalTimeSec: ((performance.now() - testStart) / 1000).toFixed(2),
  });
  console.log("Reminder: One machine can only open about 28,000 connections to one address. Raise the open file limit (ulimit -n 65535 on Linux/macOS).");

  [host, ...connected].forEach((c) => c.close());
  const failed = dupAccepted > 0 || qMs.length < connected.length || ansP.p95 > 1000;
  process.exit(failed ? 1 : 0);
}

run().catch((err) => { console.error(err); process.exit(1); });
