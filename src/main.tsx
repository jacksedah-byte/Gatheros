import '@vly-ai/integrations';
import { Toaster } from "@/components/ui/sonner";
import { RequireAuth } from "@/components/RequireAuth";
import { AppShell } from "@/components/app/AppShell";
import { BrandingSync } from "@/components/BrandingSync";
import { VlyToolbar } from "../vly-toolbar-readonly.tsx";
import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { ConvexReactClient } from "convex/react";
import React, { StrictMode, useEffect, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router";
import "./index.css";

// Lazy load route components for better code splitting
const Landing = lazy(() => import("./pages/Landing.tsx"));
const AuthPage = lazy(() => import("./pages/Auth.tsx"));
const Dashboard = lazy(() => import("./pages/app/Dashboard.tsx"));
const Calendar = lazy(() => import("./pages/app/Calendar.tsx"));
const CRM = lazy(() => import("./pages/app/CRM.tsx"));
const BusinessDevelopment = lazy(() => import("./pages/app/BusinessDevelopment.tsx"));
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
const Assets = lazy(() => import("./pages/app/Assets.tsx"));
const Contracts = lazy(() => import("./pages/app/Contracts.tsx"));
const Risk = lazy(() => import("./pages/app/Risk.tsx"));
const MNE = lazy(() => import("./pages/app/MNE.tsx"));
const Knowledge = lazy(() => import("./pages/app/Knowledge.tsx"));
const CMS = lazy(() => import("./pages/app/CMS.tsx"));
const Reports = lazy(() => import("./pages/app/Reports.tsx"));
const Assistant = lazy(() => import("./pages/app/Assistant.tsx"));
const Admin = lazy(() => import("./pages/app/Admin.tsx"));
const NotFound = lazy(() => import("./pages/NotFound.tsx"));

// Simple loading fallback for route transitions
function RouteLoading() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="animate-pulse text-xs tracking-wide text-muted-foreground uppercase">Opening GatherOS…</div>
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
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground p-6">
          <div className="max-w-lg text-center">
            <p className="text-sm font-semibold">Preview runtime error</p>
            <p className="mt-2 text-xs text-muted-foreground break-words">
              {this.state.message}
            </p>
            {this.state.stack && (
              <pre className="mt-3 text-left text-[10px] leading-4 text-muted-foreground/80 max-h-40 overflow-auto rounded border border-border/60 p-2">
                {this.state.stack}
              </pre>
            )}
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const convex = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL as string);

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

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RootErrorBoundary>
      <ToolbarErrorBoundary>
        <VlyToolbar />
      </ToolbarErrorBoundary>
      <ConvexAuthProvider client={convex}>
        <BrandingSync />
        <BrowserRouter>
          <RouteSyncer />
          <Suspense fallback={<RouteLoading />}>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/auth" element={<AuthPage redirectAfterAuth="/dashboard" />} />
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
                <Route path="/calendar" element={<Calendar />} />
                <Route path="/crm" element={<CRM />} />
                <Route path="/business-development" element={<BusinessDevelopment />} />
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
                <Route path="/assets" element={<Assets />} />
                <Route path="/contracts" element={<Contracts />} />
                <Route path="/risk" element={<Risk />} />
                <Route path="/mne" element={<MNE />} />
                <Route path="/knowledge" element={<Knowledge />} />
                <Route path="/cms" element={<CMS />} />
                <Route path="/reports" element={<Reports />} />
                <Route path="/assistant" element={<Assistant />} />
                <Route path="/admin" element={<Admin />} />
                <Route path="/app" element={<Navigate to="/dashboard" replace />} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
        <Toaster />
      </ConvexAuthProvider>
    </RootErrorBoundary>
  </StrictMode>,
);
