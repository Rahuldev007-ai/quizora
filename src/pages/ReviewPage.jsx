// Question-by-question answer review page at "/history/:gameId".
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Button from "../components/Button";
import Card from "../components/Card";
import EmptyState from "../components/EmptyState";
import Loader from "../components/Loader";
import SectionLabel from "../components/SectionLabel";
import { APP_NAME } from "../config/constants";
import { getReview } from "../services/historyService";

const LETTERS = ["A", "B", "C", "D"];

// Formats an ISO date string like "18 Dec 2026".
function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// Renders the review header, summary counts, and checked options for each question.
export default function ReviewPage() {
  const { gameId } = useParams();
  const navigate = useNavigate();
  const [review, setReview] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = `Review answers | ${APP_NAME}`;
    let active = true;
    getReview(gameId)
      .then((data) => { if (active) setReview(data); })
      .catch(() => { if (active) setReview(null); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [gameId]);

  if (loading) return <Loader />;
  if (!review) {
    return (
      <section className="container container--form fade-in">
        <EmptyState
          title="Review not found"
          message="This game may still be running or does not exist."
          actionLabel="Back to history"
          onAction={() => navigate("/history")}
        />
      </section>
    );
  }

  const correctCount = review.questions.filter((q) => q.correct === true).length;
  const wrongCount = review.questions.filter((q) => q.correct === false).length;
  const skipped = review.questions.filter((q) => q.yourChoice === null).length;

  return (
    <section className="container container--form fade-in">
      <SectionLabel>Review</SectionLabel>
      <h1>{review.title}</h1>
      <p className="page-subtitle">
        {formatDate(review.playedAt)} · #{review.rank || "—"} place · {review.score.toLocaleString()} points
      </p>
      <p className="review-summary">
        {correctCount} correct, {wrongCount} wrong, {skipped} skipped
      </p>

      <div className="question-list">
        {review.questions.map((q) => (
          <Card key={q.index}>
            <SectionLabel>Question {q.index + 1}</SectionLabel>
            <h2 className="question-heading">{q.text}</h2>
            <div className="answer-list">
              {q.options.map((opt, idx) => {
                const isCorrect = idx === q.correctIndex;
                const isYours = idx === q.yourChoice;
                const cls = [
                  "review-option",
                  isCorrect ? "is-correct-answer" : "",
                  isYours && !isCorrect ? "is-your-answer" : "",
                ].filter(Boolean).join(" ");
                return (
                  <div key={LETTERS[idx]} className={cls}>
                    <span className="option-letter">{LETTERS[idx]}</span>
                    <span className="option-text">{opt}</span>
                    {isYours && isCorrect && <span className="mark-label">✓ Your answer · Correct</span>}
                    {isCorrect && !isYours && <span className="mark-label">✓ Correct answer</span>}
                    {isYours && !isCorrect && <span className="mark-label">✗ Your answer</span>}
                  </div>
                );
              })}
            </div>
            {q.yourChoice === null && <p className="question-status">You did not answer.</p>}
          </Card>
        ))}
      </div>

      <Button variant="outline" onClick={() => navigate("/history")}>
        Back to history
      </Button>
    </section>
  );
}
