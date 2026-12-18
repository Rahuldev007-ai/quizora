// HTTP and Socket.IO server entry point with optional Redis adapter and MongoDB persistence.
import "dotenv/config";
import http from "node:http";
import { createAdapter } from "@socket.io/redis-adapter";
import cors from "cors";
import express from "express";
import { Server } from "socket.io";
import { ANSWER_RATE_LIMIT_MS, CLIENT_ORIGIN, PORT as DEFAULT_PORT } from "./config.js";
import { closeMongo, connectMongo, getDb } from "./db/mongo.js";
import { checkRedisTick, clearGameTimers } from "./game/gameService.js";
import apiRouter from "./routes/api.js";
import { registerHostHandlers } from "./sockets/hostHandlers.js";
import { registerPlayerHandlers } from "./sockets/playerHandlers.js";
import { closeStore, getStore, getStoreType, initStore } from "./store/index.js";
import { createRateLimiter } from "./utils/rateLimit.js";

const PORT = Number(process.env.PORT) || DEFAULT_PORT;
const { storeType, pubClient, subClient } = await initStore();
await connectMongo();

const app = express();
app.use(cors({ origin: CLIENT_ORIGIN }));
app.use("/api", apiRouter);

// Health check endpoint reporting store mode, MongoDB status, player count, uptime, and memory.
app.get("/health", async (_req, res) => {
  const players = await getStore().getPlayerCount();
  res.json({
    status: "ok",
    store: storeType,
    mongo: getDb() ? "up" : "down",
    players,
    uptime: Math.floor(process.uptime()),
    memoryMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
  });
});

const server = http.createServer(app);

// Use 100000 globally because maxHttpBufferSize cannot be raised per-role and a 20-question quiz can exceed 20000 bytes.
const io = new Server(server, {
  transports: ["websocket"],
  perMessageDeflate: false,
  maxHttpBufferSize: 100000,
  pingInterval: 10000,
  pingTimeout: 10000,
  cors: { origin: CLIENT_ORIGIN },
});

if (storeType === "redis" && pubClient && subClient) {
  io.adapter(createAdapter(pubClient, subClient));
}

const rateLimiter = createRateLimiter(ANSWER_RATE_LIMIT_MS);
const redisTick =
  getStoreType() === "redis" ? setInterval(() => checkRedisTick(io), 500) : null;

// Attaches host and player event handlers on each new socket connection.
io.on("connection", (socket) => {
  registerHostHandlers(io, socket);
  registerPlayerHandlers(io, socket, rateLimiter);
});

server.listen(PORT, () => {
  console.log(`Quizora server (${storeType}) listening on http://localhost:${PORT}`);
});

// Clears timers, closes Redis clients, and shuts down HTTP/Socket.IO cleanly.
async function shutdown() {
  if (redisTick) clearInterval(redisTick);
  await clearGameTimers();
  io.close();
  await closeStore();
  await closeMongo();
  server.close(() => process.exit(0));
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
