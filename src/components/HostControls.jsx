// Phase-aware host action buttons with confirmation for End quiz and Reset game.
import { useState } from "react";
import Button from "./Button";
import ConfirmDialog from "./ConfirmDialog";

// Renders only the controls valid for the current quiz phase.
export default function HostControls({
  phase,
  busy,
  isLast,
  totalPlayers = 0,
  onCreate,
  onNext,
  onEnd,
  onReset,
}) {
  const [confirmAction, setConfirmAction] = useState(null);

  // Executes the confirmed End or Reset action and closes the dialog.
  function handleConfirm() {
    if (confirmAction === "end") onEnd();
    if (confirmAction === "reset") onReset();
    setConfirmAction(null);
  }

  return (
    <div className="host-controls">
      {phase === "setup" && (
        <Button onClick={onCreate} loading={busy} disabled={busy}>
          Create game
        </Button>
      )}

      {phase === "lobby" && (
        <div className="host-controls__group">
          <Button
            onClick={onNext}
            loading={busy}
            disabled={busy || totalPlayers === 0}
          >
            Start first question
          </Button>
          {totalPlayers === 0 && (
            <span className="host-controls__hint">
              Waiting for at least one player
            </span>
          )}
        </div>
      )}

      {phase === "question" && (
        <div className="host-controls__group">
          <Button disabled>Question running...</Button>
          <Button variant="outline" onClick={() => setConfirmAction("end")}>
            End quiz
          </Button>
        </div>
      )}

      {phase === "result" && (
        <div className="host-controls__group">
          <Button onClick={onNext} loading={busy} disabled={busy}>
            {isLast ? "Show final results" : "Next question"}
          </Button>
          <Button variant="outline" onClick={() => setConfirmAction("end")}>
            End quiz
          </Button>
        </div>
      )}

      {phase === "finished" && (
        <Button variant="outline" onClick={() => setConfirmAction("reset")}>
          Reset game
        </Button>
      )}

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={confirmAction === "end" ? "End quiz now?" : "Reset game?"}
        message={
          confirmAction === "end"
            ? "Players will immediately see the final standings."
            : "This clears the current game and returns to setup."
        }
        confirmLabel={confirmAction === "end" ? "End quiz" : "Reset"}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
