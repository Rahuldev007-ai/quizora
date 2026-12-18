// Reusable labeled input field with inline validation error display.
export default function Input({
  label,
  name,
  value,
  onChange,
  onBlur,
  error,
  type = "text",
  placeholder = "",
  disabled = false,
}) {
  const inputClass = error ? "field__input field__input--error" : "field__input";
  const errorId = `${name}-error`;

  return (
    <div className="field">
      {label && (
        <label className="field__label" htmlFor={name}>
          {label}
        </label>
      )}
      <input
        id={name}
        name={name}
        type={type}
        className={inputClass}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? errorId : undefined}
      />
      {error && (
        <span id={errorId} className="field__error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
