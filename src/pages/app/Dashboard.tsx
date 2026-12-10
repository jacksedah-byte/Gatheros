import {
  MetricTile,
  Panel,
  StatusPill,
  SummaryStrip,
} from "@/components/app/primitives";
import { RoleHomePanel } from "@/components/app/RoleHomePanel";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { api } from "@/convex/_generated/api";
import { date, dueLabel, KES, num, titleCase } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useQuery } from "convex/react";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  CircleDollarSign,
  Clock,
  LayoutGrid,
  Settings2,
  TrendingUp,
} from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const WIDGETS = [
  { key: "metrics", label: "Headline measures" },
  { key: "revenue", label: "Revenue and expenditure" },
  { key: "alerts", label: "Executive alerts" },
  { key: "events", label: "Upcoming delivery" },
  { key: "tasks", label: "Overdue work" },
  { key: "pipeline", label: "Sales pipeline" },
  { key: "ageing", label: "Receivables ageing" },
  { key: "budgets", label: "Budget performance" },
  { key: "production", label: "Event production status" },
];

export default function Dashboard() {
  const navigate = useNavigate();
  const data = useQuery(api.overview.executive);
  const [hidden, setHidden] = useState<string[]>(() => {
    try {
      return JSON.parse(
        localStorage.getItem("gatheros:dashboard-hidden") ?? "[]",
      );
    } catch {
      return [];
    }
  });
  const show = (key: string) => !hidden.includes(key);
  const toggle = (key: string) => {
    const next = hidden.includes(key)
      ? hidden.filter((k) => k !== key)
      : [...hidden, key];
    setHidden(next);
    localStorage.setItem("gatheros:dashboard-hidden", JSON.stringify(next));
  };

  if (!data) {
    return (
      <div className="space-y-6">
        <div className="h-56 animate-pulse rounded-[1.75rem] bg-[#0B2A20]/15" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-32 animate-pulse rounded-2xl border border-border/60 bg-card"
            />
          ))}
        </div>
      </div>
    );
  }

  const m = data.metrics as Record<string, number | null>;
  const permissions = data.permissions as {
    finance: boolean;
    bd: boolean;
    projects: boolean;
    events: boolean;
    sponsors: boolean;
    suppliers: boolean;
    guests: boolean;
    crm: boolean;
    contracts: boolean;
    properties: boolean;
    risk: boolean;
  };
  const finance = permissions.finance;
  const bd = permissions.bd;
  const projects = permissions.projects;
  const events = permissions.events;
  const sponsors = permissions.sponsors;
  const revenueSeries = data.revenueSeries as {
    month: string;
    revenue: number;
    expenditure: number;
  }[];
  const ageing = data.ageing as { bucket: string; amount: number }[];
  const pipeline = data.pipeline as {
    stage: string;
    count: number;
    value: number;
  }[];
  const budgets = data.budgetVsActual as {
    name: string;
    budget: number;
    actual: number;
    committed: number;
  }[];
  // The overview query returns a ready-to-render array. Keep a defensive
  // guard so an older deployment or partial response can never crash the page
  // by passing an object into React children.
  const production = Array.isArray(data.eventStageCounts)
    ? (data.eventStageCounts as { stage: string; count: number }[])
    : [];
  const alerts = data.alerts as {
    id: string;
    severity: string;
    title: string;
    detail: string;
    href: string;
    kind: string;
  }[];
  const deliveries = data.upcomingDeliveries as {
    _id: string;
    title: string;
    startDate: number;
    stage: string;
    status: string;
    expectedAttendance?: number;
  }[];
  const attention = data.attentionTasks as {
    _id: string;
    title: string;
    dueDate?: number;
    priority: string;
    projectId?: string;
    eventId?: string;
    status: string;
  }[];

  const alertTone = (severity: string) =>
    severity === "critical"
      ? "bg-red-600"
      : severity === "high"
        ? "bg-amber-500"
        : "bg-[#2F7D5F]";

  const pieData = [
    {
      name: "On track",
      value: data.statusDistribution.filter((s) => s.status === "active")
        .length,
    },
    {
      name: "Completed",
      value: data.statusDistribution.filter((s) => s.status === "completed")
        .length,
    },
    {
      name: "Planning",
      value: data.statusDistribution.filter((s) => s.status === "planning")
        .length,
    },
    {
      name: "On hold",
      value: data.statusDistribution.filter((s) => s.status === "on hold")
        .length,
    },
  ].filter((d) => d.value > 0);
  const pieColours = ["#155F8D", "#0B7C5A", "#5BB9E8", "#7AD4B1"];

  return (
    <div className="space-y-6">
      <RoleHomePanel />
      <section className="relative overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#061A14] p-6 text-white shadow-[0_35px_100px_-55px_rgba(5,40,28,0.9)] md:p-8">
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          <div className="absolute inset-0 grid-veil opacity-55" />
          <div className="absolute -top-32 right-[-8%] size-[440px] rounded-full bg-[#155F8D]/22 blur-[110px]" />
          <div className="absolute bottom-[-55%] left-[12%] size-[380px] rounded-full bg-[#0E7A5C]/22 blur-[100px]" />
        </div>
        <div className="relative grid gap-8 xl:grid-cols-[1.45fr_0.55fr] xl:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-3 text-[10.5px]">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#8CE6C3]/15 bg-[#8CE6C3]/[0.075] px-2.5 py-1 font-semibold text-[#8CE6C3]">
                <span className="relative flex size-1.5">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#8CE6C3] opacity-40" />
                  <span className="relative inline-flex size-1.5 rounded-full bg-[#8CE6C3]" />
                </span>
                Live operations
              </span>
              <span className="flex items-center gap-1.5 text-white/32">
                <Clock className="size-3" /> Updated{" "}
                {date(data.generatedAt, "d MMM, HH:mm")}
              </span>
            </div>
            <h1 className="font-display mt-5 max-w-[720px] text-[clamp(2rem,4vw,3.3rem)] leading-[0.98] font-semibold tracking-[-0.05em]">
              What needs your attention,
              <span className="text-gradient block">today.</span>
            </h1>
            <p className="mt-4 max-w-[680px] text-[14px] leading-6 text-white/68">
              Delivery risk, cash position and decisions waiting on you, pulled
              from the current record set.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-2">
              {events && (
                <Link
                  to="/events?new=1"
                  className="inline-flex h-9 items-center gap-2 rounded-xl bg-white px-3.5 text-[12.5px] font-semibold text-[#082219] transition-all hover:-translate-y-0.5 hover:bg-[#F3FBF7]"
                >
                  <CalendarDays className="size-3.5" /> Create event
                </Link>
              )}
              {projects && (
                <Link
                  to="/projects?new=1"
                  className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/15 bg-white/[0.065] px-3.5 text-[12.5px] font-medium text-white/80 transition-all hover:-translate-y-0.5 hover:bg-white/[0.1] hover:text-white"
                >
                  <LayoutGrid className="size-3.5" /> New project
                </Link>
              )}
              <Link
                to="/assistant"
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/15 bg-white/[0.065] px-3.5 text-[12.5px] font-medium text-white/80 transition-all hover:-translate-y-0.5 hover:bg-white/[0.1] hover:text-white"
              >
                Ask GatherOS <ArrowUpRight className="size-3.5" />
              </Link>
              <div className="ml-auto flex items-center gap-2">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1.5 border border-white/10 bg-white/[0.045] text-white/65 hover:bg-white/[0.09] hover:text-white"
                    >
                      <Settings2 className="size-3.5" /> Customise
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel>Dashboard widgets</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {WIDGETS.map((widget) => (
                      <DropdownMenuCheckboxItem
                        key={widget.key}
                        checked={!hidden.includes(widget.key)}
                        onCheckedChange={() => toggle(widget.key)}
                      >
                        {widget.label}
                      </DropdownMenuCheckboxItem>
                    ))}
                    <DropdownMenuSeparator />
                    <DropdownMenuCheckboxItem
                      checked={hidden.length === 0}
                      onCheckedChange={() => {
                        setHidden([]);
                        localStorage.setItem("gatheros:dashboard-hidden", "[]");
                      }}
                    >
                      Show all widgets
                    </DropdownMenuCheckboxItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button
                  size="sm"
                  className="gap-1.5 border-white/10 bg-white text-[#082219] hover:bg-[#F3FBF7]"
                  onClick={() => navigate("/reports")}
                >
                  <BarChart3 className="size-3.5" /> Reports
                </Button>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.045] p-4 backdrop-blur-sm">
            <div className="flex items-center justify-between border-b border-white/[0.075] pb-2.5">
              <p className="text-[11px] font-semibold text-white/60">
                Live signal
              </p>
              <span className="text-[11.5px] text-[#A3EAD0]" aria-hidden>
                ●
              </span>
            </div>
            <div className="mt-1 divide-y divide-white/[0.06]">
              {[
                {
                  label: "Executive alerts",
                  value: alerts.length,
                  tone: alerts.length > 0 ? "amber" : "green",
                },
                {
                  label: "Overdue tasks",
                  value: m.overdueTasks ?? 0,
                  tone: (m.overdueTasks ?? 0) > 0 ? "red" : "green",
                },
                {
                  label: "Pending approvals",
                  value: m.pendingApprovals ?? 0,
                  tone: (m.pendingApprovals ?? 0) > 0 ? "amber" : "green",
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center gap-2.5 py-2.5"
                >
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      item.tone === "red"
                        ? "bg-red-400"
                        : item.tone === "amber"
                          ? "bg-amber-300"
                          : "bg-[#8CE6C3]",
                    )}
                  />
                  <span className="flex-1 text-[11.5px] text-white/70">
                    {item.label}
                  </span>
                  <span className="font-display text-[14px] font-semibold text-white/82">
                    {num(item.value)}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-2 rounded-xl bg-[#8CE6C3]/[0.065] px-3 py-2 text-[10.5px] leading-5 text-[#A3EAD0]/85">
              {alerts.length === 0 && (m.overdueTasks ?? 0) === 0
                ? "All recorded controls are clear."
                : "Open an alert or task to clear the next decision."}
            </div>
          </div>
        </div>
      </section>

      {show("metrics") && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {projects && (
            <MetricTile
              label="Active projects"
              value={num(m.activeProjects)}
              detail={`${num(m.completedProjects)} completed · ${num(data.statusDistribution.reduce((s, v) => s + v.count, 0))} total`}
              icon={<LayoutGrid className="size-4" />}
            />
          )}
          {events && (
            <MetricTile
              label="Upcoming events"
              value={num(m.upcomingEvents)}
              detail={`${num(m.registrationsCheckedIn)} of ${num(m.registrationsTotal)} recorded guests checked in`}
              icon={<CalendarDays className="size-4" />}
            />
          )}
          {bd && (
            <MetricTile
              label="Weighted pipeline"
              value={KES(m.weightedPipeline, true)}
              detail={`${KES(m.pipelineValue, true)} open opportunity value · ${num(m.openOpportunities)} opportunities`}
              tone="accent"
              icon={<TrendingUp className="size-4" />}
            />
          )}
          {finance ? (
            <MetricTile
              label="Outstanding receivables"
              value={KES(m.outstandingReceivables, true)}
              detail={`${KES(m.overdueReceivables, true)} past due`}
              tone={(m.overdueReceivables ?? 0) > 0 ? "warning" : "neutral"}
              icon={<CircleDollarSign className="size-4" />}
            />
          ) : projects ? (
            <MetricTile
              label="Overdue tasks"
              value={num(m.overdueTasks)}
              detail="Open work past its recorded due date"
              tone={(m.overdueTasks ?? 0) > 0 ? "danger" : "positive"}
              icon={<Clock className="size-4" />}
            />
          ) : null}
          {finance && (
            <MetricTile
              label="Net recorded cash movement"
              value={KES(m.netCashMovement, true)}
              detail="Confirmed receipts less approved expenditure; not a bank balance"
              tone={(m.netCashMovement ?? 0) < 0 ? "danger" : "positive"}
            />
          )}
          {projects && (
            <MetricTile
              label="Overdue tasks"
              value={num(m.overdueTasks)}
              detail={`${num(m.majorRisks)} high-score risks open`}
              tone={(m.overdueTasks ?? 0) > 0 ? "danger" : "positive"}
              icon={<Clock className="size-4" />}
            />
          )}
          {finance && (
            <MetricTile
              label="Approvals pending"
              value={num(m.pendingApprovals)}
              detail="Approval queue requires a decision"
              tone={(m.pendingApprovals ?? 0) > 0 ? "warning" : "neutral"}
              icon={<AlertTriangle className="size-4" />}
            />
          )}
          {sponsors && (
            <MetricTile
              label="Sponsorship secured"
              value={finance ? KES(m.sponsorshipRevenue, true) : "—"}
              detail={
                finance
                  ? `${KES(m.sponsorshipCashReceived, true)} recorded as received (cash only)`
                  : `${num(m.activeSponsors)} active sponsors`
              }
              tone="accent"
            />
          )}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        {show("revenue") && finance && (
          <Panel
            className="lg:col-span-8"
            title="Revenue and expenditure"
            description="Rolling six months, invoiced value and approved expenditure. Not a statutory P&L."
            actions={<StatusPill value="issued" label="Actual records" />}
          >
            {revenueSeries.every(
              (r) => r.revenue === 0 && r.expenditure === 0,
            ) ? (
              <p className="py-12 text-center text-xs text-muted-foreground">
                No financial activity in the period.
              </p>
            ) : (
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={revenueSeries}
                    margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="2 4"
                      vertical={false}
                      stroke="rgba(128,128,128,0.18)"
                    />
                    <XAxis
                      dataKey="month"
                      tick={{ fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v: number) =>
                        `${Math.round(v / 1_000_000)}M`
                      }
                      width={34}
                    />
                    <Tooltip
                      formatter={(value: number) => KES(value)}
                      contentStyle={{
                        fontSize: 11,
                        borderRadius: 4,
                        border: "1px solid rgba(128,128,128,0.25)",
                        background: "var(--card)",
                        color: "var(--foreground)",
                      }}
                    />
                    <Bar
                      dataKey="revenue"
                      name="Revenue invoiced"
                      fill="#1F5F8B"
                      radius={[2, 2, 0, 0]}
                      maxBarSize={26}
                    />
                    <Bar
                      dataKey="expenditure"
                      name="Approved expenditure"
                      fill="#2F7D5F"
                      radius={[2, 2, 0, 0]}
                      maxBarSize={26}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
            <div className="mt-2 flex items-center gap-4 text-[11.5px] text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="size-2 bg-[#1F5F8B]" /> Invoiced revenue
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2 bg-[#2F7D5F]" /> Approved expenditure
              </span>
            </div>
          </Panel>
        )}

        {show("alerts") && (
          <Panel
            className={cn("lg:col-span-4", !finance && "lg:col-span-6")}
            title="Executive alerts"
            description="Items requiring attention, derived from current record state."
            actions={
              <span className="text-[11px] text-muted-foreground">
                {alerts.length} open
              </span>
            }
            bodyClassName="p-0"
          >
            {alerts.length === 0 ? (
              <p className="px-4 py-12 text-center text-xs text-muted-foreground">
                No executive alerts. All recorded controls are clear.
              </p>
            ) : (
              <div className="max-h-[312px] divide-y divide-border overflow-y-auto">
                {alerts.map((alert) => (
                  <Link
                    key={alert.id}
                    to={alert.href}
                    className="flex gap-2.5 px-4 py-2.5 hover:bg-muted/50"
                  >
                    <span
                      className={cn(
                        "mt-1.5 size-1.5 shrink-0 rounded-full",
                        alertTone(alert.severity),
                      )}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-xs font-medium">
                          {alert.title}
                        </span>
                        <span className="ml-auto shrink-0 text-[10.5px] text-muted-foreground">
                          {alert.kind}
                        </span>
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-4 text-muted-foreground">
                        {alert.detail}
                      </span>
                    </span>
                    <ArrowUpRight className="mt-0.5 size-3 shrink-0 text-muted-foreground/50" />
                  </Link>
                ))}
              </div>
            )}
          </Panel>
        )}

        {show("events") && events && (
          <Panel
            className="lg:col-span-7"
            title="Upcoming delivery"
            description="Next events by start date with recorded lifecycle stage."
            actions={
              <Link
                to="/events"
                className="text-[11px] text-muted-foreground hover:text-foreground"
              >
                All events →
              </Link>
            }
            bodyClassName="p-0"
          >
            <div className="divide-y divide-border">
              {deliveries.map((event) => (
                <Link
                  key={event._id}
                  to={`/events/${event._id}`}
                  className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/50"
                >
                  <div className="w-12 shrink-0">
                    <p className="font-display text-sm font-semibold">
                      {date(event.startDate, "d")}
                    </p>
                    <p className="text-[10.5px] text-muted-foreground">
                      {date(event.startDate, "MMM yy")}
                    </p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium">
                      {event.title}
                    </p>
                    <p className="text-[11.5px] text-muted-foreground">
                      {event.expectedAttendance
                        ? `${num(event.expectedAttendance)} expected · `
                        : ""}
                      {titleCase(event.stage)}
                    </p>
                  </div>
                  <StatusPill value={event.status} />
                  <ArrowRight className="size-3 text-muted-foreground/40" />
                </Link>
              ))}
              {deliveries.length === 0 && (
                <p className="px-4 py-10 text-center text-xs text-muted-foreground">
                  No upcoming events recorded.
                </p>
              )}
            </div>
          </Panel>
        )}

        {show("tasks") && projects && (
          <Panel
            className="lg:col-span-5"
            title="Work requiring attention"
            description="Overdue tasks from projects and events."
            bodyClassName="p-0"
          >
            <div className="divide-y divide-border">
              {attention.map((task) => (
                <Link
                  key={task._id}
                  to={
                    task.eventId
                      ? `/events/${task.eventId}`
                      : task.projectId
                        ? `/projects/${task.projectId}`
                        : "/projects"
                  }
                  className="flex items-start gap-2 px-4 py-2.5 hover:bg-muted/50"
                >
                  <span
                    className={cn(
                      "mt-1.5 size-1.5 shrink-0 rounded-full",
                      task.priority === "high" ? "bg-red-600" : "bg-amber-500",
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium">
                      {task.title}
                    </span>
                    <span className="text-[11.5px] text-muted-foreground">
                      Due {dueLabel(task.dueDate)} · {titleCase(task.status)}
                    </span>
                  </span>
                </Link>
              ))}
              {attention.length === 0 && (
                <p className="px-4 py-10 text-center text-xs text-muted-foreground">
                  No overdue tasks. Delivery is on top of recorded deadlines.
                </p>
              )}
            </div>
          </Panel>
        )}

        {show("pipeline") && bd && (
          <Panel
            className="lg:col-span-5"
            title="Opportunity pipeline"
            description="Open value by recorded stage."
            actions={
              <Link
                to="/business-development"
                className="text-[11px] text-muted-foreground hover:text-foreground"
              >
                Open pipeline →
              </Link>
            }
            bodyClassName="p-0"
          >
            <div className="divide-y divide-border">
              {pipeline
                .filter((p) => p.count > 0)
                .map((stage) => (
                  <div
                    key={stage.stage}
                    className="flex items-center gap-3 px-4 py-2"
                  >
                    <span className="w-32 truncate text-[11px] capitalize">
                      {stage.stage}
                    </span>
                    <span className="ml-auto text-[11px] tabular-nums text-muted-foreground">
                      {stage.count}
                    </span>
                    <span className="w-20 text-right text-[11px] tabular-nums">
                      {KES(stage.value, true)}
                    </span>
                  </div>
                ))}
              {pipeline.every((p) => p.count === 0) && (
                <p className="px-4 py-10 text-center text-xs text-muted-foreground">
                  No opportunities recorded.
                </p>
              )}
            </div>
          </Panel>
        )}

        {show("ageing") && finance && (
          <Panel
            className="lg:col-span-4"
            title="Receivables ageing"
            description="Outstanding balances by days past due."
            actions={
              <Link
                to="/finance?tab=receivables"
                className="text-[11px] text-muted-foreground hover:text-foreground"
              >
                Receivables →
              </Link>
            }
          >
            <div className="space-y-3">
              {ageing.map((bucket) => {
                const max = Math.max(...ageing.map((a) => a.amount), 1);
                const width = Math.round((bucket.amount / max) * 100);
                return (
                  <div key={bucket.bucket}>
                    <div className="flex items-baseline justify-between text-[11px]">
                      <span>{bucket.bucket}</span>
                      <span className="tabular-nums">
                        {KES(bucket.amount, true)}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 bg-muted">
                      <div
                        className={cn(
                          "h-full",
                          bucket.bucket === "Current"
                            ? "bg-[#1F5F8B]"
                            : bucket.bucket === "60+ days"
                              ? "bg-red-600"
                              : "bg-[#2F7D5F]",
                        )}
                        style={{ width: `${width}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="mt-4 text-[11.5px] leading-4 text-muted-foreground">
              Ageing is calculated from invoice due dates and confirmed payments
              recorded in GatherOS.
            </p>
          </Panel>
        )}

        {show("budgets") && finance && (
          <Panel
            className="lg:col-span-8"
            title="Budget performance"
            description="Approved project and event budgets against committed and actual cost lines."
            bodyClassName="p-0"
          >
            <div className="divide-y divide-border">
              {budgets.map((budget) => {
                const utilisation =
                  budget.budget > 0
                    ? Math.round((budget.actual / budget.budget) * 100)
                    : 0;
                return (
                  <div key={budget.name} className="px-4 py-2.5">
                    <div className="flex items-center gap-3">
                      <p className="min-w-0 flex-1 truncate text-xs font-medium">
                        {budget.name}
                      </p>
                      <span className="text-[11.5px] whitespace-nowrap text-muted-foreground">
                        {KES(budget.actual, true)} actual ·{" "}
                        {KES(budget.budget, true)} budget
                      </span>
                      <span
                        className={cn(
                          "w-10 text-right text-[11.5px] tabular-nums",
                          utilisation > 100
                            ? "font-semibold text-red-700 dark:text-red-400"
                            : "text-muted-foreground",
                        )}
                      >
                        {utilisation}%
                      </span>
                    </div>
                    <div className="mt-1.5 flex h-1.5 gap-px overflow-hidden bg-muted">
                      <div
                        className={cn(
                          "h-full",
                          utilisation > 100 ? "bg-red-600" : "bg-[#1F5F8B]",
                        )}
                        style={{ width: `${Math.min(utilisation, 100)}%` }}
                      />
                      <div
                        className="h-full bg-[#2F7D5F]/70"
                        style={{
                          width: `${Math.min(100, Math.round((budget.committed / Math.max(budget.budget, 1)) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
              {budgets.length === 0 && (
                <p className="px-4 py-10 text-center text-xs text-muted-foreground">
                  No approved budgets recorded.
                </p>
              )}
            </div>
          </Panel>
        )}

        {show("production") && (projects || events) && (
          <Panel
            className="lg:col-span-4"
            title="Project & production mix"
            description="Live record distribution."
          >
            {projects && (
              <div className="flex items-center gap-3">
                <div className="h-[130px] w-[130px] shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        dataKey="value"
                        innerRadius={38}
                        outerRadius={60}
                        paddingAngle={2}
                      >
                        {pieData.map((_, i) => (
                          <Cell
                            key={i}
                            fill={pieColours[i % pieColours.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          fontSize: 11,
                          background: "var(--card)",
                          border: "1px solid rgba(128,128,128,0.25)",
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-1.5 text-[11px]">
                  {pieData.map((entry, i) => (
                    <div key={entry.name} className="flex items-center gap-2">
                      <span
                        className="size-2"
                        style={{
                          background: pieColours[i % pieColours.length],
                        }}
                      />
                      <span className="w-20">{entry.name}</span>
                      <span className="tabular-nums text-muted-foreground">
                        {entry.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {events && (
              <div
                className={cn(
                  "border-t border-border pt-3",
                  projects && "mt-4",
                )}
              >
                <p className="label-eyebrow mb-2 text-muted-foreground">
                  Event lifecycle
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {production.map((entry) => (
                    <span
                      key={entry.stage}
                      className="rounded border border-border px-1.5 py-0.5 text-[11.5px] capitalize"
                    >
                      {String(entry.stage ?? "").replace(/_/g, " ")} ·{" "}
                      {Number(entry.count ?? 0)}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </Panel>
        )}
      </div>

      <SummaryStrip
        items={[
          ...(sponsors
            ? [{ label: "Active sponsors", value: num(m.activeSponsors) }]
            : []),
          ...(permissions.suppliers
            ? [{ label: "Suppliers on record", value: num(m.supplierCount) }]
            : []),
          ...(bd
            ? [{ label: "Open opportunities", value: num(m.openOpportunities) }]
            : []),
          ...(projects
            ? [{ label: "Projects completed", value: num(m.completedProjects) }]
            : []),
          ...(sponsors || finance
            ? [
                {
                  label: "Pending commitments",
                  value: num(m.pendingPartnerships),
                  tone: "warning" as const,
                },
              ]
            : []),
        ]}
      />
    </div>
  );
}
