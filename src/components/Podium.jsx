// Editorial 3-column podium (2nd, 1st, 3rd) supporting ties and fewer than 3 players.
export default function Podium({ top = [], myPid = null }) {
  if (!top || top.length === 0) return null;

  const ordered = [
    top[1] ? { entry: top[1], slot: "second" } : null,
    top[0] ? { entry: top[0], slot: "first" } : null,
    top[2] ? { entry: top[2], slot: "third" } : null,
  ].filter(Boolean);

  return (
    <div className="podium" aria-label="Top 3 podium">
      {ordered.map(({ entry, slot }) => {
        const isFirst = slot === "first";
        const isMe = Boolean(myPid && entry.pid === myPid);
        const colClass = [
          "podium-col",
          `podium-col--${slot}`,
          isFirst ? "is-first" : "",
          isMe ? "is-celebrating" : "",
        ]
          .filter(Boolean)
          .join(" ");

        return (
          <div key={entry.pid || `${entry.name}-${slot}`} className={colClass}>
            <span className="podium-rank">{entry.rank ?? 1}</span>
            <span className="podium-name" title={entry.name}>
              {entry.name}
            </span>
            <span className="podium-score">
              {entry.score.toLocaleString()}
            </span>
          </div>
        );
      })}
    </div>
  );
}
