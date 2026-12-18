// MongoDB repository for finished games, bulk answer writes, and player history/reviews.
import { ObjectId } from "mongodb";
import { getDb } from "./mongo.js";

// Inserts a game document and returns its string gameId.
export async function saveGame({ quizId, quizSnapshot, startedAt, finishedAt = null, playerCount = 0 }) {
  const doc = { quizId, quizSnapshot, startedAt, finishedAt, playerCount, top10: [], players: [] };
  const res = await getDb().collection("games").insertOne(doc);
  return res.insertedId.toString();
}

// Writes all answers for a closed question in a single insertMany call.
export async function saveAnswersBulk(gameId, answers) {
  if (!answers || answers.length === 0) return;
  const docs = answers.map((a) => ({ gameId, ...a }));
  await getDb().collection("answers").insertMany(docs);
}

// Saves final top10, playerCount, players list, and finishedAt on the game document.
export async function saveFinalResults(gameId, top10, playerCount, players = []) {
  if (!ObjectId.isValid(gameId)) return;
  await getDb().collection("games").updateOne(
    { _id: new ObjectId(gameId) },
    { $set: { top10, playerCount, players, finishedAt: new Date().toISOString() } }
  );
}

// Returns up to 50 finished games where the player joined or answered, newest first.
export async function getHistory(playerId) {
  const db = getDb();
  const playerAnswers = await db.collection("answers").find({ playerId }).toArray();
  const byGame = new Map();
  playerAnswers.forEach((a) => {
    const list = byGame.get(a.gameId) || [];
    list.push(a);
    byGame.set(a.gameId, list);
  });

  const answerGameIds = Array.from(byGame.keys()).filter(ObjectId.isValid).map((id) => new ObjectId(id));
  const games = await db.collection("games")
    .find({
      finishedAt: { $ne: null },
      $or: [{ "players.playerId": playerId }, { _id: { $in: answerGameIds } }],
    })
    .sort({ finishedAt: -1 })
    .limit(50)
    .toArray();

  return games.map((g) => {
    const gid = g._id.toString();
    const ans = byGame.get(gid) || [];
    const pEntry = (g.players || []).find((p) => p.playerId === playerId);
    const score = pEntry ? pEntry.score : ans.reduce((sum, a) => sum + (a.points || 0), 0);
    const correctCount = ans.filter((a) => a.correct).length;
    return {
      gameId: gid,
      title: g.quizSnapshot?.title || "Quiz",
      playedAt: g.finishedAt,
      totalQuestions: g.quizSnapshot?.questions?.length || 0,
      correctCount,
      score,
      rank: pEntry?.rank || null,
    };
  });
}

// Returns full question-by-question review only if the game is finished and player participated.
export async function getGameReview(gameId, playerId) {
  if (!ObjectId.isValid(gameId)) return null;
  const db = getDb();
  const game = await db.collection("games").findOne({ _id: new ObjectId(gameId) });
  if (!game || !game.finishedAt) return null;

  const ans = await db.collection("answers").find({ gameId, playerId }).toArray();
  const pEntry = (game.players || []).find((p) => p.playerId === playerId);
  if (!ans.length && !pEntry) return null;

  const ansMap = new Map(ans.map((a) => [a.questionIndex, a]));
  const questions = (game.quizSnapshot?.questions || []).map((q, index) => {
    const a = ansMap.get(index);
    return {
      index, text: q.text, options: q.options, correctIndex: q.correctIndex,
      yourChoice: a ? a.choice : null, correct: a ? Boolean(a.correct) : null, points: a ? a.points : 0,
    };
  });

  const score = pEntry ? pEntry.score : ans.reduce((sum, a) => sum + (a.points || 0), 0);
  return {
    title: game.quizSnapshot?.title || "Quiz",
    playedAt: game.finishedAt,
    score,
    rank: pEntry?.rank || null,
    questions,
  };
}
