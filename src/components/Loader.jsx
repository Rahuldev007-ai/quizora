// Minimal CSS-only loading spinner for Suspense and async states.
export default function Loader() {
  return (
    <div className="loader-wrap" role="status" aria-label="Loading">
      <span className="loader" />
    </div>
  );
}
