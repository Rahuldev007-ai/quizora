// Summary card for a single quiz with edit link and delete trigger.
import { Link } from "react-router-dom";
import Button from "./Button";

// Formats an ISO date string like "18 Dec 2026".
function formatQuizDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// Displays quiz metadata and Edit/Delete actions inside a card.
export default function QuizCard({ quiz, onDelete }) {
  const questionCount = quiz.questions?.length || 0;

  return (
    <article className="card quiz-card">
      <h2 className="quiz-card__title">{quiz.title}</h2>
      <p className="quiz-card__meta">
        {questionCount} questions · {quiz.secondsPerQuestion} seconds each
      </p>
      <p className="quiz-card__date">Updated {formatQuizDate(quiz.updatedAt)}</p>
      <div className="quiz-card__actions">
        <Link to={`/admin/host/${quiz.id}`} className="btn btn--primary">
          Host live
        </Link>
        <Link to={`/admin/quiz/${quiz.id}`} className="btn btn--outline">
          Edit
        </Link>
        <Button variant="outline" onClick={() => onDelete(quiz)}>
          Delete
        </Button>
      </div>
    </article>
  );
}
