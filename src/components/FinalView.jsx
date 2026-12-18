// Final end-of-quiz view with standings, inline dashboard, and answer review.
import { useState } from "react";
import AnswerReview from "./AnswerReview";
import Button from "./Button";
import Card from "./Card";
import LeaderboardList from "./LeaderboardList";
import PlayerDashboard from "./PlayerDashboard";
import Podium from "./Podium";
import SectionLabel from "./SectionLabel";

// Renders final standings, or toggles to PlayerDashboard / AnswerReview in-place.
export default function FinalView({
  finalTop = [],
  myPid,
  myRank,
  playerName,
  review,
  reviewLoading,
  reviewError,
  onRequestReview,
  onHome,
}) {
  const [view, setView] = useState("standings");

  if (view === "dashboard") {
    return (
      <PlayerDashboard
        review={review}
        loading={reviewLoading}
        error={reviewError}
        onBack={() => setView("standings")}
        onReview={() => setView("review")}
        onRetry={onRequestReview}
      />
    );
  }

  if (view === "review") {
    return <AnswerReview review={review} onBack={() => setView("dashboard")} />;
  }

  const podiumEntries = (finalTop || []).slice(0, 3);
  const restEntries = (finalTop || []).slice(3, 10);
  const inTop = Boolean(myPid && finalTop.some((e) => e.pid === myPid));

  return (
    <Card className="fade-in">
      <SectionLabel>Final Standings</SectionLabel>
      <h1>Thank you for <em>playing.</em></h1>

      <Podium top={podiumEntries} myPid={myPid} />

      {(restEntries.length > 0 || (myRank && myPid && !inTop)) && (
        <>
          <hr className="divider" />
          <LeaderboardList
            top={restEntries}
            allTop={finalTop}
            myPid={myPid}
            myRank={myRank}
            playerName={playerName}
            compact
          />
        </>
      )}

      {myRank && (
        <p className="rank-summary">
          You finished #{myRank.rank} with {myRank.score.toLocaleString()} points.
        </p>
      )}

      <div className="final-actions btn-group">
        <Button onClick={() => setView("dashboard")}>Show dashboard</Button>
        <Button
          variant="outline"
          onClick={() => setView(review ? "review" : "dashboard")}
        >
          Review my answers
        </Button>
        <Button variant="outline" onClick={onHome}>Back to home</Button>
      </div>
    </Card>
  );
}
