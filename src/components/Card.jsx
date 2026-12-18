// Simple white bordered card container.
export default function Card({ children, className = "" }) {
  const classes = className ? `card ${className}` : "card";
  return <div className={classes}>{children}</div>;
}
