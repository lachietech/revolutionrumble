import { Component } from "react";

import { Empty } from "../components/index.js";

export class ErrorBoundary extends Component {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? (
      <div className="container">
        <Empty
          title="Something went wrong"
          action={
            <button className="button" onClick={() => window.location.reload()}>
              Reload page
            </button>
          }
        >
          Please reload the page to try again. Your saved data is safe.
        </Empty>
      </div>
    ) : (
      this.props.children
    );
  }
}
