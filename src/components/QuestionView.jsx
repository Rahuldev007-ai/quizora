// Live question card with countdown bar and 4 selectable answer options.
import useCountdown from "../hooks/useCountdown";
import AnswerOption from "./AnswerOption";
import Card from "./Card";
import CountdownBar from "./CountdownBar";
import SectionLabel from "./SectionLabel";

const LETTERS = ["A", "B", "C", "D"];

// Renders the active question, countdown, options, and lock status.
export default function QuestionView({
  question,
  offsetMs,
  selected,
  locked,
  message,
  connection,
  onAnswer,
}) {
  const totalMs = (question?.seconds || 0) * 1000;
  const { remainingMs, fraction } = useCountdown(question?.endsAt, offsetMs, totalMs);
  const timeOver = remainingMs <= 0;
  const offline = connection !== "online";
  const disabled = locked || timeOver || offline;

  const statusText = offline
    ? "Reconnecting. You can answer once you are back."
    : message || (timeOver ? "Time is up." : locked ? "Answer locked. Waiting for the result." : "");

  return (
    <Card className="fade-in">
      <SectionLabel>
        Question {question.index + 1} of {question.total}
      </SectionLabel>
      <CountdownBar remainingMs={remainingMs} fraction={fraction} />
      <h1 className="question-heading">{question.text}</h1>

      <div className="answer-list">
        {question.options.map((opt, idx) => (
          <AnswerOption
            key={LETTERS[idx]}
            letter={LETTERS[idx]}
            text={opt}
            selected={selected === idx}
            disabled={disabled}
            state={selected === idx ? "selected" : "idle"}
            onClick={() => onAnswer(idx)}
          />
        ))}
      </div>

      {statusText && <p className="question-status">{statusText}</p>}
    </Card>
  );
}
