// Global leaderboard page at "/leaderboard" with All-time and This-week tabs.
import { useCallback, useEffect, useState } from "react";
import Button from "../components/Button";
import Card from "../components/Card";
import EmptyState from "../components/EmptyState";
import LeaderboardList from "../components/LeaderboardList";
import Loader from "../components/Loader";
import Podium from "../components/Podium";
import SectionLabel from "../components/SectionLabel";
import { APP_NAME } from "../config/constants";
import { getLeaderboard } from "../services/leaderboardService";

// Formats an ISO timestamp as a short local time string.
function formatTime(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

// Renders the global leaderboard with tabs, podium, pinned player rank, and refresh cooldown.
export default function LeaderboardPage() {
  const [range, setRange] = useState("all");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(false);

  // Loads leaderboard entries for the selected range without clearing previous data.
  const loadBoard = useCallback(async (targetRange) => {
    setLoading(true);
    setError("");
    try {
      const res = await getLeaderboard(targetRange);
      setData(res);
    } catch (err) {
      setError(
        err.message === "db_unavailable"
          ? "Leaderboard is temporarily unavailable."
          : err.message || "Could not load leaderboard."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = `Leaderboard | ${APP_NAME}`;
    loadBoard(range);
  }, [range, loadBoard]);

  // Refreshes the active leaderboard and disables the button for 5 seconds.
  function handleRefresh() {
    if (cooldown) return;
    setCooldown(true);
    loadBoard(range);
    window.setTimeout(() => setCooldown(false), 5000);
  }

  const entries = data?.entries || [];
  const me = data?.me || null;

  return (
    <section className="container container--form fade-in">
      <SectionLabel>Global ranking</SectionLabel>
      <h1>Top <em>players.</em></h1>

      <div className="tabs-bar">
        <div className="tabs" role="group" aria-label="Leaderboard range">
          <button
            type="button"
            className={range === "all" ? "tab is-active" : "tab"}
            aria-pressed={range === "all"}
            onClick={() => setRange("all")}
          >
            All time
          </button>
          <button
            type="button"
            className={range === "week" ? "tab is-active" : "tab"}
            aria-pressed={range === "week"}
            onClick={() => setRange("week")}
          >
            This week
          </button>
        </div>
        <Button variant="outline" onClick={handleRefresh} disabled={cooldown || loading}>
          Refresh
        </Button>
      </div>

      {data?.updatedAt && (
        <p className="page-subtitle">Updated {formatTime(data.updatedAt)}</p>
      )}

      {loading && !data && <Loader />}

      {error && (
        <EmptyState
          title="Could not load rankings"
          message={error}
          actionLabel="Try again"
          onAction={() => loadBoard(range)}
        />
      )}

      {!loading && !error && entries.length === 0 && (
        <EmptyState title="No games played yet." message="Finish a live quiz to appear here." />
      )}

      {!error && entries.length > 0 && (
        <Card>
          <Podium top={entries.slice(0, 3)} myPid={me?.pid} />
          <hr className="divider" />
          <LeaderboardList
            top={entries}
            myPid={me?.pid}
            myRank={me}
            showStats
          />
          {me && !entries.some((e) => e.pid === me.pid) && (
            <p className="rank-summary">
              You are #{me.rank} with {me.score.toLocaleString()} points.
            </p>
          )}
        </Card>
      )}
    </section>
  );
}
