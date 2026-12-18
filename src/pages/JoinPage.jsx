// Player entry page at "/" handling name validation and returning-player state.
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Button from "../components/Button";
import Card from "../components/Card";
import Input from "../components/Input";
import SectionLabel from "../components/SectionLabel";
import { APP_NAME } from "../config/constants";
import useForm from "../hooks/useForm";
import { getPlayer, savePlayer } from "../services/playerService";
import { validatePlayerName } from "../utils/validators";

// Validates the join form fields and returns an errors map.
function validateJoinForm(values) {
  return { name: validatePlayerName(values.name) };
}

// Renders player identification, returning-player card, and host sign-in link.
export default function JoinPage() {
  const navigate = useNavigate();
  const savedPlayer = getPlayer();
  const [editing, setEditing] = useState(!savedPlayer);

  useEffect(() => {
    document.title = `Join the quiz | ${APP_NAME}`;
  }, []);

  // Saves trimmed player name and navigates to the live play screen.
  function handleJoin(values) {
    savePlayer(values.name);
    navigate("/play");
  }

  const { values, errors, submitting, handleChange, handleBlur, handleSubmit } =
    useForm({
      initialValues: { name: savedPlayer ? savedPlayer.name : "" },
      validate: validateJoinForm,
      onSubmit: handleJoin,
    });

  return (
    <section className="container container--form fade-in">
      <SectionLabel>01 · Your details</SectionLabel>
      <h1>
        Join the live quiz, <em>tonight.</em>
      </h1>
      <p className="page-subtitle">
        Every evening at 9 pm. Ten seconds per question.
      </p>

      {savedPlayer && !editing ? (
        <Card>
          <h2 className="card-title">
            Welcome back, <em>{savedPlayer.name}</em>
          </h2>
          <div className="btn-group">
            <Button onClick={() => navigate("/play")}>Continue</Button>
            <Button variant="outline" onClick={() => setEditing(true)}>
              Change name
            </Button>
          </div>
        </Card>
      ) : (
        <Card>
          <form onSubmit={handleSubmit} noValidate>
            <Input
              label="Your name"
              name="name"
              value={values.name}
              onChange={handleChange}
              onBlur={handleBlur}
              error={errors.name}
              placeholder="Enter your display name"
            />
            <Button type="submit" loading={submitting} disabled={submitting}>
              Join quiz
            </Button>
          </form>
        </Card>
      )}

      <blockquote className="pull-quote">
        “A live quiz so smooth, it feels effortless.”
      </blockquote>
      <Link to="/admin/login" className="host-link">
        Host? Sign in
      </Link>
    </section>
  );
}
