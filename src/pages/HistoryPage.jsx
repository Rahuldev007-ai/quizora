// Player game history page at "/history" with distinct loading, error, empty, and list states.
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Card from "../components/Card";
import EmptyState from "../components/EmptyState";
import Loader from "../components/Loader";
import SectionLabel from "../components/SectionLabel";
import { APP_NAME } from "../config/constants";
import { getHistory } from "../services/historyService";
import { getPlayer } from "../services/playerService";

// Formats an ISO date string like "18 Dec 2026".
function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// Renders the list of finished quizzes the saved player participated in.
export default function HistoryPage() {
  const navigate = useNavigate();
  const [player] = useState(() => getPlayer());
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(Boolean(player));
  const [error, setError] = useState("");

  // Loads player history and maps db_unavailable to a friendly error message.
  const loadHistory = useCallback(async () => {
    if (!player) return;
    setLoading(true);
    setError("");
    try {
      setItems(await getHistory());
    } catch (err) {
      setError(
        err.message === "db_unavailable"
          ? "History is temporarily unavailable."
          : err.message || "Could not load history."
      );
    } finally {
      setLoading(false);
    }
  }, [player]);

  useEffect(() => {
    document.title = `Your history | ${APP_NAME}`;
    loadHistory();
  }, [loadHistory]);

  if (!player) {
    return (
      <section className="container container--form fade-in">
        <EmptyState
          title="No history yet"
          message="Enter your name to join a quiz first."
          actionLabel="Join quiz"
          onAction={() => navigate("/")}
        />
      </section>
    );
  }

  return (
    <section className="container container--form fade-in">
      <SectionLabel>Your history</SectionLabel>
      <h1>Previous <em>quizzes.</em></h1>

      {loading && <Loader />}
      {!loading && error && (
        <EmptyState
          title="History unavailable"
          message={error}
          actionLabel="Try again"
          onAction={loadHistory}
        />
      )}
      {!loading && !error && items.length === 0 && (
        <EmptyState
          title="No quizzes played"
          message="You have not played a quiz yet."
          actionLabel="Join a quiz"
          onAction={() => navigate("/")}
        />
      )}

      {!loading && !error && items.length > 0 && (
        <div className="history-list">
          {items.map((item) => (
            <Card key={item.gameId} className="history-card">
              <h2 className="quiz-card__title">{item.title}</h2>
              <p className="quiz-card__date">{formatDate(item.playedAt)}</p>
              <p className="quiz-card__meta">
                You finished #{item.rank || "—"} - {item.correctCount} of {item.totalQuestions} correct - {item.score.toLocaleString()} points
              </p>
              <Link to={`/history/${item.gameId}`} className="btn btn--outline">
                Review answers
              </Link>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
