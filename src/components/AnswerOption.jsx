// Selectable answer option button with letter badge and state modifiers.
export default function AnswerOption({
  letter,
  text,
  selected = false,
  disabled = false,
  state = "idle",
  onClick,
}) {
  const stateClass = state !== "idle" ? `is-${state}` : "";

  return (
    <button
      type="button"
      className={`answer-option ${stateClass}`.trim()}
      disabled={disabled}
      aria-pressed={selected}
      onClick={onClick}
    >
      <span className="option-letter">{letter}</span>
      <span className="option-text">{text}</span>
    </button>
  );
}
