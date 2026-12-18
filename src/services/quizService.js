// Quiz API service replacing localStorage while preserving Promise signatures.
import { DEFAULT_QUESTION_SECONDS } from "../config/constants";
import { hostRequest } from "./api";

// Lists all saved quizzes from the backend API.
export async function getQuizzes() {
  const data = await hostRequest("/api/quizzes");
  return data.quizzes || [];
}

// Fetches a single quiz by id, returning null if not found.
export async function getQuiz(id) {
  try {
    const data = await hostRequest(`/api/quizzes/${id}`);
    return data.quiz || null;
  } catch {
    return null;
  }
}

// Creates or updates a quiz via POST or PUT /api/quizzes.
export async function saveQuiz(quiz) {
  const path = quiz.id ? `/api/quizzes/${quiz.id}` : "/api/quizzes";
  const method = quiz.id ? "PUT" : "POST";
  const data = await hostRequest(path, { method, body: JSON.stringify(quiz) });
  return data.quiz;
}

// Deletes a quiz by id via DELETE /api/quizzes/:id.
export async function deleteQuiz(id) {
  await hostRequest(`/api/quizzes/${id}`, { method: "DELETE" });
  return true;
}

// Creates a 5-question General Knowledge demo quiz via POST /api/quizzes.
export async function seedDemoQuiz() {
  return saveQuiz({
    title: "General Knowledge",
    secondsPerQuestion: DEFAULT_QUESTION_SECONDS,
    questions: [
      { text: "Which planet is known as the Red Planet?", options: ["Venus", "Mars", "Jupiter", "Saturn"], correctIndex: 1 },
      { text: "What is the capital city of Japan?", options: ["Kyoto", "Osaka", "Tokyo", "Yokohama"], correctIndex: 2 },
      { text: "Who painted 'The Starry Night'?", options: ["Claude Monet", "Vincent van Gogh", "Pablo Picasso", "Salvador Dalí"], correctIndex: 1 },
      { text: "Which element has the chemical symbol 'Au'?", options: ["Silver", "Aluminum", "Gold", "Argon"], correctIndex: 2 },
      { text: "In which year did Apollo 11 land on the Moon?", options: ["1965", "1969", "1971", "1973"], correctIndex: 1 },
    ],
  });
}
