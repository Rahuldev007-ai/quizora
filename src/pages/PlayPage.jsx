// Live player screen at "/play" rendering lobby, question, result, and final phases.
import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import Button from "../components/Button";
import Card from "../components/Card";
import ConnectionBanner from "../components/ConnectionBanner";
import FinalView from "../components/FinalView";
import QuestionView from "../components/QuestionView";
import ResultView from "../components/ResultView";
import SectionLabel from "../components/SectionLabel";
import { APP_NAME } from "../config/constants";
import useQuizSocket from "../hooks/useQuizSocket";
import { getPlayer } from "../services/playerService";

const PHASE_TITLES = {
  lobby: "Lobby",
  question: "Live question",
  result: "Result",
  finished: "Final standings",
};

// Renders the real-time quiz experience for an identified player.
export default function PlayPage() {
  const navigate = useNavigate();
  const [player] = useState(() => getPlayer());

  // Redirects to home if the server rejects the player identity.
  const handleInvalid = useCallback(() => {
    navigate("/", { replace: true });
  }, [navigate]);

  const quiz = useQuizSocket(player, handleInvalid);

  useEffect(() => {
    const label = PHASE_TITLES[quiz.phase] || "Play";
    document.title = `${label} | ${APP_NAME}`;
  }, [quiz.phase]);

  if (!player) {
    return <Navigate to="/" replace />;
  }

  // Leaves the live session and returns to the entry page.
  function handleLeave() {
    quiz.leave();
    navigate("/");
  }

  return (
    <section className="container container--form fade-in">
      <ConnectionBanner status={quiz.connection} />

      {quiz.phase === "lobby" && (
        <Card>
          <SectionLabel>02 · Lobby</SectionLabel>
          <h1>
            You're in, <em>{player.name}</em>.
          </h1>
          <div className="status-row">
            <span className="pulse-dot" aria-hidden="true" />
            <span>Waiting for the host to start the quiz.</span>
          </div>
          <Button variant="outline" onClick={handleLeave}>
            Leave
          </Button>
        </Card>
      )}

      {quiz.phase === "question" && quiz.question && (
        <QuestionView
          question={quiz.question}
          offsetMs={quiz.offsetMs}
          selected={quiz.selected}
          locked={quiz.locked}
          message={quiz.message}
          connection={quiz.connection}
          onAnswer={quiz.answer}
        />
      )}

      {quiz.phase === "result" && quiz.result && (
        <ResultView
          question={quiz.question}
          result={quiz.result}
          selected={quiz.selected}
          myPid={quiz.myPid}
          myRank={quiz.myRank}
          playerName={player.name}
          message={quiz.message}
        />
      )}

      {quiz.phase === "finished" && (
        <FinalView
          finalTop={quiz.final}
          myPid={quiz.myPid}
          myRank={quiz.myRank}
          playerName={player.name}
          review={quiz.review}
          reviewLoading={quiz.reviewLoading}
          reviewError={quiz.reviewError}
          onRequestReview={quiz.requestReview}
          onHome={handleLeave}
        />
      )}
    </section>
  );
}
