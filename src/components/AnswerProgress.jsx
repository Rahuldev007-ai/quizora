// Accessible progress bar showing how many players have answered the current question.
export default function AnswerProgress({ answered = 0, totalPlayers = 0 }) {
  const max = Math.max(1, totalPlayers);
  const value = Math.min(max, Math.max(0, answered));

  return (
    <div className="answer-progress">
      <progress
        className="countdown-bar"
        role="progressbar"
        value={totalPlayers > 0 ? value : 0}
        max={max}
        aria-valuenow={answered}
        aria-valuemin={0}
        aria-valuemax={totalPlayers}
      />
      <p className="answer-progress__text">
        {answered} of {totalPlayers} answered
      </p>
    </div>
  );
}
