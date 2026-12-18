// Slim connection status banner shown below the navbar when not online.
export default function ConnectionBanner({ status = "online" }) {
  const visible = status !== "online";
  const isOffline = status === "offline";
  const bannerClass = visible
    ? isOffline
      ? "connection-banner connection-banner--offline is-visible"
      : "connection-banner connection-banner--reconnecting is-visible"
    : "connection-banner";

  return (
    <div className="connection-banner-slot" role="status" aria-live="polite">
      {visible && (
        <div className={bannerClass}>
          {isOffline
            ? "You are offline. Check your connection."
            : "Reconnecting... your score is safe."}
        </div>
      )}
    </div>
  );
}
