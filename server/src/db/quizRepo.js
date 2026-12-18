// MongoDB repository for quiz CRUD with ObjectId validation and _id -> id mapping.
import { ObjectId } from "mongodb";
import { validateQuiz } from "../validation.js";
import { getDb } from "./mongo.js";

// Maps a MongoDB quiz document to a clean API object with id.
function mapQuiz(doc) {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  return { id: _id.toString(), ...rest };
}

// Lists all saved quizzes sorted by updatedAt descending.
export async function listQuizzes() {
  const docs = await getDb().collection("quizzes").find().sort({ updatedAt: -1 }).toArray();
  return docs.map(mapQuiz);
}

// Returns a single quiz by ObjectId string, or null if invalid/not found.
export async function getQuiz(id) {
  if (!ObjectId.isValid(id)) return null;
  const doc = await getDb().collection("quizzes").findOne({ _id: new ObjectId(id) });
  return mapQuiz(doc);
}

// Validates and inserts or updates a quiz document, returning the saved quiz.
export async function saveQuiz(quiz) {
  const error = validateQuiz(quiz);
  if (error) return { error };

  const col = getDb().collection("quizzes");
  const now = new Date().toISOString();
  const clean = {
    title: quiz.title.trim(),
    secondsPerQuestion: Number(quiz.secondsPerQuestion),
    questions: quiz.questions.map((q) => ({
      id: q.id || new ObjectId().toString(),
      text: q.text.trim(),
      options: q.options.map((o) => o.trim()),
      correctIndex: q.correctIndex,
    })),
    updatedAt: now,
  };

  if (quiz.id && ObjectId.isValid(quiz.id)) {
    const res = await col.findOneAndUpdate(
      { _id: new ObjectId(quiz.id) },
      { $set: clean, $setOnInsert: { createdAt: now } },
      { returnDocument: "after", upsert: true }
    );
    return { quiz: mapQuiz(res) };
  }

  const doc = { ...clean, createdAt: now };
  const result = await col.insertOne(doc);
  return { quiz: { id: result.insertedId.toString(), ...doc } };
}

// Deletes a quiz by ObjectId string; returns false if id is invalid or not found.
export async function deleteQuiz(id) {
  if (!ObjectId.isValid(id)) return false;
  const res = await getDb().collection("quizzes").deleteOne({ _id: new ObjectId(id) });
  return res.deletedCount > 0;
}
