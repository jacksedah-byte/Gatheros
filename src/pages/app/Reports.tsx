import {
  DataTable,
  MetricTile,
  PageHeader,
  Panel,
  StatusPill,
  SummaryStrip,
} from "@/components/app/primitives";
import { Watermark } from "@/components/public/Watermark";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { date, dateTime, KES, num, pct } from "@/lib/format";
import { escapeHtml, printHtml } from "@/lib/print";
import { cn } from "@/lib/utils";
import { useQuery } from "convex/react";
import {
  BarChart3,
  Download,
  FileText,
  Printer,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

const PRESETS = [
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
  { value: "365", label: "Last 12 months" },
  { value: "ytd", label: "Year to date" },
  { value: "all", label: "All time" },
];

export default function Reports() {
  const [preset, setPreset] = useState("all");
  const access = useQuery(api.admin.myAccess);
  const now = Date.now();
  const from =
    preset === "all"
      ? 0
      : preset === "ytd"
        ? new Date(new Date().getFullYear(), 0, 1).getTime()
        : now - Number(preset) * 86_400_000;
  const data = useQuery(api.overview.reportsData, {
    from,
    to: now + 86_400_000,
  });
  const totals = data?.totals;
  const projectRows = data?.projectRows ?? [];
  const eventRows = data?.eventRows ?? [];
  const finance = Boolean(data?.permissions.finance);
  const eventsAllowed = Boolean(data?.permissions.events);
  const auditAllowed = Boolean(data?.permissions.audit);

  const totalBudget = projectRows.reduce(
    (s, p) => s + Number(p.budget ?? 0),
    0,
  );
  const totalActual = projectRows.reduce(
    (s, p) => s + Number(p.actual ?? 0),
    0,
  );
  const maxFinancial = Math.max(
    Number(totals?.revenue ?? 0),
    Number(totals?.expenditure ?? 0),
    1,
  );

  const reportPeriod =
    from === 0 ? "All recorded history" : `${date(from)} – ${date(now)}`;

  const print = (kind: "summary" | "projects" | "events" | "audit") => {
    if (!data || !totals) {
      toast.error("Report data is still loading.");
      return;
    }
    if ((kind === "summary" || kind === "projects") && !finance) {
      toast.error("Financial reporting requires finance access.");
      return;
    }
    if (kind === "events" && !eventsAllowed) {
      toast.error("Event reporting is not available to your role.");
      return;
    }
    if (kind === "audit" && !auditAllowed) {
      toast.error("The audit extract requires administration access.");
      return;
    }
    const title =
      kind === "summary"
        ? "Executive performance summary"
        : kind === "projects"
          ? "Project profitability report"
          : kind === "events"
            ? "Event performance report"
            : "Audit trail extract";
    let body = `<div class="notice">Reporting period: ${escapeHtml(reportPeriod)}. Source: GatherOS operational records. Management reporting only — verify against the accounting system before external use.</div>`;
    if (kind === "summary") {
      body += `<h2>Financial position</h2><div class="grid">
        <div><div class="label">Revenue invoiced</div>${escapeHtml(KES(totals.revenue))}</div>
        <div><div class="label">Cash collected</div>${escapeHtml(KES(totals.collected))}</div>
        <div><div class="label">Approved expenditure</div>${escapeHtml(KES(totals.expenditure))}</div>
        <div><div class="label">Receivables outstanding</div>${escapeHtml(KES(totals.receivable))}</div>
        <div><div class="label">Events delivered</div>${totals.eventsDelivered}</div>
        <div><div class="label">Checked-in attendance</div>${totals.attendance}</div>
        <div><div class="label">Overdue tasks</div>${totals.overdueTasks}</div>
        <div><div class="label">Pending approvals</div>${totals.pendingApprovals}</div>
      </div><h2>Project performance</h2><table><thead><tr><th>Project</th><th>Health</th><th class="right">Budget</th><th class="right">Actual</th><th class="right">Revenue</th><th class="right">Margin</th></tr></thead><tbody>
        ${projectRows.map((p) => `<tr><td>${escapeHtml(p.code)} · ${escapeHtml(p.name)}</td><td>${escapeHtml(String(p.health).replace(/_/g, " "))}</td><td class="right">${escapeHtml(KES(Number(p.budget)))}</td><td class="right">${escapeHtml(KES(Number(p.actual)))}</td><td class="right">${escapeHtml(KES(Number(p.revenue)))}</td><td class="right">${escapeHtml(KES(Number(p.margin)))}</td></tr>`).join("")}
      </tbody></table><p class="small muted">Budget utilisation: ${pct(totalBudget ? (totalActual / totalBudget) * 100 : 0)}. Project margin is invoiced revenue less approved expenditure in the period; it is not an audited profit figure.</p>`;
    }
    if (kind === "projects") {
      body += `<table><thead><tr><th>Code</th><th>Project</th><th>Status</th><th>Health</th><th class="right">Budget</th><th class="right">Committed</th><th class="right">Actual</th><th class="right">Revenue</th><th class="right">Margin</th></tr></thead><tbody>
        ${projectRows.map((p) => `<tr><td>${escapeHtml(p.code)}</td><td>${escapeHtml(p.name)}</td><td>${escapeHtml(p.status)}</td><td>${escapeHtml(String(p.health).replace(/_/g, " "))}</td><td class="right">${escapeHtml(KES(Number(p.budget)))}</td><td class="right">${escapeHtml(KES(Number(p.committed)))}</td><td class="right">${escapeHtml(KES(Number(p.actual)))}</td><td class="right">${escapeHtml(KES(Number(p.revenue)))}</td><td class="right">${escapeHtml(KES(Number(p.margin)))}</td></tr>`).join("")}
      </tbody></table>`;
    }
    if (kind === "events") {
      body += `<table><thead><tr><th>Event</th><th>Status</th><th>Stage</th><th>Start date</th><th class="right">Budget</th><th class="right">Registered</th><th class="right">Checked in</th><th class="right">Expected</th></tr></thead><tbody>
        ${eventRows.map((e) => `<tr><td>${escapeHtml(e.title)}</td><td>${escapeHtml(e.status)}</td><td>${escapeHtml(String(e.stage).replace(/_/g, " "))}</td><td>${escapeHtml(date(e.startDate))}</td><td class="right">${escapeHtml(KES(Number(e.budget)))}</td><td class="right">${e.registered}</td><td class="right">${e.checkedIn}</td><td class="right">${e.expected}</td></tr>`).join("")}
      </tbody></table>`;
    }
    if (kind === "audit") {
      body += `<table><thead><tr><th>Timestamp</th><th>Action</th><th>Entity</th><th>Summary</th><th>Actor</th></tr></thead><tbody>
        ${(data.auditTrail ?? []).map((entry) => `<tr><td>${escapeHtml(dateTime(entry.createdAt))}</td><td>${escapeHtml(entry.action)}</td><td>${escapeHtml(entry.entity)}</td><td>${escapeHtml(entry.summary)}</td><td>${escapeHtml(entry.actorName ?? "System")}</td></tr>`).join("")}
      </tbody></table><p class="small muted">Most recent 20 audit entries. The full audit log is retained in the administration area.</p>`;
    }
    printHtml(title, body);
  };

  if (!access?.modules.reports?.read) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Reports"
          description="Reporting is restricted to authorised roles."
        />
        <Panel>
          <p className="text-sm text-muted-foreground">
            Your role does not have access to the reports module.
          </p>
        </Panel>
      </div>
    );
  }

  return (
    <div className="relative space-y-5 overflow-hidden">
      <Watermark placement="reports" />
      <PageHeader
        eyebrow="Module 21 · Reporting & Analytics"
        title="Performance reporting"
        description="Project profitability, event performance, receivables and audit history. Reports are management accounts, not statutory statements."
        actions={
          <>
            <select
              value={preset}
              onChange={(e) => setPreset(e.target.value)}
              className="h-8 rounded-md border border-input bg-transparent px-2 text-xs"
              aria-label="Reporting period"
            >
              {PRESETS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={() => print("summary")}
            >
              <Printer className="size-3.5" /> Print summary
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2 border border-border bg-card px-3 py-2 text-[11px]">
        <span className="font-medium">Reporting period</span>
        <span className="text-muted-foreground">{reportPeriod}</span>
        <span className="ml-auto text-[11.5px] text-muted-foreground">
          All figures derive from recorded invoices, payments, expenses and
          attendance.
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {finance ? (
          <>
            <MetricTile
              label="Revenue invoiced"
              value={KES(totals?.revenue, true)}
              detail={`${KES(totals?.collected, true)} cash recorded as collected`}
              icon={<TrendingUp className="size-4" />}
            />
            <MetricTile
              label="Approved expenditure"
              value={KES(totals?.expenditure, true)}
              detail={`Budget utilisation ${pct(totalBudget ? (totalActual / totalBudget) * 100 : 0)} across ${projectRows.length} projects`}
              icon={<TrendingDown className="size-4" />}
            />
            <MetricTile
              label="Receivables outstanding"
              value={KES(totals?.receivable, true)}
              detail={`${num(totals?.pendingApprovals)} approvals pending`}
              tone={(totals?.receivable ?? 0) > 0 ? "warning" : "positive"}
            />
            <MetricTile
              label="Attendance"
              value={`${num(totals?.attendance)} / ${num(totals?.registrations)}`}
              detail={`${num(totals?.eventsDelivered)} events delivered · ${num(totals?.overdueTasks)} overdue tasks`}
              icon={<BarChart3 className="size-4" />}
            />
          </>
        ) : (
          <>
            <MetricTile
              label="Events delivered"
              value={num(totals?.eventsDelivered)}
              detail="Completed or closed events in the selected period"
              icon={<BarChart3 className="size-4" />}
            />
            <MetricTile
              label="Attendance"
              value={num(totals?.attendance)}
              detail={`${num(totals?.registrations)} recorded registrations`}
              icon={<BarChart3 className="size-4" />}
            />
            <MetricTile
              label="Overdue tasks"
              value={num(totals?.overdueTasks)}
              detail="Open work past its recorded due date"
              tone={(totals?.overdueTasks ?? 0) > 0 ? "warning" : "neutral"}
            />
            <MetricTile
              label="Projects reported"
              value={num(projectRows.length)}
              detail="Project financial detail requires finance access"
            />
          </>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        {finance && (
          <Panel
            className="lg:col-span-8"
            title="Financial contribution"
            description="Invoiced revenue against approved expenditure for the selected period."
          >
            <div className="space-y-4">
              {[
                {
                  label: "Revenue invoiced",
                  value: Number(totals?.revenue ?? 0),
                  tone: "bg-[#1F5F8B]",
                },
                {
                  label: "Cash collected",
                  value: Number(totals?.collected ?? 0),
                  tone: "bg-[#2F7D5F]",
                },
                {
                  label: "Approved expenditure",
                  value: Number(totals?.expenditure ?? 0),
                  tone: "bg-[#145C46] dark:bg-[#7EB6DF]",
                },
              ].map((bar) => (
                <div key={bar.label}>
                  <div className="flex justify-between text-[11px]">
                    <span>{bar.label}</span>
                    <span className="tabular-nums">{KES(bar.value, true)}</span>
                  </div>
                  <div className="mt-1 h-3 w-full bg-muted">
                    <div
                      className={cn("h-full", bar.tone)}
                      style={{
                        width: `${Math.max(2, Math.round((bar.value / maxFinancial) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
              <div className="grid grid-cols-2 gap-3 border-t border-border pt-3 text-[11px] sm:grid-cols-4">
                <div>
                  <p className="text-muted-foreground">Gross contribution</p>
                  <p className="font-display text-lg font-semibold tabular-nums">
                    {KES(
                      Number(totals?.revenue ?? 0) -
                        Number(totals?.expenditure ?? 0),
                      true,
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Collection rate</p>
                  <p className="font-display text-lg font-semibold tabular-nums">
                    {pct(
                      totals?.revenue
                        ? (Number(totals.collected) / Number(totals.revenue)) *
                            100
                        : 0,
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Project budgets</p>
                  <p className="font-display text-lg font-semibold tabular-nums">
                    {KES(totalBudget, true)}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Budget consumed</p>
                  <p className="font-display text-lg font-semibold tabular-nums">
                    {pct(totalBudget ? (totalActual / totalBudget) * 100 : 0)}
                  </p>
                </div>
              </div>
            </div>
          </Panel>
        )}

        <Panel
          className={finance ? "lg:col-span-4" : "lg:col-span-12"}
          title="Report pack"
          description="Generate a print-ready report."
        >
          <div className="space-y-2">
            {[
              {
                kind: "summary" as const,
                label: "Executive summary",
                icon: FileText,
                allowed: finance,
              },
              {
                kind: "projects" as const,
                label: "Project profitability",
                icon: BarChart3,
                allowed: finance,
              },
              {
                kind: "events" as const,
                label: "Event performance",
                icon: Download,
                allowed: eventsAllowed,
              },
              {
                kind: "audit" as const,
                label: "Audit trail extract",
                icon: FileText,
                allowed: auditAllowed,
              },
            ]
              .filter((item) => item.allowed)
              .map((item) => (
                <Button
                  key={item.kind}
                  variant="outline"
                  size="sm"
                  className="w-full justify-start gap-2"
                  onClick={() => print(item.kind)}
                >
                  <item.icon className="size-3.5" /> {item.label}
                </Button>
              ))}
            <p className="pt-1 text-[11.5px] leading-4 text-muted-foreground">
              Printing opens a formatted A4 document in a new window. Export
              options remain available on every table.
            </p>
          </div>
        </Panel>
      </div>

      {finance && (
        <Panel
          title="Project profitability"
          description="Invoiced revenue and approved expenditure recorded against each project."
          bodyClassName="p-0"
        >
          <DataTable
            rows={projectRows.map((p) => ({ ...p }))}
            savedViewKey="reports-projects"
            csvName="gatheros-project-performance"
            columns={[
              {
                key: "code",
                header: "Code",
                render: (row) => (
                  <span className="font-mono text-[11.5px]">
                    {row.code as string}
                  </span>
                ),
              },
              {
                key: "name",
                header: "Project",
                render: (row) => (
                  <span className="font-medium">{row.name as string}</span>
                ),
              },
              {
                key: "health",
                header: "Health",
                render: (row) => <StatusPill value={row.health as string} />,
              },
              {
                key: "budget",
                header: "Budget",
                align: "right",
                hideOnMobile: true,
                render: (row) => KES(Number(row.budget), true),
              },
              {
                key: "actual",
                header: "Actual",
                align: "right",
                hideOnMobile: true,
                render: (row) => KES(Number(row.actual), true),
              },
              {
                key: "revenue",
                header: "Revenue",
                align: "right",
                render: (row) => KES(Number(row.revenue), true),
              },
              {
                key: "margin",
                header: "Margin",
                align: "right",
                render: (row) => (
                  <span
                    className={
                      Number(row.margin) < 0
                        ? "text-red-700 dark:text-red-400"
                        : "text-emerald-700 dark:text-emerald-400"
                    }
                  >
                    {KES(Number(row.margin), true)}
                  </span>
                ),
              },
            ]}
            emptyTitle="No project data"
            emptyDescription="Project financial performance appears once projects, invoices and expenses are recorded."
          />
        </Panel>
      )}

      {eventsAllowed && (
        <Panel
          title="Event performance"
          description="Registration, attendance and budget by event."
          bodyClassName="p-0"
        >
          <DataTable
            rows={eventRows.map((e) => ({ ...e }))}
            savedViewKey="reports-events"
            csvName="gatheros-event-performance"
            columns={[
              {
                key: "title",
                header: "Event",
                render: (row) => (
                  <span className="font-medium">{row.title as string}</span>
                ),
              },
              {
                key: "status",
                header: "Status",
                render: (row) => <StatusPill value={row.status as string} />,
              },
              {
                key: "startDate",
                header: "Date",
                hideOnMobile: true,
                render: (row) => date(row.startDate as number),
              },
              {
                key: "budget",
                header: "Budget",
                align: "right",
                hideOnMobile: true,
                render: (row) =>
                  finance ? KES(Number(row.budget), true) : "—",
              },
              {
                key: "registered",
                header: "Registered",
                align: "right",
                render: (row) =>
                  row.registered == null ? "—" : String(row.registered),
              },
              {
                key: "checkedIn",
                header: "Checked in",
                align: "right",
                render: (row) =>
                  row.checkedIn == null ? "—" : String(row.checkedIn),
              },
              {
                key: "attendanceRate",
                header: "Attendance",
                align: "right",
                render: (row) =>
                  row.registered == null ? (
                    "—"
                  ) : (
                    <span
                      className={
                        Number(row.registered) &&
                        Number(row.checkedIn) / Number(row.registered) < 0.5
                          ? "text-amber-700 dark:text-amber-400"
                          : ""
                      }
                    >
                      {pct(
                        Number(row.registered)
                          ? (Number(row.checkedIn) / Number(row.registered)) *
                              100
                          : 0,
                      )}
                    </span>
                  ),
              },
            ]}
            emptyTitle="No event records"
            emptyDescription="Event performance appears once events and registrations are recorded."
          />
        </Panel>
      )}

      <SummaryStrip
        items={[
          ...(finance
            ? [{ label: "Projects reported", value: num(projectRows.length) }]
            : []),
          ...(eventsAllowed
            ? [{ label: "Events reported", value: num(eventRows.length) }]
            : []),
          ...(finance
            ? [
                {
                  label: "Loss-making projects",
                  value: num(
                    projectRows.filter((p) => Number(p.margin) < 0).length,
                  ),
                  tone: "danger" as const,
                },
                {
                  label: "Budget overruns",
                  value: num(
                    projectRows.filter(
                      (p) =>
                        Number(p.actual) > Number(p.budget) &&
                        Number(p.budget) > 0,
                    ).length,
                  ),
                  tone: "warning" as const,
                },
              ]
            : []),
          ...(auditAllowed
            ? [
                {
                  label: "Audit entries shown",
                  value: num(data?.auditTrail?.length),
                },
              ]
            : []),
        ]}
      />
    </div>
  );
}
