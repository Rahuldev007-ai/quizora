// Live host control screen at "/admin/host/:id" for managing real-time quiz flow.
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import AnswerOption from "../components/AnswerOption";
import AnswerProgress from "../components/AnswerProgress";
import Card from "../components/Card";
import ConnectionBadge from "../components/ConnectionBadge";
import CountdownBar from "../components/CountdownBar";
import EmptyState from "../components/EmptyState";
import HostControls from "../components/HostControls";
import JoinInfo from "../components/JoinInfo";
import LeaderboardList from "../components/LeaderboardList";
import Loader from "../components/Loader";
import SectionLabel from "../components/SectionLabel";
import { APP_NAME, HOST_KEY } from "../config/constants";
import useCountdown from "../hooks/useCountdown";
import useHostSocket from "../hooks/useHostSocket";
import { getQuiz } from "../services/quizService";

const LETTERS = ["A", "B", "C", "D"];

// Renders live host controls, player count, question view, results, and leaderboard.
export default function HostPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [quiz, setQuiz] = useState(null);
  const [loading, setLoading] = useState(true);
  const host = useHostSocket(quiz, HOST_KEY);

  const totalMs = (host.question?.seconds || 0) * 1000;
  const { remainingMs, fraction } = useCountdown(
    host.phase === "question" ? host.question?.endsAt : 0,
    host.offsetMs,
    totalMs
  );

  useEffect(() => {
    document.title = `Host live | ${APP_NAME}`;
    let active = true;
    getQuiz(id).then((data) => {
      if (!active) return;
      setQuiz(data);
      setLoading(false);
    });
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    if (host.phase !== "question") return undefined;
    // Warns host before leaving tab while a question is actively running.
    function handleBeforeUnload(e) {
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [host.phase]);

  if (loading) return <Loader />;
  if (!quiz) {
    return (
      <section className="container container--form fade-in">
        <EmptyState
          title="Quiz not found"
          message="This quiz may have been deleted."
          actionLabel="Back to dashboard"
          onAction={() => navigate("/admin")}
        />
      </section>
    );
  }

  return (
    <section className="container container--form fade-in">
      <div className="host-header">
        <div>
          <SectionLabel>Live host</SectionLabel>
          <h1>{quiz.title} <em>live.</em></h1>
          <p className="page-subtitle">
            {quiz.questions.length} questions · {quiz.secondsPerQuestion} seconds each
          </p>
        </div>
        <ConnectionBadge status={host.connection} />
      </div>

      {host.error && <p className="error-banner" role="alert">{host.error}</p>}

      {host.phase !== "setup" && (
        <>
          <JoinInfo />
          <p className="player-count">{host.stats.totalPlayers} players joined</p>
        </>
      )}

      <Card>
        {host.phase === "setup" && (
          <p className="page-subtitle">
            Create the live room to let players join and begin when ready.
          </p>
        )}

        {host.phase === "question" && host.question && (
          <>
            <SectionLabel>
              Question {host.question.index + 1} of {host.question.total}
            </SectionLabel>
            <CountdownBar remainingMs={remainingMs} fraction={fraction} />
            <h2 className="question-heading">{host.question.text}</h2>
            {/* Server omits correctIndex during a running question so it cannot leak to clients. */}
            <div className="answer-list">
              {host.question.options.map((opt, idx) => (
                <AnswerOption key={LETTERS[idx]} letter={LETTERS[idx]} text={opt} disabled />
              ))}
            </div>
            <AnswerProgress answered={host.stats.answered} totalPlayers={host.stats.totalPlayers} />
          </>
        )}

        {host.phase === "result" && host.result && (
          <>
            <SectionLabel>Question {host.result.index + 1} result</SectionLabel>
            {host.question && (
              <div className="answer-list">
                {host.question.options.map((opt, idx) => (
                  <AnswerOption
                    key={LETTERS[idx]}
                    letter={LETTERS[idx]}
                    text={opt}
                    disabled
                    state={idx === host.result.correctIndex ? "correct" : "idle"}
                  />
                ))}
              </div>
            )}
            <AnswerProgress answered={host.stats.answered} totalPlayers={host.stats.totalPlayers} />
            <hr className="divider" />
            <SectionLabel>Top 10</SectionLabel>
            <LeaderboardList entries={host.result.top} />
          </>
        )}

        {host.phase === "finished" && (
          <>
            <SectionLabel>Complete</SectionLabel>
            <h2>Quiz <em>complete.</em></h2>
            <LeaderboardList entries={host.final || []} />
          </>
        )}

        <HostControls
          phase={host.phase}
          busy={host.busy}
          isLast={Boolean(host.result?.isLast)}
          totalPlayers={host.stats.totalPlayers}
          onCreate={host.createGame}
          onNext={host.nextQuestion}
          onEnd={host.endQuiz}
          onReset={host.resetGame}
        />
      </Card>
    </section>
  );
}
