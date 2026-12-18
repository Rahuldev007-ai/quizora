// Custom hook managing quiz create/edit form state, validation, and dirty tracking.
import { useEffect, useState } from "react";
import {
  DEFAULT_QUESTION_SECONDS,
  MAX_QUESTIONS,
  MIN_QUESTIONS,
} from "../config/constants";
import { validateQuiz } from "../utils/validators";

// Creates a blank question object with a unique id.
function createEmptyQuestion() {
  return {
    id: crypto.randomUUID(),
    text: "",
    options: ["", "", "", ""],
    correctIndex: -1,
  };
}

// Builds initial quiz form values from an existing quiz or defaults.
function buildInitialValues(initialQuiz) {
  if (initialQuiz) {
    return {
      id: initialQuiz.id,
      title: initialQuiz.title || "",
      secondsPerQuestion:
        initialQuiz.secondsPerQuestion ?? DEFAULT_QUESTION_SECONDS,
      questions: initialQuiz.questions?.length
        ? initialQuiz.questions
        : [createEmptyQuestion()],
    };
  }
  return {
    title: "",
    secondsPerQuestion: DEFAULT_QUESTION_SECONDS,
    questions: [createEmptyQuestion()],
  };
}

// Manages quiz form values, field-level blur validation, dirty state, and cleanup.
export default function useQuizForm(initialQuiz) {
  const [values, setValues] = useState(() => buildInitialValues(initialQuiz));
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!initialQuiz) return;
    setValues(buildInitialValues(initialQuiz));
    setErrors({});
    setTouched({});
    setDirty(false);
  }, [initialQuiz]);

  // Updates quiz title and marks form dirty.
  function setTitle(title) {
    setValues((prev) => ({ ...prev, title }));
    setDirty(true);
  }

  // Updates seconds per question and marks form dirty.
  function setSeconds(secondsPerQuestion) {
    setValues((prev) => ({ ...prev, secondsPerQuestion }));
    setDirty(true);
  }

  // Appends a new blank question up to MAX_QUESTIONS.
  function addQuestion() {
    setValues((prev) => {
      if (prev.questions.length >= MAX_QUESTIONS) return prev;
      return {
        ...prev,
        questions: [...prev.questions, createEmptyQuestion()],
      };
    });
    setDirty(true);
  }

  // Removes a question by id when more than MIN_QUESTIONS remain.
  function removeQuestion(id) {
    setValues((prev) => {
      if (prev.questions.length <= MIN_QUESTIONS) return prev;
      return {
        ...prev,
        questions: prev.questions.filter((q) => q.id !== id),
      };
    });
    setDirty(true);
  }

  // Updates text for a specific question by id.
  function updateQuestionText(id, text) {
    setValues((prev) => ({
      ...prev,
      questions: prev.questions.map((q) => (q.id === id ? { ...q, text } : q)),
    }));
    setDirty(true);
  }

  // Updates one option string for a specific question by id and option index.
  function updateOption(id, optionIndex, value) {
    setValues((prev) => ({
      ...prev,
      questions: prev.questions.map((q) => {
        if (q.id !== id) return q;
        const options = [...q.options];
        options[optionIndex] = value;
        return { ...q, options };
      }),
    }));
    setDirty(true);
  }

  // Sets the correct option index for a specific question.
  function setCorrect(id, correctIndex) {
    setValues((prev) => ({
      ...prev,
      questions: prev.questions.map((q) =>
        q.id === id ? { ...q, correctIndex } : q
      ),
    }));
    setDirty(true);
  }

  // Marks a field as touched and runs validation to update visible errors.
  function touchField(fieldKey) {
    setTouched((prev) => ({ ...prev, [fieldKey]: true }));
    setErrors(validateQuiz(values));
  }

  // Validates the entire quiz, stores errors, and returns them.
  function validateAll() {
    const nextErrors = validateQuiz(values);
    setErrors(nextErrors);
    return nextErrors;
  }

  // Returns a trimmed quiz payload ready for persistence.
  function getCleanQuiz() {
    return {
      ...values,
      title: String(values.title ?? "").trim(),
      secondsPerQuestion: Number(values.secondsPerQuestion),
      questions: values.questions.map((q) => ({
        ...q,
        text: String(q.text ?? "").trim(),
        options: q.options.map((opt) => String(opt ?? "").trim()),
      })),
    };
  }

  // Resets dirty state after a successful save.
  function markClean() {
    setDirty(false);
  }

  return {
    values,
    errors,
    touched,
    dirty,
    setTitle,
    setSeconds,
    addQuestion,
    removeQuestion,
    updateQuestionText,
    updateOption,
    setCorrect,
    touchField,
    validateAll,
    getCleanQuiz,
    markClean,
  };
}
