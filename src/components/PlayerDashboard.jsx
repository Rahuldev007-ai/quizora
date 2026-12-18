// Post-game player dashboard showing stats, answer-breakdown bar, and per-question summary.
import Button from "./Button";
import Card from "./Card";
import Loader from "./Loader";
import SectionLabel from "./SectionLabel";

// Renders the player's personal quiz results and breakdown.
export default function PlayerDashboard({
  review,
  loading,
  error,
  onBack,
  onReview,
  onRetry,
}) {
  if (loading) return <Card className="fade-in"><Loader /></Card>;

  if (error || !review) {
    return (
      <Card className="fade-in">
        <SectionLabel>Your dashboard</SectionLabel>
        <p className="error-banner" role="alert">
          {error || "Could not load your results. Try again."}
        </p>
        <div className="btn-group">
          <Button onClick={onRetry}>Try again</Button>
          <Button variant="outline" onClick={onBack}>Back to standings</Button>
        </div>
      </Card>
    );
  }

  const totalQuestions = review.questions.length;
  const accuracy = totalQuestions > 0
    ? Math.round((review.correctCount / totalQuestions) * 100)
    : 0;

  return (
    <Card className="fade-in">
      <SectionLabel>Your dashboard</SectionLabel>
      <h1>Your <em>results.</em></h1>

      <div className="stat-grid">
        <div className="stat-block">
          <span className="stat-block__label">Rank</span>
          <span className="stat-block__value">#{review.rank || "—"}</span>
        </div>
        <div className="stat-block">
          <span className="stat-block__label">Score</span>
          <span className="stat-block__value">{review.score.toLocaleString()}</span>
        </div>
        <div className="stat-block">
          <span className="stat-block__label">Correct</span>
          <span className="stat-block__value">{review.correctCount} of {totalQuestions}</span>
        </div>
        <div className="stat-block">
          <span className="stat-block__label">Accuracy</span>
          <span className="stat-block__value">{accuracy}%</span>
        </div>
      </div>

      <div className="answer-bar" aria-label="Answer breakdown">
        {review.questions.map((q) => {
          const cls = q.correct === true
            ? "answer-bar-segment is-correct"
            : q.correct === false
              ? "answer-bar-segment is-wrong"
              : "answer-bar-segment is-skipped";
          return <span key={q.index} className={cls} />;
        })}
      </div>
      <p className="answer-legend">
        Correct ({review.correctCount}) / Wrong ({review.wrongCount}) / Skipped ({review.skippedCount})
      </p>

      <hr className="divider" />
      <SectionLabel>Question by question</SectionLabel>
      <ul className="question-summary-list">
        {review.questions.map((q) => {
          const status = q.correct === true ? "Correct" : q.correct === false ? "Wrong" : "Skipped";
          const pts = q.points > 0 ? `+${q.points}` : "0";
          return (
            <li key={q.index} className="question-summary-row">
              <span className="leaderboard-rank">{q.index + 1}</span>
              <span className="leaderboard-name" title={q.text}>{q.text.slice(0, 50)}</span>
              <span className="mark-label">{status}</span>
              <span className="leaderboard-score">{pts}</span>
            </li>
          );
        })}
      </ul>

      <div className="final-actions btn-group">
        <Button onClick={onReview}>Review my answers</Button>
        <Button variant="outline" onClick={onBack}>Back to standings</Button>
      </div>
    </Card>
  );
}
