import { Component, type ReactNode } from "react";

/**
 * Keeps one broken panel from taking the whole page down. A Convex function that
 * is not on the deployment yet, or a failed read, shows a short note in place of
 * the panel.
 */
export class SafePanel extends Component<
  { children: ReactNode; label: string },
  { error: string | null }
> {
  state: { error: string | null } = { error: null };

  static getDerivedStateFromError(error: unknown) {
    const text = error instanceof Error ? error.message : String(error);
    return {
      error: text
        .replace(/^.*Uncaught Error: /, "")
        .split("\n")[0]
        .trim(),
    };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="rounded-xl border border-amber-600/30 bg-amber-600/5 p-4">
          <p className="text-[12px] font-semibold text-foreground">
            {this.props.label} could not load.
          </p>
          <p className="mt-1 text-[11px] leading-5 text-amber-800">{this.state.error}</p>
          <p className="mt-1 text-[10.5px] leading-4 text-muted-foreground">
            If the note says the function does not exist, the server code on this deployment is
            older than this screen. Deploy the server code, then open the tab again.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}
