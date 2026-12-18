// Fallback 404 page for unmatched routes.
import { useEffect } from "react";
import SectionLabel from "../components/SectionLabel";
import { APP_NAME } from "../config/constants";

// Renders a 404 heading when no route matches.
export default function NotFoundPage() {
  useEffect(() => {
    document.title = `Page not found | ${APP_NAME}`;
  }, []);

  return (
    <section className="container container--form fade-in">
      <SectionLabel>404</SectionLabel>
      <h1>
        Page not <em>found.</em>
      </h1>
    </section>
  );
}
