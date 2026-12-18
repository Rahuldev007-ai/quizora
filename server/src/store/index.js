// Selects Redis or in-memory store based on STORE env var, with safe fallback to memory.
import { createClient } from "redis";
import { memoryStore } from "./memoryStore.js";
import { createRedisStore } from "./redisStore.js";

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";
let activeStore = memoryStore;
let storeType = "memory";
let pubClient = null;
let subClient = null;

// Initializes the configured store (Redis with memory fallback if unavailable).
export async function initStore() {
  if (process.env.STORE !== "redis") {
    return { store: activeStore, storeType, pubClient, subClient };
  }
  try {
    pubClient = createClient({ url: REDIS_URL });
    subClient = pubClient.duplicate();
    await Promise.all([pubClient.connect(), subClient.connect()]);
    activeStore = createRedisStore(pubClient);
    storeType = "redis";
  } catch (err) {
    console.error("Redis connection failed, falling back to memory store:", err.message);
    pubClient = null;
    subClient = null;
    activeStore = memoryStore;
    storeType = "memory";
  }
  return { store: activeStore, storeType, pubClient, subClient };
}

// Returns the active store instance.
export function getStore() {
  return activeStore;
}

// Returns the active store type ("redis" or "memory").
export function getStoreType() {
  return storeType;
}

// Closes Redis clients cleanly on server shutdown.
export async function closeStore() {
  await Promise.all([
    pubClient?.isOpen ? pubClient.quit() : Promise.resolve(),
    subClient?.isOpen ? subClient.quit() : Promise.resolve(),
  ]);
}
