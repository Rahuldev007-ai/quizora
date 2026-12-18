// Status badge showing Live, Reconnecting, or Offline socket state.
const LABELS = {
  connecting: "Connecting...",
  online: "Live",
  reconnecting: "Reconnecting...",
  offline: "Offline",
};

// Renders a small accessible connection indicator pill.
export default function ConnectionBadge({ status = "connecting" }) {
  const label = LABELS[status] || LABELS.connecting;
  const dotClass =
    status === "online"
      ? "connection-dot connection-dot--online"
      : status === "offline"
        ? "connection-dot connection-dot--offline"
        : "connection-dot connection-dot--reconnecting";

  return (
    <div className="connection-badge" role="status">
      <span className={dotClass} aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
