// Ordered leaderboard with tie-aware ranks, pid highlighting, change badges, and pinned row.
import useRankChanges from "../hooks/useRankChanges";

// Formats a rank change value into "+n", "-n", or "new".
function formatChange(delta) {
  if (delta === null) return { text: "new", cls: "change-new" };
  if (delta > 0) return { text: `+${delta}`, cls: "change-up" };
  if (delta < 0) return { text: `${delta}`, cls: "change-down" };
  return null;
}

// Renders the leaderboard rows and an optional pinned row when outside the top 10.
export default function LeaderboardList({
  top = [],
  allTop = null,
  myPid = null,
  myRank = null,
  playerName = "",
  showChange = false,
  showStats = false,
  compact = false,
}) {
  const changes = useRankChanges(showChange ? top : []);
  const checkList = allTop || top;
  const inTop = Boolean(myPid && checkList.some((entry) => entry.pid === myPid));

  const listClass = [
    "leaderboard",
    compact ? "leaderboard--compact" : "",
    showStats ? "rank-table" : "",
  ].filter(Boolean).join(" ");

  return (
    <div>
      <ol className={listClass} aria-label="Leaderboard">
        {top.map((entry, idx) => {
          const isMe = Boolean(myPid && entry.pid === myPid);
          const change = showChange ? formatChange(changes[entry.pid]) : null;
          const rowClass = isMe
            ? "leaderboard-row leaderboard-row--me"
            : "leaderboard-row";
          return (
            <li key={entry.pid || `${entry.name}-${idx}`} className={rowClass}>
              <span className="leaderboard-rank">{entry.rank ?? idx + 1}</span>
              <span className="leaderboard-name" title={entry.name}>
                {entry.name}
              </span>
              {showStats && (
                <>
                  <span className="rank-col-meta">{entry.games ?? 0}g</span>
                  <span className="rank-col-meta">
                    {entry.accuracy !== null && entry.accuracy !== undefined ? `${entry.accuracy}%` : "—"}
                  </span>
                </>
              )}
              {change && (
                <span className={`leaderboard-change ${change.cls}`}>
                  {change.text}
                </span>
              )}
              <span className="leaderboard-score">
                {entry.score.toLocaleString()}
              </span>
            </li>
          );
        })}
      </ol>

      {myRank && myPid && !inTop && (
        <>
          <hr className="divider" />
          <div className="leaderboard-row leaderboard-row--me leaderboard-pinned">
            <span className="leaderboard-rank">{myRank.rank}</span>
            <span className="leaderboard-name" title={playerName || "You"}>
              {playerName || "You"}
            </span>
            <span className="leaderboard-score">
              {myRank.score.toLocaleString()}
            </span>
          </div>
        </>
      )}
    </div>
  );
}
