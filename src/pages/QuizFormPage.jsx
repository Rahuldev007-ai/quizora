// Create and edit quiz page at "/admin/quiz/new" and "/admin/quiz/:id".
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import ConfirmDialog from "../components/ConfirmDialog";
import EmptyState from "../components/EmptyState";
import Loader from "../components/Loader";
import QuizFormFields from "../components/QuizFormFields";
import SectionLabel from "../components/SectionLabel";
import { APP_NAME } from "../config/constants";
import useQuizForm from "../hooks/useQuizForm";
import { getQuiz, saveQuiz } from "../services/quizService";
import { hasErrors } from "../utils/validators";

// Scrolls smoothly to the first invalid field and focuses it.
function focusFirstError() {
  const firstInvalid = document.querySelector('[data-error="true"]');
  if (!firstInvalid) return;
  firstInvalid.scrollIntoView({ behavior: "smooth", block: "center" });
  const target = firstInvalid.matches("input, textarea")
    ? firstInvalid
    : firstInvalid.querySelector("input, textarea");
  target?.focus();
}

// Renders the quiz create/edit page with validation and unsaved-changes guard.
export default function QuizFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEditing = Boolean(id);
  const [loadedQuiz, setLoadedQuiz] = useState(null);
  const [loading, setLoading] = useState(isEditing);
  const [notFound, setNotFound] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [discardOpen, setDiscardOpen] = useState(false);

  const form = useQuizForm(loadedQuiz);

  useEffect(() => {
    document.title = `${isEditing ? "Edit quiz" : "New quiz"} | ${APP_NAME}`;
  }, [isEditing]);

  useEffect(() => {
    if (!isEditing) return undefined;
    let active = true;
    getQuiz(id).then((quiz) => {
      if (!active) return;
      if (!quiz) setNotFound(true);
      else setLoadedQuiz(quiz);
      setLoading(false);
    });
    return () => { active = false; };
  }, [id, isEditing]);

  useEffect(() => {
    if (!form.dirty) return undefined;
    // Warns the user before closing or refreshing with unsaved changes.
    function handleBeforeUnload(e) {
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [form.dirty]);

  // Validates and persists the quiz, or scrolls to the first error.
  async function handleSubmit(e) {
    e.preventDefault();
    if (saving) return;
    setSaveError("");
    const nextErrors = form.validateAll();
    if (hasErrors(nextErrors)) {
      window.requestAnimationFrame(focusFirstError);
      return;
    }
    setSaving(true);
    try {
      await saveQuiz(form.getCleanQuiz());
      form.markClean();
      navigate("/admin");
    } catch {
      setSaveError("Could not save quiz. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  // Opens discard confirmation if dirty, otherwise returns to dashboard.
  function handleCancel() {
    if (form.dirty) setDiscardOpen(true);
    else navigate("/admin");
  }

  if (loading) return <Loader />;
  if (notFound) {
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
      <SectionLabel>Quiz Editor</SectionLabel>
      <h1>{isEditing ? <>Edit <em>quiz.</em></> : <>New <em>quiz.</em></>}</h1>
      {saveError && <p className="error-banner" role="alert">{saveError}</p>}

      <QuizFormFields
        form={form}
        saving={saving}
        onSubmit={handleSubmit}
        onCancel={handleCancel}
      />

      <ConfirmDialog
        open={discardOpen}
        title="Discard changes?"
        message="You have unsaved changes that will be lost."
        confirmLabel="Discard"
        onConfirm={() => navigate("/admin")}
        onCancel={() => setDiscardOpen(false)}
      />
    </section>
  );
}
