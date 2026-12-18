// Pure validation helpers matching frontend rules for names, playerIds, and quizzes.
import {
  MAX_QUESTIONS,
  MIN_QUESTIONS,
  NAME_MAX,
  NAME_MIN,
  OPTION_MAX,
  PLAYER_ID_MAX,
  PLAYER_ID_MIN,
  QUESTION_MAX,
  QUESTION_MIN,
  SECONDS_MAX,
  SECONDS_MIN,
  TITLE_MAX,
  TITLE_MIN,
} from "./config.js";

const NAME_REGEX = /^[A-Za-z0-9 _]+$/;

// Validates a player display name and returns "" if valid or an error message.
export function validateName(value) {
  if (typeof value !== "string") return "Name is required.";
  const trimmed = value.trim();
  if (!trimmed) return "Name is required.";
  if (trimmed.length < NAME_MIN || trimmed.length > NAME_MAX) {
    return `Name must be ${NAME_MIN} to ${NAME_MAX} characters.`;
  }
  if (!NAME_REGEX.test(trimmed)) {
    return "Use only letters, numbers, spaces, or underscores.";
  }
  return "";
}

// Validates a playerId string (8 to 64 characters) and returns "" or an error.
export function validatePlayerId(value) {
  if (typeof value !== "string") return "Invalid playerId.";
  const trimmed = value.trim();
  if (trimmed.length < PLAYER_ID_MIN || trimmed.length > PLAYER_ID_MAX) {
    return "Invalid playerId.";
  }
  return "";
}

// Validates a single question object and returns "" if valid or an error message.
function validateQuestion(question, seenTexts) {
  if (!question || typeof question !== "object") return "Invalid question.";
  if (typeof question.text !== "string") return "Question text is required.";
  const text = question.text.trim();
  if (text.length < QUESTION_MIN || text.length > QUESTION_MAX) {
    return `Question must be ${QUESTION_MIN} to ${QUESTION_MAX} characters.`;
  }
  const key = text.toLowerCase();
  if (seenTexts.has(key)) return "Duplicate question.";
  seenTexts.add(key);

  if (!Array.isArray(question.options) || question.options.length !== 4) {
    return "Each question must have 4 options.";
  }
  const seenOpts = new Set();
  for (const rawOpt of question.options) {
    if (typeof rawOpt !== "string") return "Option is required.";
    const opt = rawOpt.trim();
    if (opt.length < 1 || opt.length > OPTION_MAX) {
      return `Option must be 1 to ${OPTION_MAX} characters.`;
    }
    const optKey = opt.toLowerCase();
    if (seenOpts.has(optKey)) return "Options must be different.";
    seenOpts.add(optKey);
  }
  const idx = question.correctIndex;
  if (!Number.isInteger(idx) || idx < 0 || idx > 3) {
    return "Select the correct answer.";
  }
  return "";
}

// Validates a full quiz payload and returns "" if valid or an error message.
export function validateQuiz(quiz) {
  if (!quiz || typeof quiz !== "object") return "Invalid quiz payload.";
  if (typeof quiz.title !== "string") return "Title is required.";
  const title = quiz.title.trim();
  if (title.length < TITLE_MIN || title.length > TITLE_MAX) {
    return `Title must be ${TITLE_MIN} to ${TITLE_MAX} characters.`;
  }
  const sec = Number(quiz.secondsPerQuestion);
  if (!Number.isInteger(sec) || sec < SECONDS_MIN || sec > SECONDS_MAX) {
    return `Seconds must be a whole number from ${SECONDS_MIN} to ${SECONDS_MAX}.`;
  }
  if (
    !Array.isArray(quiz.questions) ||
    quiz.questions.length < MIN_QUESTIONS ||
    quiz.questions.length > MAX_QUESTIONS
  ) {
    return `Quiz must have ${MIN_QUESTIONS} to ${MAX_QUESTIONS} questions.`;
  }
  const seenTexts = new Set();
  for (const question of quiz.questions) {
    const err = validateQuestion(question, seenTexts);
    if (err) return err;
  }
  return "";
}
