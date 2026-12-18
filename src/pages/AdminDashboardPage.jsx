// Host dashboard page at "/admin" listing saved quizzes with create, demo seed, and delete.
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Button from "../components/Button";
import ConfirmDialog from "../components/ConfirmDialog";
import EmptyState from "../components/EmptyState";
import Loader from "../components/Loader";
import QuizCard from "../components/QuizCard";
import SectionLabel from "../components/SectionLabel";
import { APP_NAME } from "../config/constants";
import { deleteQuiz, getQuizzes, seedDemoQuiz } from "../services/quizService";

// Renders the quiz management dashboard for the signed-in host.
export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const [quizzes, setQuizzes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [targetQuiz, setTargetQuiz] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Loads all quizzes from storage and handles error state.
  const loadQuizzes = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const list = await getQuizzes();
      setQuizzes(list);
    } catch {
      setError("Could not load quizzes.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = `Admin dashboard | ${APP_NAME}`;
    loadQuizzes();
  }, [loadQuizzes]);

  // Seeds a demo quiz and refreshes the list.
  async function handleSeedDemo() {
    await seedDemoQuiz();
    loadQuizzes();
  }

  // Deletes the selected quiz and removes it from state.
  async function handleConfirmDelete() {
    if (!targetQuiz || deleting) return;
    setDeleting(true);
    try {
      await deleteQuiz(targetQuiz.id);
      setQuizzes((prev) => prev.filter((q) => q.id !== targetQuiz.id));
      setTargetQuiz(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="container fade-in">
      <div className="dashboard-header">
        <div>
          <SectionLabel>Dashboard</SectionLabel>
          <h1>
            Your <em>quizzes.</em>
          </h1>
          <p className="dashboard-count">{quizzes.length} quizzes</p>
        </div>
        <Button onClick={() => navigate("/admin/quiz/new")}>Create quiz</Button>
      </div>

      {loading && <Loader />}

      {!loading && error && (
        <EmptyState
          title="Something went wrong"
          message={error}
          actionLabel="Try again"
          onAction={loadQuizzes}
        />
      )}

      {!loading && !error && quizzes.length === 0 && (
        <EmptyState
          title="No quizzes yet"
          message="Create your first quiz to get started."
          actionLabel="Create quiz"
          onAction={() => navigate("/admin/quiz/new")}
          secondaryLabel="Add demo quiz"
          onSecondaryAction={handleSeedDemo}
        />
      )}

      {!loading && !error && quizzes.length > 0 && (
        <div className="quiz-grid">
          {quizzes.map((quiz) => (
            <QuizCard key={quiz.id} quiz={quiz} onDelete={setTargetQuiz} />
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(targetQuiz)}
        title={targetQuiz ? `Delete "${targetQuiz.title}"?` : ""}
        message="This cannot be undone."
        confirmLabel="Delete"
        onConfirm={handleConfirmDelete}
        onCancel={() => setTargetQuiz(null)}
        loading={deleting}
      />
    </section>
  );
}
