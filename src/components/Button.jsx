// Reusable button component supporting primary and outline variants.
export default function Button({
  variant = "primary",
  disabled = false,
  loading = false,
  children,
  onClick,
  type = "button",
}) {
  const variantClass = variant === "outline" ? "btn--outline" : "btn--primary";

  return (
    <button
      type={type}
      className={`btn ${variantClass}`}
      disabled={disabled || loading}
      onClick={onClick}
    >
      {loading ? "Loading..." : children}
    </button>
  );
}
