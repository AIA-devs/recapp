import { Component, type ReactNode } from "react";

export class ErrorBoundary extends Component<{ children: ReactNode; resetKey: string }, { failed: string | null; key: string }> {
  state = { failed: null as string | null, key: this.props.resetKey };

  static getDerivedStateFromError(error: unknown): { failed: string } {
    return { failed: error instanceof Error ? error.message : String(error) };
  }

  static getDerivedStateFromProps(props: { resetKey: string }, state: { failed: string | null; key: string }): { failed: string | null; key: string } | null {
    return props.resetKey === state.key ? null : { failed: null, key: props.resetKey };
  }

  render() {
    if (this.state.failed === null) return this.props.children;
    return (
      <main className="catalog" data-testid="crash">
        <p className="notice">
          This page of the playground failed: {this.state.failed}{" "}
          <button type="button" className="ghost accent" onClick={() => window.location.reload()}>
            Reload the page
          </button>
        </p>
      </main>
    );
  }
}
