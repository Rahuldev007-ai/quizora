// Per-question result screen showing correct/wrong options, player rank, and top 10.
import AnswerOption from "./AnswerOption";
import Card from "./Card";
import LeaderboardList from "./LeaderboardList";
import SectionLabel from "./SectionLabel";

const LETTERS = ["A", "B", "C", "D"];

// Determines visual state for each option after the answer is revealed.
function getOptionState(idx, selected, correctIndex) {
  if (idx === correctIndex) return "correct";
  if (idx === selected) return "wrong";
  return "idle";
}

// Renders question outcome, player rank/score, and the top 10 leaderboard.
export default function ResultView({
  question,
  result,
  selected,
  myPid,
  myRank,
  playerName,
  message,
}) {
  const isCorrect = selected === result.correctIndex;
  const didNotAnswer = selected === null || selected === undefined;

  return (
    <Card className="fade-in">
      <SectionLabel>Result</SectionLabel>
      {message && <p className="question-status">{message}</p>}
      <h1>
        {didNotAnswer ? (
          "You did not answer."
        ) : isCorrect ? (
          <>Correct, <em>well done.</em></>
        ) : (
          <>Not this time, <em>keep going.</em></>
        )}
      </h1>

      {question && (
        <div className="answer-list">
          {question.options.map((opt, idx) => (
            <AnswerOption
              key={LETTERS[idx]}
              letter={LETTERS[idx]}
              text={opt}
              selected={selected === idx}
              disabled
              state={getOptionState(idx, selected, result.correctIndex)}
            />
          ))}
        </div>
      )}

      {myRank && (
        <p className="rank-summary">
          You are #{myRank.rank} with {myRank.score.toLocaleString()} points
        </p>
      )}

      <hr className="divider" />
      <SectionLabel>Leaderboard</SectionLabel>
      <LeaderboardList
        top={result.top}
        myPid={myPid}
        myRank={myRank}
        playerName={playerName}
        showChange
      />
      <p className="question-status">
        {result.isLast ? "That was the last question." : "Next question coming up."}
      </p>
    </Card>
  );
}
