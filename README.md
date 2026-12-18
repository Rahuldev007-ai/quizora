# Quizora — Real-Time Live Quiz Platform

## 1. Overview

Quizora is a real-time, editorial-styled live quiz platform built with React 18, Node.js, Socket.IO, and optional Redis scaling.

- **Players**: Join with a display name, reconnect seamlessly with preserved score and state, answer timed questions, view rank changes, and celebrate on the top-3 podium.
- **Host**: Launch live rooms from saved quizzes, share the join link, monitor live answer progress, advance questions, and end or reset games.
- **Admin**: Sign in with host key protection (with lockout), create/edit up to 20-question quizzes with full validation, and manage quizzes on a responsive dashboard.

## 2. Screenshots

- Join screen (`/`)
- Live Question screen (`/play`)
- Question Result & Leaderboard (`/play`)
- Final Top-3 Podium (`/play`)
- Live Host Control screen (`/admin/host/:id`)
- Admin Dashboard (`/admin`)

## 3. Architecture

```text
Players / Host (React 18 + Vite, CDN)
          │
          ▼
     Load Balancer (WebSocket)
          │
          ▼
  Node.js + Socket.IO (N stateless instances)
          │
          ▼
  Redis (game hash, sorted-set leaderboard, SADD answered, Pub/Sub adapter)
  + Database (persistent quiz definitions & historical results)
```

## 4. How to Run

### Install dependencies

```bash
npm install
cd server && npm install
```

### Run with Memory mode (default, no Redis required)

```bash
# Terminal 1 — Backend (http://localhost:4000)
cd server && npm start

# Terminal 2 — Frontend (http://localhost:5173)
npm run dev
```

### Run with Redis mode

```bash
docker compose up -d
cd server && npm run start:redis
```

### Run two server instances on ports 4000 and 4001

```bash
# Terminal 1
cd server && cross-env STORE=redis PORT=4000 node src/index.js

# Terminal 2
cd server && cross-env STORE=redis PORT=4001 node src/index.js
```

## 5. Game Rules

- **Server-owned clock**: The server sets `endsAt` and rejects answers arriving after `endsAt`.
- **One answer per player**: Enforced atomically per question (`Set` in memory, `SADD` in Redis); duplicate submissions return `already_answered`.
- **Late answers rejected**: Submissions after `endsAt` return `time_up`.
- **Scoring formula**: Correct answers score `MAX_POINTS * (0.5 + 0.5 * (remainingMs / totalMs))` (up to `1000` points).
- **Ties share rank**: Equal scores share the same rank (`1, 2, 2, 4`).
- **Reconnect recovery**: Rejoining with the saved `playerId` restores score, `pid`, running question, `alreadyAnswered`, and `lastResult`.

## 6. Socket.IO Events

| Event | Direction | Payload | Ack |
| --- | --- | --- | --- |
| `host:create` | Host → Server | `{ key, quiz }` | `{ ok: true, totalQuestions }` or `{ ok: false, reason }` |
| `host:status` | Host → Server | `{ key }` | `{ ok: true, hasGame, phase, questionIndex, total, endsAt, serverNow, totalPlayers, answered, title, question }` |
| `host:next` | Host → Server | `{ key }` | `{ ok: true, index }` / `{ ok: true, finished: true }` or `{ ok: false, reason }` |
| `host:end` | Host → Server | `{ key }` | `{ ok: true, finished: true }` or `{ ok: false, reason }` |
| `host:reset` | Host → Server | `{ key }` | `{ ok: true }` or `{ ok: false, reason }` |
| `host:stats` | Server → Host | `{ phase, questionIndex, total, answered, totalPlayers }` | — |
| `player:join` | Player → Server | `{ playerId, name }` | `{ ok: true, pid, score, rank, phase, question, alreadyAnswered, lastResult }` or `{ ok: false, reason, retryAfterMs? }` |
| `player:answer` | Player → Server | `{ choice }` | `{ ok: true, locked: true }` or `{ ok: false, reason }` |
| `player:rank` | Player → Server | `{}` | `{ ok: true, rank, score, total }` or `{ ok: false, reason }` |
| `question` | Server → All | `{ index, total, text, options, endsAt, serverNow, seconds }` | — |
| `result` | Server → All | `{ index, correctIndex, top, isLast }` | — |
| `final` | Server → All | `{ top }` | — |

## 7. DESIGN NOTE: Scaling to 100,000 Concurrent Players

- **Fan-out**: WebSocket-only transport, one shared `"question"` broadcast per round, and the Socket.IO Redis adapter across stateless Node instances (~10,000–20,000 sockets per instance, so 100,000 players need roughly 8–10 instances).
- **Fair timing**: The server owns the clock; `endsAt` is enforced on the server; clients compute and apply their own `serverNow - Date.now()` offset; a 300ms grace delay (`RESULT_DELAY_MS`) before closing absorbs network lag.
- **Idempotent answers**: Redis `SADD` makes "one answer per player per question" atomic across all Node instances, rejecting double taps and replays.
- **Leaderboard**: Redis sorted set (`ZINCRBY`, `ZRANGE`, `ZCOUNT`) keeps rank lookups `O(log N)`; only the top 10 is broadcast once per question, and each player requests `player:rank` after a random 0–1.5s jitter to avoid a post-result spike.
- **Reconnect**: The saved `playerId` restores score and running question; randomized reconnect backoff (`randomizationFactor: 0.8`) plus a per-instance `player:join` guard (>500/sec returns `busy` + `retryAfterMs`) smooths reconnect storms; the join ack carries `lastResult`.
- **Failure and cost control**: Distributed lock-based question closing (`SET ... NX PX 5000` on a 500ms tick) removes any single timer owner; Node instances are stateless behind health checks (`GET /health`); static assets sit on a CDN; per-socket rate limits, tiny payloads, and `perMessageDeflate: false` keep CPU and memory low.

## 8. Load Test Results

Measured on this machine using `node server/scripts/loadTest.js`:

| Players | Store | Join p50 / p95 / p99 | Question p50 / p95 / p99 | Answer p50 / p95 / p99 | Rank p50 / p95 / p99 | Errors | Duplicates Accepted | Server Memory | Total Time |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | `memory` | 3 / 21 / 36 ms | 57 / 92 / 98 ms | 2 / 15 / 32 ms | 1150 / 2275 / 2369 ms | 0 | 0 | 112 MB | 22.19 s |
| TO FILL | `redis` | TO FILL | TO FILL | TO FILL | TO FILL | TO FILL | TO FILL | TO FILL | TO FILL |

> **Honest note**: The single-machine `memory` result above shows the protocol and fan-out design work cleanly at 1,000 concurrent connections on one laptop, **not** at 100,000 players (which requires multiple Node instances, Redis, and distributed load generators).

## 9. Known Limits

- Host key is a shared password checked in the browser for demo purposes.
- Quizzes are stored in browser `localStorage` (production: MongoDB or PostgreSQL).
- No player accounts; identity relies on `localStorage` `playerId`.
- Redis setup uses a single node (production: managed Redis with replicas/sentinel).
- Leaderboard is eventually consistent within an active question and finalized at question close.
- Load test was executed from a single machine against localhost.

## 10. What I Would Do Next

- Persist quizzes and historical match results in a database (PostgreSQL or MongoDB).
- Replace the shared host key with signed host JWT tokens verified on every admin/socket request.
- Shard or bucket leaderboards for 1M+ concurrent players.
- Export Prometheus metrics and build a Grafana dashboard for socket count, event loop lag, and Redis latency.
- Add automated end-to-end browser tests (Playwright) covering full multi-player game flows.
