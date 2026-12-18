// Thin countdown progress bar and serif remaining-seconds display.
export default function CountdownBar({ remainingMs, fraction }) {
  const seconds = Math.max(0, Math.ceil(remainingMs / 1000));

  return (
    <div className="countdown-wrap" role="timer">
      <progress
        className="countdown-bar"
        value={fraction}
        max={1}
        aria-label="Time remaining"
      />
      <span className="countdown-seconds">{seconds}s</span>
    </div>
  );
}
