// MongoDB connection manager and index setup with graceful unavailable fallback.
import { MongoClient } from "mongodb";
import { MONGO_DB, MONGO_URL } from "../config.js";

let client = null;
let db = null;

// Connects to MongoDB once, creates required indexes, or returns null on failure.
export async function connectMongo() {
  if (db) return db;
  try {
    client = new MongoClient(MONGO_URL, { serverSelectionTimeoutMS: 3000 });
    await client.connect();
    db = client.db(MONGO_DB);
    await Promise.all([
      db.collection("quizzes").createIndex({ updatedAt: -1 }),
      db.collection("games").createIndex({ finishedAt: -1 }),
      db.collection("games").createIndex({ "players.playerId": 1, finishedAt: -1 }),
      db.collection("answers").createIndex({ playerId: 1, gameId: 1 }),
      db.collection("answers").createIndex({ gameId: 1, questionIndex: 1 }),
      db.collection("player_stats").createIndex({ playerId: 1 }, { unique: true }),
      db.collection("player_stats").createIndex({ totalScore: -1 }),
      db.collection("game_results").createIndex({ finishedAt: -1, score: -1 }),
    ]);
    return db;
  } catch (err) {
    console.error("MongoDB connection failed (DB routes will return 503):", err.message);
    client = null;
    db = null;
    return null;
  }
}

// Returns the active MongoDB database instance, or null if unavailable.
export function getDb() {
  return db;
}

// Closes the MongoDB client cleanly on server shutdown.
export async function closeMongo() {
  if (client) {
    await client.close();
    client = null;
    db = null;
  }
}
