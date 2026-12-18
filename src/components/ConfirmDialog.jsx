// Accessible confirmation modal with focus trap, focus restore, and Escape/backdrop close.
import { useEffect, useRef } from "react";

// Renders a centered confirmation dialog when open is true.
export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  onConfirm,
  onCancel,
  loading = false,
}) {
  const cancelRef = useRef(null);
  const confirmRef = useRef(null);
  const previousFocusRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    previousFocusRef.current = document.activeElement;
    cancelRef.current?.focus();

    // Handles Escape close and traps Tab focus inside the dialog.
    function handleKeyDown(e) {
      if (e.key === "Escape" && !loading) {
        onCancel();
        return;
      }
      if (e.key !== "Tab") return;
      if (e.shiftKey && document.activeElement === cancelRef.current) {
        e.preventDefault();
        confirmRef.current?.focus();
      } else if (!e.shiftKey && document.activeElement === confirmRef.current) {
        e.preventDefault();
        cancelRef.current?.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [open, loading, onCancel]);

  if (!open) return null;

  // Closes dialog when clicking directly on the dimmed backdrop.
  function handleBackdropClick(e) {
    if (e.target === e.currentTarget && !loading) onCancel();
  }

  return (
    <div className="dialog-backdrop" onClick={handleBackdropClick}>
      <div
        className="dialog fade-in"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
      >
        <h2 id="confirm-dialog-title" className="dialog__title">
          {title}
        </h2>
        <p className="dialog__message">{message}</p>
        <div className="dialog__actions">
          <button
            ref={cancelRef}
            type="button"
            className="btn btn--outline"
            onClick={onCancel}
            disabled={loading}
          >
            Cancel
          </button>
          <button
            ref={confirmRef}
            type="button"
            className="btn btn--danger"
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? "Deleting..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
