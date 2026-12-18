// Editor card for a single quiz question with 4 options, correct radio, and errors.
import { QUESTION_MAX } from "../config/constants";
import SectionLabel from "./SectionLabel";

const OPTION_LABELS = ["A", "B", "C", "D"];

// Renders inputs, character counter, and validation feedback for one question.
export default function QuestionEditor({
  index,
  question,
  errors = {},
  onText,
  onOption,
  onCorrect,
  onRemove,
  canRemove,
  onBlurField,
}) {
  const optionErrors = errors.options || [];
  const textErrorId = `q-${question.id}-text-error`;
  const textClass = errors.text
    ? "field__input question-textarea field__input--error"
    : "field__input question-textarea";

  return (
    <article className="card question-card">
      <div className="question-card__header">
        <SectionLabel>Question {index + 1}</SectionLabel>
        <button
          type="button"
          className="remove-btn"
          onClick={() => onRemove(question.id)}
          disabled={!canRemove}
        >
          Remove question
        </button>
      </div>

      <div className="field">
        <label className="field__label" htmlFor={`q-text-${question.id}`}>
          Question text
        </label>
        <textarea
          id={`q-text-${question.id}`}
          className={textClass}
          value={question.text}
          onChange={(e) => onText(question.id, e.target.value)}
          onBlur={() => onBlurField(`q-${question.id}-text`)}
          placeholder="Ask something clear and concise"
          rows={3}
          aria-invalid={errors.text ? "true" : undefined}
          aria-describedby={errors.text ? textErrorId : undefined}
          data-error={errors.text ? "true" : undefined}
        />
        <div className="question-meta-row">
          <span id={textErrorId} className="field__error" role="alert">
            {errors.text || ""}
          </span>
          <span className="char-count">
            {question.text.length} / {QUESTION_MAX}
          </span>
        </div>
      </div>

      <div
        role="radiogroup"
        aria-label={`Correct answer for question ${index + 1}`}
        data-error={errors.correct ? "true" : undefined}
      >
        <span className="field__label">Options (mark correct)</span>
        {OPTION_LABELS.map((letter, optIdx) => {
          const optError = optionErrors[optIdx];
          const optErrorId = `q-${question.id}-opt-${optIdx}-error`;
          const optClass = optError
            ? "field__input field__input--error"
            : "field__input";
          return (
            <div key={letter} className="option-row">
              <label className="option-label" htmlFor={`q-${question.id}-opt-${optIdx}`}>
                {letter}
              </label>
              <div className="option-input-wrap">
                <input
                  id={`q-${question.id}-opt-${optIdx}`}
                  type="text"
                  className={optClass}
                  value={question.options[optIdx]}
                  onChange={(e) => onOption(question.id, optIdx, e.target.value)}
                  onBlur={() => onBlurField(`q-${question.id}-opt-${optIdx}`)}
                  placeholder={`Option ${letter}`}
                  aria-invalid={optError ? "true" : undefined}
                  aria-describedby={optError ? optErrorId : undefined}
                  data-error={optError ? "true" : undefined}
                />
                {optError && (
                  <span id={optErrorId} className="field__error" role="alert">
                    {optError}
                  </span>
                )}
              </div>
              <input
                type="radio"
                className="option-radio"
                name={`correct-${question.id}`}
                checked={question.correctIndex === optIdx}
                onChange={() => onCorrect(question.id, optIdx)}
                aria-label={`Mark option ${letter} as correct`}
              />
            </div>
          );
        })}
      </div>

      {errors.unique && <p className="field__error" role="alert">{errors.unique}</p>}
      {errors.correct && <p className="field__error" role="alert">{errors.correct}</p>}
    </article>
  );
}
