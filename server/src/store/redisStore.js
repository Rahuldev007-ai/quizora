// Redis store: hashes for O(1) player/game lookups, sets for O(1) atomic SADD answered checks, and sorted sets for O(log N) ZINCRBY/ZRANGE/ZCOUNT leaderboard operations.
import crypto from "node:crypto";

const KEYS = {
  GAME: "quiz:game",
  DATA: "quiz:data",
  LAST_RESULT: "quiz:lastResult",
  SCORES: "quiz:scores",
  PIDS: "quiz:pids",
  NAMES: "quiz:names",
};

const TTL_SECONDS = 24 * 60 * 60;

// Creates a Redis-backed store implementing the same async interface as memoryStore.
export function createRedisStore(client) {
  return {
    // Reads game state hash, quiz data, and lastResult from Redis.
    async getGame() {
      const hash = await client.hGetAll(KEYS.GAME);
      if (!hash || !hash.phase) return null;
      const [rawQuiz, rawResult] = await Promise.all([
        client.get(KEYS.DATA),
        client.get(KEYS.LAST_RESULT),
      ]);
      return {
        gameId: hash.gameId || null,
        quiz: rawQuiz ? JSON.parse(rawQuiz) : null,
        phase: hash.phase,
        questionIndex: Number(hash.questionIndex),
        endsAt: Number(hash.endsAt),
        startedAt: Number(hash.startedAt),
        lastResult: rawResult ? JSON.parse(rawResult) : null,
        timer: null,
      };
    },

    // Persists game state hash, quiz JSON, and optional lastResult in Redis.
    async setGame(game) {
      const multi = client.multi();
      multi.hSet(KEYS.GAME, {
        gameId: game.gameId || "",
        phase: game.phase,
        questionIndex: String(game.questionIndex),
        endsAt: String(game.endsAt),
        startedAt: String(game.startedAt),
        totalQuestions: String(game.quiz?.questions?.length || 0),
        title: game.quiz?.title || "",
        secondsPerQuestion: String(game.quiz?.secondsPerQuestion || 0),
      });
      if (game.quiz) multi.set(KEYS.DATA, JSON.stringify(game.quiz));
      if (game.lastResult) multi.set(KEYS.LAST_RESULT, JSON.stringify(game.lastResult));
      else multi.del(KEYS.LAST_RESULT);
      await multi.exec();
      return game;
    },

    // Deletes all quiz:* keys using SCAN (never FLUSHALL).
    async resetGame() {
      for await (const key of client.scanIterator({ MATCH: "quiz:*", COUNT: 100 })) {
        await client.del(key);
      }
    },

    // Adds or rejoins a player while preserving existing score and pid via NX commands.
    async addPlayer(playerId, { name, score = 0 }) {
      const candidatePid = crypto.randomUUID().slice(0, 8);
      await client.hSetNX(KEYS.PIDS, playerId, candidatePid);
      const pid = await client.hGet(KEYS.PIDS, playerId);
      await client.multi()
        .hSet(KEYS.NAMES, playerId, name)
        .hSet(`quiz:player:${playerId}`, { name, pid })
        .zAdd(KEYS.SCORES, { score, value: playerId }, { NX: true })
        .exec();
      const savedScore = await client.zScore(KEYS.SCORES, playerId);
      return { playerId, pid, name, score: savedScore ?? 0 };
    },

    // Fetches a player's name, pid, and score.
    async getPlayer(playerId) {
      const [info, score] = await Promise.all([
        client.hGetAll(`quiz:player:${playerId}`),
        client.zScore(KEYS.SCORES, playerId),
      ]);
      if (!info || !info.pid) return null;
      return { playerId, pid: info.pid, name: info.name, score: score ?? 0 };
    },

    // Atomically increments a player's score in the sorted set.
    async incrementScore(playerId, points) {
      return client.zIncrBy(KEYS.SCORES, points, playerId);
    },

    // Atomically records first answer per player per question with SADD.
    async markAnswered(questionIndex, playerId) {
      const added = await client.sAdd(`quiz:answered:${questionIndex}`, playerId);
      return added === 1;
    },

    // Checks whether a player has answered the given question.
    async hasAnswered(questionIndex, playerId) {
      return Boolean(await client.sIsMember(`quiz:answered:${questionIndex}`, playerId));
    },

    // Returns total number of answers recorded for a question.
    async getAnsweredCount(questionIndex) {
      return client.sCard(`quiz:answered:${questionIndex}`);
    },

    // Returns top N players with one pipelined HMGET for names and pids and tie-aware ranks.
    async getTopPlayers(n) {
      const all = await this.getAllPlayers();
      return all.slice(0, n).map(({ pid, name, score, rank }) => ({ pid, name, score, rank }));
    },

    // Returns all joined players with playerId, pid, name, score, and tie-aware rank.
    async getAllPlayers() {
      const entries = await client.zRangeWithScores(KEYS.SCORES, 0, -1, { REV: true });
      if (!entries.length) return [];
      const ids = entries.map((e) => e.value);
      const [names, pids] = await client.multi()
        .hmGet(KEYS.NAMES, ids)
        .hmGet(KEYS.PIDS, ids)
        .exec();
      let prevRank = 1;
      return entries.map((entry, idx) => {
        const rank = idx > 0 && entry.score === entries[idx - 1].score ? prevRank : idx + 1;
        prevRank = rank;
        return { playerId: entry.value, pid: pids[idx], name: names[idx], score: entry.score, rank };
      });
    },

    // Computes 1-based tie-aware rank as count of strictly higher scores + 1.
    async getRank(playerId) {
      const myScore = await client.zScore(KEYS.SCORES, playerId);
      if (myScore === null) return null;
      const higher = await client.zCount(KEYS.SCORES, `(${myScore}`, "+inf");
      return higher + 1;
    },

    // Returns total number of joined players.
    async getPlayerCount() {
      return client.zCard(KEYS.SCORES);
    },

    // Acquires a 5-second distributed lock so only one instance closes a question.
    async acquireCloseLock(questionIndex) {
      const res = await client.set(`quiz:closeLock:${questionIndex}`, "1", { NX: true, PX: 5000 });
      return res === "OK";
    },

    // Sets a 24-hour TTL on all quiz:* keys after a game finishes.
    async expireAll() {
      const multi = client.multi();
      for await (const key of client.scanIterator({ MATCH: "quiz:*", COUNT: 100 })) {
        multi.expire(key, TTL_SECONDS);
      }
      await multi.exec();
    },

    // Stores answer details in a Redis hash so closeQuestion can bulk-insert them into MongoDB.
    async recordAnswer(questionIndex, playerId, { choice, correct, points, timeMs }) {
      const val = `${choice}|${correct ? 1 : 0}|${points}|${timeMs}`;
      await client.hSet(`quiz:answers:${questionIndex}`, playerId, val);
    },

    // Reads all answer details for a closed question from the Redis hash.
    async getQuestionAnswers(questionIndex) {
      const hash = await client.hGetAll(`quiz:answers:${questionIndex}`);
      return Object.entries(hash).map(([playerId, raw]) => {
        const [choice, correct, points, timeMs] = raw.split("|");
        return {
          playerId,
          questionIndex,
          choice: Number(choice),
          correct: correct === "1",
          points: Number(points),
          timeMs: Number(timeMs),
        };
      });
    },
  };
}
