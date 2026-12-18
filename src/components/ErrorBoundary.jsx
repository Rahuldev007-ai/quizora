// Error boundary catching render errors and offering a page reload action.
import { Component } from "react";
import Button from "./Button";

// Catches unexpected React render errors around application routes.
export default class ErrorBoundary extends Component {
  // Initializes boundary state without an error.
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  // Updates state when a child component throws during rendering.
  static getDerivedStateFromError() {
    return { hasError: true };
  }

  // Reloads the current page to recover from the error.
  handleReload = () => {
    window.location.reload();
  };

  // Renders fallback UI on error or children normally.
  render() {
    if (this.state.hasError) {
      return (
        <section className="container container--form fade-in">
          <div className="empty-state">
            <h1 className="empty-state__title">Something went wrong</h1>
            <p className="empty-state__message">
              Please reload the page to continue.
            </p>
            <Button onClick={this.handleReload}>Reload</Button>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}
