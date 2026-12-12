import "@vly-ai/integrations";
import { Toaster } from "@/components/ui/sonner";
import { RequireAuth } from "@/components/RequireAuth";
import { AppShell } from "@/components/app/AppShell";
import { BrandingSync } from "@/components/BrandingSync";
import { StudioThemeSync } from "@/components/StudioThemeSync";
import { VlyToolbar } from "../vly-toolbar-readonly.tsx";
import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { ConvexReactClient } from "convex/react";
import React, { StrictMode, useEffect, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router";
import "./index.css";

// Lazy load route components for better code splitting
const Landing = lazy(() => import("./pages/Landing.tsx"));
const PublicPage = lazy(() => import("./pages/PublicPage.tsx"));
const Studio = lazy(() => import("./pages/app/Studio.tsx"));
const AuthPage = lazy(() => import("./pages/Auth.tsx"));
const Dashboard = lazy(() => import("./pages/app/Dashboard.tsx"));
const Calendar = lazy(() => import("./pages/app/Calendar.tsx"));
const CRM = lazy(() => import("./pages/app/CRM.tsx"));
const BusinessDevelopment = lazy(
  () => import("./pages/app/BusinessDevelopment.tsx"),
);
const Projects = lazy(() => import("./pages/app/Projects.tsx"));
const ProjectDetail = lazy(() => import("./pages/app/ProjectDetail.tsx"));
const Events = lazy(() => import("./pages/app/Events.tsx"));
const EventDetail = lazy(() => import("./pages/app/EventDetail.tsx"));
const EventLive = lazy(() => import("./pages/app/EventLive.tsx"));
const Properties = lazy(() => import("./pages/app/Properties.tsx"));
const Finance = lazy(() => import("./pages/app/Finance.tsx"));
const Procurement = lazy(() => import("./pages/app/Procurement.tsx"));
const Suppliers = lazy(() => import("./pages/app/Suppliers.tsx"));
const Talent = lazy(() => import("./pages/app/Talent.tsx"));
const Sponsors = lazy(() => import("./pages/app/Sponsors.tsx"));
const Guests = lazy(() => import("./pages/app/Guests.tsx"));
const Marketing = lazy(() => import("./pages/app/Marketing.tsx"));
const People = lazy(() => import("./pages/app/People.tsx"));
const Directory = lazy(() => import("./pages/app/Directory.tsx"));
const Volunteers = lazy(() => import("./pages/app/Volunteers.tsx"));
const InternalPage = lazy(() => import("./pages/app/InternalPage.tsx"));
const Assets = lazy(() => import("./pages/app/Assets.tsx"));
const Contracts = lazy(() => import("./pages/app/Contracts.tsx"));
const Risk = lazy(() => import("./pages/app/Risk.tsx"));
const MNE = lazy(() => import("./pages/app/MNE.tsx"));
const Knowledge = lazy(() => import("./pages/app/Knowledge.tsx"));
const CMS = lazy(() => import("./pages/app/CMS.tsx"));
const Reports = lazy(() => import("./pages/app/Reports.tsx"));
const Assistant = lazy(() => import("./pages/app/Assistant.tsx"));
const Admin = lazy(() => import("./pages/app/Admin.tsx"));
const Controls = lazy(() => import("./pages/app/Controls.tsx"));
const Operations = lazy(() => import("./pages/app/Operations.tsx"));
const Portals = lazy(() => import("./pages/app/Portals.tsx"));
const Intelligence = lazy(() => import("./pages/app/Intelligence.tsx"));
const Portal = lazy(() => import("./pages/Portal.tsx"));
const SignDocument = lazy(() => import("./pages/SignDocument.tsx"));
const Notifications = lazy(() => import("./pages/app/Notifications.tsx"));
const Guides = lazy(() => import("./pages/app/Guides.tsx"));
const NotFound = lazy(() => import("./pages/NotFound.tsx"));

// Simple loading fallback for route transitions
function RouteLoading() {
  return (
    <div className="surface-glow flex min-h-screen items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-4">
        <div className="relative flex size-16 items-center justify-center rounded-full shadow-[0_18px_40px_-20px_rgba(7,27,21,0.7)]">
          <img
            src="/icon-192.png"
            alt="The Gathering & Co."
            className="size-16 rounded-full"
          />
          <span className="absolute -inset-1 -z-10 animate-pulse rounded-full bg-gradient-to-br from-[#0B6B4F]/30 to-[#155F8D]/30 blur-md" />
        </div>
        <p className="text-[9px] font-semibold tracking-[0.2em] text-muted-foreground uppercase">
          Opening GatherOS…
        </p>
      </div>
    </div>
  );
}

/** Silent error boundary — if VlyToolbar crashes it renders nothing instead of
 *  crashing the whole app (e.g. hook errors in the browser runtime). */
class ToolbarErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(err: Error) {
    console.warn("[VlyToolbar] Caught error, toolbar disabled:", err.message);
  }
  render() {
    return this.state.hasError ? null : this.props.children;
  }
}

/** Hard guard so runtime errors never leave the preview as a blank page. */
class RootErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string; stack: string }
> {
  state = { hasError: false, message: "", stack: "" };
  static getDerivedStateFromError(error: Error) {
    return {
      hasError: true,
      message: error.message || "Unknown runtime error",
      stack: error.stack || "",
    };
  }
  componentDidCatch(err: Error) {
    console.error("[Preview] Root crash:", err);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="surface-glow flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
          <div className="panel-shadow w-full max-w-lg rounded-3xl border border-border/80 bg-card p-7 text-center">
            <img
              src="/logo.png"
              alt="GatherOS"
              className="mx-auto size-10 rounded-xl"
            />
            <p className="font-display mt-5 text-xl font-semibold tracking-tight">
              Something interrupted the page.
            </p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground break-words">
              {this.state.message || "An unexpected runtime error occurred."}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex h-10 items-center rounded-xl bg-primary px-5 text-[11px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Reload the workspace
            </button>
            {this.state.stack && (
              <details className="mt-5 text-left">
                <summary className="cursor-pointer text-[10px] text-muted-foreground">
                  Technical details
                </summary>
                <pre className="mt-2 max-h-40 overflow-auto rounded-xl border border-border/60 bg-secondary/30 p-3 text-[9px] leading-4 text-muted-foreground/80">
                  {this.state.stack}
                </pre>
              </details>
            )}
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const convexUrl = import.meta.env.VITE_CONVEX_URL as string | undefined;

const convex = convexUrl ? new ConvexReactClient(convexUrl) : null;

const missingDatabase = !convex;

function RouteSyncer() {
  const location = useLocation();
  useEffect(() => {
    window.parent.postMessage(
      { type: "iframe-route-change", path: location.pathname },
      "*",
    );
  }, [location.pathname]);

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.data?.type === "navigate") {
        if (event.data.direction === "back") window.history.back();
        if (event.data.direction === "forward") window.history.forward();
      }
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  return null;
}

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  });
}

createRoot(document.getElementById("root")!).render(
  missingDatabase ? (
    <div
      style={{
        fontFamily: "Montserrat, system-ui, sans-serif",
        padding: "3rem 1.5rem",
        maxWidth: "34rem",
        margin: "0 auto",
        color: "#071b15",
        lineHeight: 1.6,
      }}
    >
      <h1 style={{ fontSize: "1.25rem" }}>GatherOS cannot start</h1>
      <p style={{ fontSize: "0.9rem" }}>
        This build has no database address. Set the <code>VITE_CONVEX_URL</code>{" "}
        build variable to the Convex deployment URL, then publish again.
      </p>
    </div>
  ) : (
  <StrictMode>
    <RootErrorBoundary>
      <ToolbarErrorBoundary>
        <VlyToolbar />
      </ToolbarErrorBoundary>
      <ConvexAuthProvider client={convex as ConvexReactClient}>
        <BrandingSync />
        <StudioThemeSync />
        <BrowserRouter>
          <RouteSyncer />
          <Suspense fallback={<RouteLoading />}>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/:slug" element={<PublicPage />} />
              <Route
                path="/auth"
                element={<AuthPage redirectAfterAuth="/dashboard" />}
              />
              <Route path="/sign/:token" element={<SignDocument />} />
              <Route path="/portal/:token" element={<Portal />} />
              <Route
                element={
                  <RequireAuth
                    redirectImmediately
                    title="Sign in to GatherOS"
                    description="The operating system for The Gathering & Co. is available to the team."
                  >
                    <AppShell />
                  </RequireAuth>
                }
              >
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/guides" element={<Guides />} />
                <Route path="/calendar" element={<Calendar />} />
                <Route path="/crm" element={<CRM />} />
                <Route
                  path="/business-development"
                  element={<BusinessDevelopment />}
                />
                <Route path="/projects" element={<Projects />} />
                <Route path="/projects/:id" element={<ProjectDetail />} />
                <Route path="/events" element={<Events />} />
                <Route path="/events/:id" element={<EventDetail />} />
                <Route path="/events/:id/live" element={<EventLive />} />
                <Route path="/properties" element={<Properties />} />
                <Route path="/finance" element={<Finance />} />
                <Route path="/procurement" element={<Procurement />} />
                <Route path="/suppliers" element={<Suppliers />} />
                <Route path="/talent" element={<Talent />} />
                <Route path="/sponsors" element={<Sponsors />} />
                <Route path="/guests" element={<Guests />} />
                <Route path="/marketing" element={<Marketing />} />
                <Route path="/people" element={<People />} />
                <Route path="/directory" element={<Directory />} />
                <Route path="/volunteers" element={<Volunteers />} />
                <Route path="/pages/:slug" element={<InternalPage />} />
                <Route path="/assets" element={<Assets />} />
                <Route path="/contracts" element={<Contracts />} />
                <Route path="/risk" element={<Risk />} />
                <Route path="/mne" element={<MNE />} />
                <Route path="/knowledge" element={<Knowledge />} />
                <Route path="/cms" element={<CMS />} />
                <Route path="/app/studio" element={<Studio />} />
                <Route path="/studio" element={<Navigate to="/app/studio" replace />} />
                <Route path="/reports" element={<Reports />} />
                <Route path="/assistant" element={<Assistant />} />
                <Route path="/notifications" element={<Notifications />} />
                <Route path="/controls" element={<Controls />} />
                <Route path="/operations" element={<Operations />} />
                <Route path="/portals" element={<Portals />} />
                <Route path="/intelligence" element={<Intelligence />} />
                <Route path="/admin" element={<Admin />} />
                <Route
                  path="/app"
                  element={<Navigate to="/dashboard" replace />}
                />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
        <Toaster />
      </ConvexAuthProvider>
    </RootErrorBoundary>
  </StrictMode>
  ),
);
