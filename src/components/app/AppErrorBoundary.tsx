import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { useMutation } from "convex/react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Component, useCallback, type ErrorInfo, type ReactNode } from "react";
import { Link } from "react-router";

type BoundaryProps = {
  children: ReactNode;
  onError: (error: Error, info: ErrorInfo) => void;
};

type BoundaryState = {
  error: Error | null;
};

class Boundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    this.props.onError(error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="mx-auto flex min-h-[55vh] max-w-xl flex-col items-center justify-center text-center">
        <span className="flex size-12 items-center justify-center rounded-2xl border border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300">
          <AlertTriangle className="size-5" />
        </span>
        <p className="font-display mt-4 text-xl font-semibold tracking-tight">
          This view stopped unexpectedly.
        </p>
        <p className="mt-2 max-w-md text-[12px] leading-5 text-muted-foreground">
          The failure has been recorded in the operations log with the route and
          component trace. Your data was not changed by this screen.
        </p>
        <p className="mt-2 max-w-md rounded-lg border border-border bg-secondary/30 px-3 py-2 font-mono text-[10.5px] break-words text-muted-foreground">
          {this.state.error.message || "Unknown runtime error"}
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <Button
            size="sm"
            className="gap-1.5"
            onClick={() => window.location.reload()}
          >
            <RefreshCw className="size-3.5" /> Reload this view
          </Button>
          <Button size="sm" variant="outline" asChild>
            <Link to="/dashboard">Back to overview</Link>
          </Button>
        </div>
      </div>
    );
  }
}

export function AppErrorBoundary({ children }: { children: ReactNode }) {
  const report = useMutation(api.operations.reportClientError);

  const handleError = useCallback(
    (error: Error, info: ErrorInfo) => {
      void report({
        message: error.message || "Unknown render error",
        stack: [error.stack, info.componentStack].filter(Boolean).join("\n\n"),
        source: "react-error-boundary",
        href: window.location.href,
        userAgent: navigator.userAgent,
        severity: "critical",
      }).catch(() => undefined);
    },
    [report],
  );

  return <Boundary onError={handleError}>{children}</Boundary>;
}
