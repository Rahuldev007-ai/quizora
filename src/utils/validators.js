// Validation helpers for quiz and player forms.
import {
  HOST_KEY_MAX,
  HOST_KEY_MIN,
  MAX_QUESTIONS,
  MIN_QUESTIONS,
  OPTION_MAX,
  PLAYER_NAME_MAX,
  PLAYER_NAME_MIN,
  QUESTION_MAX,
  QUESTION_MIN,
  SECONDS_MAX,
  SECONDS_MIN,
  TITLE_MAX,
  TITLE_MIN,
} from "../config/constants";

const PLAYER_NAME_REGEX = /^[A-Za-z0-9 _]+$/;

// Returns an error if the trimmed value is empty.
export function validateRequired(value, label) {
  const trimmed = String(value ?? "").trim();
  return trimmed ? "" : `${label} is required.`;
}

// Returns an error if the trimmed value length is outside min..max.
export function validateLength(value, min, max, label) {
  const length = String(value ?? "").trim().length;
  if (length < min || length > max) {
    return `${label} must be ${min} to ${max} characters.`;
  }
  return "";
}

// Returns an error if the value does not match the provided regex.
export function validatePattern(value, regex, message) {
  return regex.test(String(value ?? "")) ? "" : message;
}

// Validates a player display name after trimming whitespace.
export function validatePlayerName(value) {
  const trimmed = String(value ?? "").trim();
  return (
    validateRequired(trimmed, "Name") ||
    validateLength(trimmed, PLAYER_NAME_MIN, PLAYER_NAME_MAX, "Name") ||
    validatePattern(
      trimmed,
      PLAYER_NAME_REGEX,
      "Use only letters, numbers, spaces, or underscores."
    )
  );
}

// Validates the host key as required and 4 to 40 characters after trimming.
export function validateHostKey(value) {
  const trimmed = String(value ?? "").trim();
  return (
    validateRequired(trimmed, "Host key") ||
    validateLength(trimmed, HOST_KEY_MIN, HOST_KEY_MAX, "Host key")
  );
}

// Validates quiz title as required and 3 to 60 characters after trimming.
export function validateTitle(value) {
  const trimmed = String(value ?? "").trim();
  return (
    validateRequired(trimmed, "Title") ||
    validateLength(trimmed, TITLE_MIN, TITLE_MAX, "Title")
  );
}

// Validates seconds per question as a whole number between 5 and 60.
export function validateSeconds(value) {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return "Seconds per question is required.";
  const num = Number(trimmed);
  if (!Number.isInteger(num) || num < SECONDS_MIN || num > SECONDS_MAX) {
    return `Seconds must be a whole number from ${SECONDS_MIN} to ${SECONDS_MAX}.`;
  }
  return "";
}

// Validates question text as required and 5 to 200 characters after trimming.
export function validateQuestionText(value) {
  const trimmed = String(value ?? "").trim();
  return (
    validateRequired(trimmed, "Question") ||
    validateLength(trimmed, QUESTION_MIN, QUESTION_MAX, "Question")
  );
}

// Validates a single answer option as required and 1 to 80 characters after trimming.
export function validateOption(value) {
  const trimmed = String(value ?? "").trim();
  return (
    validateRequired(trimmed, "Option") ||
    validateLength(trimmed, 1, OPTION_MAX, "Option")
  );
}

// Validates the full quiz object and returns a structured errors map.
export function validateQuiz(quiz) {
  const questions = quiz?.questions || [];
  const seenQuestions = new Set();
  const questionErrors = {};

  questions.forEach((q) => {
    let textError = validateQuestionText(q.text);
    const normalizedText = String(q.text ?? "").trim().toLowerCase();
    if (!textError && normalizedText) {
      if (seenQuestions.has(normalizedText)) textError = "Duplicate question.";
      seenQuestions.add(normalizedText);
    }

    const optionErrors = (q.options || ["", "", "", ""]).map((opt) =>
      validateOption(opt)
    );
    const nonEmptyOpts = (q.options || [])
      .map((opt) => String(opt ?? "").trim().toLowerCase())
      .filter(Boolean);
    const uniqueError =
      new Set(nonEmptyOpts).size < nonEmptyOpts.length
        ? "Options must be different."
        : "";
    const validCorrect =
      Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex <= 3;

    questionErrors[q.id] = {
      text: textError,
      options: optionErrors,
      unique: uniqueError,
      correct: validCorrect ? "" : "Select the correct answer.",
    };
  });

  const countInvalid =
    questions.length < MIN_QUESTIONS || questions.length > MAX_QUESTIONS;

  return {
    title: validateTitle(quiz?.title),
    secondsPerQuestion: validateSeconds(quiz?.secondsPerQuestion),
    questionsCount: countInvalid
      ? `Quiz must have ${MIN_QUESTIONS} to ${MAX_QUESTIONS} questions.`
      : "",
    questions: questionErrors,
  };
}

// Returns true if any validation error exists in the quiz errors object.
export function hasErrors(errors) {
  if (!errors) return false;
  if (errors.title || errors.secondsPerQuestion || errors.questionsCount) {
    return true;
  }
  return Object.values(errors.questions || {}).some(
    (q) => q.text || q.unique || q.correct || q.options.some(Boolean)
  );
}
