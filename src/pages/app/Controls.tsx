import {
  EmptyState,
  PageHeader,
  Panel,
  StatusPill,
} from "@/components/app/primitives";
import { AccessPanel } from "@/components/controls/AccessPanel";
import { CommunicationsPanel } from "@/components/controls/CommunicationsPanel";
import { DataPanel } from "@/components/controls/DataPanel";
import { DocumentsPanel } from "@/components/controls/DocumentsPanel";
import { WorkflowPanel } from "@/components/controls/WorkflowPanel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/convex/_generated/api";
import { cn } from "@/lib/utils";
import { useQuery } from "convex/react";
import {
  Activity,
  ArrowUpRight,
  Database,
  FileSignature,
  Gauge,
  GitBranch,
  Link2,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { Link, useSearchParams } from "react-router";

const TABS = [
  "access",
  "workflow",
  "communications",
  "documents",
  "data",
] as const;

const TAB_META = {
  access: {
    label: "Access & security",
    icon: ShieldCheck,
    description: "Scopes, delegation and access reviews",
  },
  workflow: {
    label: "Approval workflow",
    icon: GitBranch,
    description: "Policies, steps and approval history",
  },
  communications: {
    label: "Communications",
    icon: Mail,
    description: "Templates, preferences and delivery outbox",
  },
  documents: {
    label: "Documents & signing",
    icon: FileSignature,
    description: "Templates, PDFs and signature evidence",
  },
  data: {
    label: "Data controls",
    icon: Database,
    description: "Import, duplicates, versions and recycle bin",
  },
} as const;

export default function Controls() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get("tab") ?? "access";
  const active = (TABS as readonly string[]).includes(requested)
    ? requested
    : "access";
  const access = useQuery(api.admin.myAccess);

  if (!access) {
    return (
      <p className="text-xs text-muted-foreground">Checking your access…</p>
    );
  }

  if (!access.modules.admin.read) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Control centre"
          description="Access policy, approval workflows, communications, document signing and data controls."
        />
        <EmptyState
          title="Administrator access required"
          description="The control centre is restricted to workspace administrators and executives with administration read access."
        />
      </div>
    );
  }

  const current = TAB_META[active as keyof typeof TAB_META];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Control centre"
        description="The operating controls that make GatherOS trustworthy: who can see what, how decisions are made, how people are reached, how documents are executed and how data is protected."
        actions={
          <StatusPill
            value={access.admin ? "active" : "restricted"}
            label={
              access.admin ? "Administrator controls" : "Read-only control view"
            }
          />
        }
      />

      <div className="control-hero panel-shadow animate-page-in relative overflow-hidden rounded-2xl border border-border/80 bg-card p-5">
        <div className="pointer-events-none absolute -right-16 -top-24 size-64 rounded-full bg-[#155F8D]/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 size-48 rounded-full bg-[#0B6B4F]/10 blur-3xl" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="label-eyebrow text-[10.5px] text-muted-foreground">
              Phase one · trust layer
            </p>
            <h2 className="font-display mt-1 text-lg font-semibold tracking-[-0.02em]">
              {current.label}
            </h2>
            <p className="mt-1 max-w-2xl text-[12px] leading-5 text-muted-foreground">
              {current.description}. Every change is attributed in the audit
              trail.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[10.5px]">
            <span className="rounded-full border border-emerald-600/20 bg-emerald-500/10 px-2 py-1 text-emerald-800 dark:text-emerald-300">
              Scoped access
            </span>
            <span className="rounded-full border border-[#155F8D]/20 bg-[#155F8D]/10 px-2 py-1 text-[#155F8D] dark:text-[#8CCFF2]">
              Logged decisions
            </span>
            <span className="rounded-full border border-amber-500/20 bg-amber-500/10 px-2 py-1 text-amber-800 dark:text-amber-300">
              Recoverable changes
            </span>
          </div>
        </div>
      </div>

      <Tabs
        value={active}
        onValueChange={(value) => {
          setSearchParams(
            (previous) => {
              const next = new URLSearchParams(previous);
              next.set("tab", value);
              return next;
            },
            { replace: true },
          );
        }}
      >
        <TabsList className="h-auto w-full justify-start overflow-x-auto rounded-xl border border-border/70 bg-card p-1">
          {TABS.map((tab) => {
            const meta = TAB_META[tab];
            const Icon = meta.icon;
            return (
              <TabsTrigger
                key={tab}
                value={tab}
                className="h-9 gap-1.5 rounded-lg px-3 text-[11.5px]"
              >
                <Icon className="size-3.5" />
                {meta.label}
              </TabsTrigger>
            );
          })}
        </TabsList>

        <TabsContent value="access" className="mt-4">
          <AccessPanel canManage={access.admin} />
        </TabsContent>
        <TabsContent value="workflow" className="mt-4">
          <WorkflowPanel canManage={access.admin} />
        </TabsContent>
        <TabsContent value="communications" className="mt-4">
          <CommunicationsPanel canManage={access.admin} />
        </TabsContent>
        <TabsContent value="documents" className="mt-4">
          <DocumentsPanel canManage={access.admin} />
        </TabsContent>
        <TabsContent value="data" className="mt-4">
          <DataPanel canManage={access.admin} />
        </TabsContent>
      </Tabs>

      <Panel
        title="The operating layers"
        description="GatherOS is being delivered in three connected layers. The trust layer protects the record; the collaboration layer opens it safely; the decision layer turns it into a forward view."
      >
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">
          {[
            {
              phase: "Phase one",
              title: "Trust layer",
              description:
                "Scoped access, approvals, communications, signing and data controls.",
              href: "/controls",
              icon: ShieldCheck,
              current: true,
            },
            {
              phase: "Phase two",
              title: "Collaboration layer",
              description:
                "Secure client and supplier portals plus offline-ready event check-in.",
              href: "/portals",
              icon: Link2,
              current: false,
            },
            {
              phase: "Phase three",
              title: "Decision layer",
              description:
                "Cash forecast, saved scenarios, decision signals and board packs.",
              href: "/intelligence",
              icon: Gauge,
              current: false,
            },
            {
              phase: "Phase four",
              title: "Production layer",
              description:
                "Readiness, delivery health, logical backups, retention and reconciliation.",
              href: "/operations",
              icon: Activity,
              current: false,
            },
          ].map((layer) => {
            const Icon = layer.icon;
            return (
              <Link
                key={layer.phase}
                to={layer.href}
                className={cn(
                  "group rounded-xl border px-3 py-3 transition-colors",
                  layer.current
                    ? "border-[#0B6B4F]/25 bg-[#0B6B4F]/5"
                    : "border-border bg-card hover:border-[#155F8D]/30 hover:bg-[#155F8D]/[0.035]",
                )}
              >
                <div className="flex items-center gap-1.5">
                  <Icon className="size-3.5 text-[#0B6B4F] dark:text-[#8CE6C3]" />
                  <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    {layer.phase}
                  </p>
                  {layer.current && (
                    <span className="rounded-full bg-[#0B6B4F]/10 px-1.5 py-0.5 text-[9px] font-semibold text-[#0B6B4F] dark:text-[#8CE6C3]">
                      Live
                    </span>
                  )}
                  <ArrowUpRight className="ml-auto size-3 text-muted-foreground/30 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </div>
                <p className="mt-1.5 text-[12px] font-semibold">
                  {layer.title}
                </p>
                <p className="mt-0.5 text-[10.5px] leading-4 text-muted-foreground">
                  {layer.description}
                </p>
              </Link>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}
