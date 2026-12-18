// Live countdown hook; serverOffsetMs corrects for skewed device clocks when a question arrives.
import { useEffect, useState } from "react";

// Computes remaining milliseconds and progress fraction from endsAt and server offset.
export default function useCountdown(endsAt, serverOffsetMs, totalMs) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!endsAt) return undefined;
    setNow(Date.now());
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (endsAt - (current + serverOffsetMs) <= 0) {
        window.clearInterval(timer);
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [endsAt, serverOffsetMs]);

  if (!endsAt || !totalMs) {
    return { remainingMs: 0, fraction: 0 };
  }

  const remainingMs = Math.max(0, endsAt - (now + serverOffsetMs));
  const fraction = Math.min(1, Math.max(0, remainingMs / totalMs));
  return { remainingMs, fraction };
}
