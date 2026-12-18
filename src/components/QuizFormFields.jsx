// Form body component for quiz metadata, question editors, and save/cancel actions.
import { MAX_QUESTIONS, MIN_QUESTIONS } from "../config/constants";
import Button from "./Button";
import Input from "./Input";
import QuestionEditor from "./QuestionEditor";

// Renders the quiz title, timing, question list, and form action buttons.
export default function QuizFormFields({
  form,
  saving,
  onSubmit,
  onCancel,
}) {
  const { values, errors } = form;

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="card quiz-form-meta">
        <div data-error={errors.title ? "true" : undefined}>
          <Input
            label="Quiz title"
            name="title"
            value={values.title}
            onChange={(e) => form.setTitle(e.target.value)}
            onBlur={() => form.touchField("title")}
            error={errors.title}
            placeholder="Friday Night Trivia"
          />
        </div>
        <div data-error={errors.secondsPerQuestion ? "true" : undefined}>
          <Input
            label="Seconds per question"
            name="secondsPerQuestion"
            type="number"
            value={values.secondsPerQuestion}
            onChange={(e) => form.setSeconds(e.target.value)}
            onBlur={() => form.touchField("secondsPerQuestion")}
            error={errors.secondsPerQuestion}
          />
        </div>
      </div>

      <div className="question-list">
        {values.questions.map((question, idx) => (
          <QuestionEditor
            key={question.id}
            index={idx}
            question={question}
            errors={errors.questions?.[question.id]}
            onText={form.updateQuestionText}
            onOption={form.updateOption}
            onCorrect={form.setCorrect}
            onRemove={form.removeQuestion}
            canRemove={values.questions.length > MIN_QUESTIONS}
            onBlurField={form.touchField}
          />
        ))}
      </div>

      <div className="add-question-row">
        <Button
          variant="outline"
          onClick={form.addQuestion}
          disabled={values.questions.length >= MAX_QUESTIONS}
        >
          Add question
        </Button>
        <span className="dashboard-count">
          {values.questions.length} / {MAX_QUESTIONS} questions
        </span>
      </div>

      <div className="form-actions">
        <Button type="submit" loading={saving} disabled={saving}>
          Save quiz
        </Button>
        <Button variant="outline" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
