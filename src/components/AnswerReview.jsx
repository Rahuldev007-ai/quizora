// Detailed question-by-question answer review for a finished quiz.
import Button from "./Button";
import Card from "./Card";
import SectionLabel from "./SectionLabel";

const LETTERS = ["A", "B", "C", "D"];

// Renders all quiz questions with the player's choice and correct answer marks.
export default function AnswerReview({ review, onBack }) {
  if (!review) return null;

  return (
    <div className="fade-in">
      <Card>
        <div className="review-top-actions">
          <Button variant="outline" onClick={onBack}>
            Back to dashboard
          </Button>
        </div>
        <SectionLabel>Answer review</SectionLabel>
        <h1>What you <em>chose.</em></h1>
        <p className="review-summary">
          {review.correctCount} correct, {review.wrongCount} wrong, {review.skippedCount} skipped
        </p>

        <div className="question-list">
          {review.questions.map((q) => (
            <div key={q.index} className="review-question-block">
              <div className="review-header-row">
                <SectionLabel>Question {q.index + 1}</SectionLabel>
                <span className="review-points">
                  {q.points > 0 ? `+${q.points} points` : "0 points"}
                </span>
              </div>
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
                      {isYours && isCorrect && (
                        <span className="mark-label">✓ Your answer · Correct</span>
                      )}
                      {isCorrect && !isYours && (
                        <span className="mark-label">✓ Correct answer</span>
                      )}
                      {isYours && !isCorrect && (
                        <span className="mark-label">✗ Your answer</span>
                      )}
                    </div>
                  );
                })}
              </div>
              {q.yourChoice === null && (
                <p className="question-status">You did not answer.</p>
              )}
            </div>
          ))}
        </div>

        <div className="final-actions">
          <Button variant="outline" onClick={onBack}>
            Back to dashboard
          </Button>
        </div>
      </Card>
    </div>
  );
}
