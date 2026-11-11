import {
  ActivityFeed,
  FormDialog,
  KeyValue,
  MetricTile,
  Panel,
  StatusPill,
  type FormField,
} from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/convex/_generated/api";
import { date, dueLabel, KES, num, titleCase } from "@/lib/format";
import {
  PRIORITY,
  PROJECT_HEALTH,
  PROJECT_STATUS,
  TASK_STATUS,
  opt,
} from "@/lib/options";
import { cn } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Circle,
  Clock,
  Pencil,
  Plus,
  ShieldAlert,
  Users,
} from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";

export default function ProjectDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const project = useQuery(
    api.records.get,
    id ? { entity: "projects", id } : "skip",
  );
  const tasks = useQuery(
    api.records.list,
    id
      ? { entity: "tasks", filters: [{ field: "projectId", value: id }] }
      : "skip",
  );
  const milestones = useQuery(
    api.records.list,
    id
      ? { entity: "milestones", filters: [{ field: "projectId", value: id }] }
      : "skip",
  );
  const directory = useQuery(api.admin.directory);
  const access = useQuery(api.admin.myAccess);
  const lookups = useQuery(api.overview.lookups);
  const financeAllowed = Boolean(access?.modules.finance.read);
  const riskAllowed = Boolean(access?.modules.risk.read);
  const canWrite = Boolean(access?.modules.projects.write);
  const riskCanWrite = Boolean(access?.modules.risk.write);
  const budgets = useQuery(
    api.records.list,
    id && financeAllowed
      ? { entity: "budgets", filters: [{ field: "projectId", value: id }] }
      : "skip",
  );
  const allBudgetLines = useQuery(
    api.records.list,
    financeAllowed ? { entity: "budgetLines" } : "skip",
  );
  const risks = useQuery(
    api.records.list,
    id && riskAllowed
      ? { entity: "risks", filters: [{ field: "projectId", value: id }] }
      : "skip",
  );
  const invoices = useQuery(
    api.records.list,
    id && financeAllowed
      ? { entity: "invoices", filters: [{ field: "projectId", value: id }] }
      : "skip",
  );
  const expenses = useQuery(
    api.records.list,
    id && financeAllowed
      ? { entity: "expenses", filters: [{ field: "projectId", value: id }] }
      : "skip",
  );
  const timeEntries = useQuery(
    api.records.list,
    id
      ? { entity: "timeEntries", filters: [{ field: "projectId", value: id }] }
      : "skip",
  );

  const update = useMutation(api.records.update);
  const create = useMutation(api.records.create);
  const [editOpen, setEditOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [milestoneOpen, setMilestoneOpen] = useState(false);
  const [riskOpen, setRiskOpen] = useState(false);
  const [timeOpen, setTimeOpen] = useState(false);

  const orgOptions = (lookups?.organisations ?? []).map((o) => ({
    value: o._id,
    label: o.name,
  }));
  const peopleOptions = (directory ?? []).map((u) => ({
    value: u._id as string,
    label: u.name,
  }));
  const nameFor = (userId: unknown) =>
    peopleOptions.find((p) => p.value === String(userId ?? ""))?.label ??
    "Unassigned";
  const orgName =
    orgOptions.find((o) => o.value === String(project?.organisationId ?? ""))
      ?.label ?? "Internal project";
  const budgetLines = (allBudgetLines ?? []).filter((line) =>
    (budgets ?? []).some((b) => b._id === line.budgetId),
  );
  const budgetTotal =
    (budgets ?? []).reduce((s, b) => s + Number(b.total ?? 0), 0) ||
    Number(project?.budget ?? 0);
  const actual = budgetLines.reduce((s, l) => s + Number(l.actual ?? 0), 0);
  const committed = budgetLines.reduce(
    (s, l) => s + Number(l.committed ?? 0),
    0,
  );
  const overdueTasks = (tasks ?? []).filter(
    (t) => t.dueDate && Number(t.dueDate) < Date.now() && t.status !== "done",
  );
  const missedMilestones = (milestones ?? []).filter(
    (m) =>
      Number(m.dueDate) < Date.now() &&
      !["complete", "completed"].includes(String(m.status)),
  );
  const openRisks = (risks ?? []).filter((r) => r.status !== "closed");
  const outstandingInvoices = (invoices ?? []).filter((i) =>
    ["issued", "partially_paid", "overdue"].includes(String(i.status)),
  );
  const completedTasks = (tasks ?? []).filter(
    (t) => t.status === "done",
  ).length;
  const loggedHours = (timeEntries ?? []).reduce(
    (s, t) => s + Number(t.hours ?? 0),
    0,
  );

  if (project === undefined) {
    return (
      <div className="py-20 text-center text-xs text-muted-foreground">
        Loading project record…
      </div>
    );
  }
  if (project === null) {
    return (
      <div className="border border-border bg-card p-8 text-center">
        <p className="text-sm font-medium">
          Project not found or no longer accessible.
        </p>
        <Button
          className="mt-3"
          variant="outline"
          onClick={() => navigate("/projects")}
        >
          Back to projects
        </Button>
      </div>
    );
  }

  const p = project as Record<string, any>;
  const projectFields: FormField[] = [
    { key: "name", label: "Project name", required: true },
    { key: "code", label: "Project code" },
    {
      key: "organisationId",
      label: "Client",
      type: "select",
      options: orgOptions,
    },
    { key: "category", label: "Category" },
    {
      key: "managerId",
      label: "Project manager",
      type: "select",
      options: peopleOptions,
    },
    { key: "status", label: "Status", type: "select", options: PROJECT_STATUS },
    { key: "health", label: "Health", type: "select", options: PROJECT_HEALTH },
    { key: "priority", label: "Priority", type: "select", options: PRIORITY },
    { key: "startDate", label: "Start date", type: "date" },
    { key: "endDate", label: "End date", type: "date" },
    { key: "budget", label: "Budget (KES)", type: "number" },
    { key: "revenueTarget", label: "Revenue target (KES)", type: "number" },
    { key: "description", label: "Description", type: "textarea" },
    { key: "objectives", label: "Objectives", type: "textarea" },
    { key: "scope", label: "Scope", type: "textarea" },
    {
      key: "healthReasons",
      label: "Health explanation (comma separated)",
      type: "tags",
    },
  ];

  const taskFields: FormField[] = [
    { key: "title", label: "Task", required: true, full: true },
    {
      key: "assigneeId",
      label: "Assignee",
      type: "select",
      options: peopleOptions,
    },
    { key: "dueDate", label: "Due date", type: "date" },
    {
      key: "priority",
      label: "Priority",
      type: "select",
      options: PRIORITY,
      defaultValue: "medium",
    },
    {
      key: "status",
      label: "Status",
      type: "select",
      options: TASK_STATUS,
      defaultValue: "todo",
    },
    { key: "estimateHours", label: "Estimated hours", type: "number" },
    { key: "description", label: "Description", type: "textarea" },
  ];

  const milestoneFields: FormField[] = [
    { key: "title", label: "Milestone", required: true, full: true },
    { key: "dueDate", label: "Due date", type: "date", required: true },
    {
      key: "status",
      label: "Status",
      type: "select",
      options: opt(["pending", "at_risk", "complete"]),
      defaultValue: "pending",
    },
    { key: "notes", label: "Notes", type: "textarea" },
  ];

  const riskFields: FormField[] = [
    {
      key: "ref",
      label: "Risk reference",
      required: true,
      placeholder: "RSK-007",
    },
    { key: "title", label: "Risk title", required: true },
    {
      key: "category",
      label: "Category",
      type: "select",
      options: opt([
        "Commercial",
        "Programme",
        "Operational",
        "Safety",
        "Legal / IP",
        "Financial",
        "Reputational",
      ]),
    },
    {
      key: "likelihood",
      label: "Likelihood (1–5)",
      type: "number",
      required: true,
      defaultValue: 3,
    },
    {
      key: "impact",
      label: "Impact (1–5)",
      type: "number",
      required: true,
      defaultValue: 3,
    },
    {
      key: "status",
      label: "Status",
      type: "select",
      options: opt(["open", "mitigated", "escalated", "closed"]),
      defaultValue: "open",
    },
    {
      key: "ownerId",
      label: "Risk owner",
      type: "select",
      options: peopleOptions,
    },
    { key: "dueDate", label: "Review date", type: "date" },
    { key: "mitigation", label: "Mitigation action", type: "textarea" },
    { key: "controls", label: "Existing controls", type: "textarea" },
  ];

  const timeFields: FormField[] = [
    { key: "date", label: "Work date", type: "date", required: true },
    { key: "hours", label: "Hours", type: "number", required: true },
    { key: "note", label: "What was worked on", type: "textarea" },
  ];

  const healthFactors = [
    {
      label: "Overdue tasks",
      detail: overdueTasks.length
        ? overdueTasks.map((t) => t.title).join(", ")
        : "None",
      flagged: overdueTasks.length > 0,
    },
    {
      label: "Missed milestones",
      detail: missedMilestones.length
        ? missedMilestones.map((m) => m.title).join(", ")
        : "None",
      flagged: missedMilestones.length > 0,
    },
    {
      label: "Budget position",
      detail: budgetTotal
        ? `${KES(actual)} actual against ${KES(budgetTotal)} approved`
        : "No approved budget lines",
      flagged: budgetTotal > 0 && actual > budgetTotal,
    },
    {
      label: "Open risks",
      detail: `${openRisks.length} open risk${openRisks.length === 1 ? "" : "s"}${openRisks.length ? ` — highest score ${Math.max(...openRisks.map((r) => Number(r.score ?? 0)))}` : ""}`,
      flagged: openRisks.some((r) => Number(r.score ?? 0) >= 12),
    },
    {
      label: "Task ownership",
      detail: `${(tasks ?? []).filter((t) => !t.assigneeId && t.status !== "done").length} open tasks without an assignee`,
      flagged: (tasks ?? []).some((t) => !t.assigneeId && t.status !== "done"),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
        <button
          type="button"
          onClick={() => navigate("/projects")}
          className="inline-flex items-center gap-1 hover:text-foreground"
        >
          <ArrowLeft className="size-3" /> Projects
        </button>
        <span>/</span>
        <span className="font-mono">{p.code as string}</span>
      </div>

      <div className="flex flex-col gap-4 border-b border-border pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="label-eyebrow text-accent">{orgName}</p>
          <h1 className="font-display mt-1 text-[26px] font-semibold leading-tight md:text-[30px]">
            {p.name as string}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
            <StatusPill value={p.status as string} />
            <StatusPill value={p.health as string} />
            <span>
              {date(p.startDate)} → {date(p.endDate)}
            </span>
            <span>·</span>
            <span>Manager {nameFor(p.managerId)}</span>
            <span>·</span>
            <span>{titleCase(p.priority as string)} priority</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {canWrite ? (
            <>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => setEditOpen(true)}
              >
                <Pencil className="size-3.5" /> Edit project
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => setTaskOpen(true)}
              >
                <Plus className="size-3.5" /> Task
              </Button>
              <Button
                size="sm"
                className="gap-1.5"
                onClick={() => setMilestoneOpen(true)}
              >
                <Plus className="size-3.5" /> Milestone
              </Button>
            </>
          ) : (
            <StatusPill value="restricted" label="Read-only access" />
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Task completion"
          value={`${(tasks ?? []).length ? Math.round((completedTasks / (tasks ?? []).length) * 100) : 0}%`}
          detail={`${completedTasks} of ${(tasks ?? []).length} tasks done`}
        />
        <MetricTile
          label="Milestones"
          value={`${(milestones ?? []).filter((m) => ["complete", "completed"].includes(String(m.status))).length}/${(milestones ?? []).length}`}
          detail={`${missedMilestones.length} past due`}
          tone={missedMilestones.length ? "warning" : "positive"}
        />
        <MetricTile
          label="Budget"
          value={KES(budgetTotal, true)}
          detail={
            financeAllowed
              ? `${KES(actual, true)} actual · ${KES(committed, true)} committed`
              : "Finance view restricted for your role"
          }
          tone={
            financeAllowed && actual > budgetTotal && budgetTotal > 0
              ? "danger"
              : "neutral"
          }
        />
        <MetricTile
          label="Hours logged"
          value={num(loggedHours)}
          detail={`${(timeEntries ?? []).length} time entries recorded`}
        />
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="h-8 flex-wrap">
          <TabsTrigger value="overview" className="text-xs">
            Overview
          </TabsTrigger>
          <TabsTrigger value="tasks" className="text-xs">
            Tasks ({(tasks ?? []).length})
          </TabsTrigger>
          <TabsTrigger value="milestones" className="text-xs">
            Milestones
          </TabsTrigger>
          <TabsTrigger value="finance" className="text-xs">
            Financials
          </TabsTrigger>
          <TabsTrigger value="risks" className="text-xs">
            Risks
          </TabsTrigger>
          <TabsTrigger value="activity" className="text-xs">
            Activity
          </TabsTrigger>
        </TabsList>

        <TabsContent
          value="overview"
          className="mt-3 grid gap-4 lg:grid-cols-12"
        >
          <div className="space-y-4 lg:col-span-8">
            <Panel title="Project brief">
              <div className="grid gap-4 sm:grid-cols-2">
                <KeyValue
                  label="Objective"
                  value={
                    <span className="leading-6">
                      {p.objectives ?? "Not recorded"}
                    </span>
                  }
                />
                <KeyValue
                  label="Scope"
                  value={
                    <span className="leading-6">
                      {p.scope ?? "Not recorded"}
                    </span>
                  }
                />
              </div>
              <div className="mt-4 border-t border-border pt-3">
                <KeyValue
                  label="Description"
                  value={
                    <span className="leading-6">
                      {p.description ?? "No description recorded."}
                    </span>
                  }
                />
              </div>
            </Panel>

            <Panel
              title="Delivery health factors"
              description="Project health is explained by the recorded factors below; it is not a single arbitrary score."
            >
              <div className="space-y-2">
                {healthFactors.map((factor) => (
                  <div
                    key={factor.label}
                    className="flex items-start gap-2.5 border-b border-border pb-2 last:border-0"
                  >
                    {factor.flagged ? (
                      <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
                    ) : (
                      <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-medium">{factor.label}</p>
                      <p className="text-[11px] leading-4 text-muted-foreground">
                        {factor.detail}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
              {Array.isArray(p.healthReasons) && p.healthReasons.length > 0 && (
                <div className="mt-3 border-t border-border pt-3">
                  <p className="label-eyebrow mb-1 text-muted-foreground">
                    Recorded health notes
                  </p>
                  <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-muted-foreground">
                    {(p.healthReasons as string[]).map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                </div>
              )}
            </Panel>

            <Panel title="Recent activity">
              <ActivityFeed recordType="projects" recordId={id!} />
            </Panel>
          </div>

          <div className="space-y-4 lg:col-span-4">
            <Panel title="Upcoming milestones" bodyClassName="p-0">
              <div className="divide-y divide-border">
                {(milestones ?? [])
                  .filter(
                    (m) =>
                      !["complete", "completed"].includes(String(m.status)),
                  )
                  .sort((a, b) => Number(a.dueDate) - Number(b.dueDate))
                  .slice(0, 5)
                  .map((milestone) => (
                    <div
                      key={milestone._id as string}
                      className="flex items-center gap-2 px-3 py-2"
                    >
                      <CalendarClock className="size-3.5 text-muted-foreground" />
                      <span className="min-w-0 flex-1 truncate text-[11px]">
                        {milestone.title as string}
                      </span>
                      <span
                        className={cn(
                          "text-[11.5px]",
                          Number(milestone.dueDate) < Date.now()
                            ? "text-red-600"
                            : "text-muted-foreground",
                        )}
                      >
                        {dueLabel(Number(milestone.dueDate))}
                      </span>
                    </div>
                  ))}
                {(milestones ?? []).filter(
                  (m) => !["complete", "completed"].includes(String(m.status)),
                ).length === 0 && (
                  <p className="px-3 py-6 text-center text-[11.5px] text-muted-foreground">
                    All milestones complete.
                  </p>
                )}
              </div>
            </Panel>

            <Panel title="Project team">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="flex size-7 items-center justify-center rounded-full bg-[#145C46] text-[11px] font-semibold text-[#F2F6F3]">
                    {nameFor(p.managerId).slice(0, 2).toUpperCase()}
                  </span>
                  <div>
                    <p className="text-[11px] font-medium">
                      {nameFor(p.managerId)}
                    </p>
                    <p className="text-[11px] uppercase text-muted-foreground">
                      Project manager
                    </p>
                  </div>
                </div>
                {Array.isArray(p.teamIds) &&
                  (p.teamIds as string[])
                    .filter((member) => member !== p.managerId)
                    .map((member) => (
                      <div key={member} className="flex items-center gap-2">
                        <span className="flex size-7 items-center justify-center rounded-full bg-muted text-[11px] font-semibold">
                          {nameFor(member).slice(0, 2).toUpperCase()}
                        </span>
                        <p className="text-[11px]">{nameFor(member)}</p>
                      </div>
                    ))}
                <Link
                  to="/people"
                  className="mt-2 inline-flex items-center gap-1 text-[11.5px] text-muted-foreground hover:text-foreground"
                >
                  <Users className="size-3" /> Workforce allocation
                </Link>
              </div>
            </Panel>

            <Panel title="Connected records">
              <div className="space-y-1.5 text-[11px]">
                <button
                  type="button"
                  className="flex w-full justify-between hover:text-[#1F5F8B]"
                  onClick={() => navigate(`/business-development`)}
                >
                  <span>Opportunity / proposal</span>
                  <span className="text-muted-foreground">Open BD →</span>
                </button>
                <button
                  type="button"
                  className="flex w-full justify-between hover:text-[#1F5F8B]"
                  onClick={() => navigate("/finance")}
                >
                  <span>Project financials</span>
                  <span className="text-muted-foreground">
                    {financeAllowed
                      ? `${outstandingInvoices.length} open invoices`
                      : "Restricted"}
                  </span>
                </button>
                <button
                  type="button"
                  className="flex w-full justify-between hover:text-[#1F5F8B]"
                  onClick={() => navigate("/risk")}
                >
                  <span>Risk register</span>
                  <span className="text-muted-foreground">
                    {openRisks.length} open
                  </span>
                </button>
              </div>
            </Panel>
          </div>
        </TabsContent>

        <TabsContent value="tasks" className="mt-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              Tasks are linked to this project and remain visible in the global
              task system.
            </p>
            {canWrite && (
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setTimeOpen(true)}
                >
                  <Clock className="mr-1 size-3.5" /> Log time
                </Button>
                <Button size="sm" onClick={() => setTaskOpen(true)}>
                  <Plus className="mr-1 size-3.5" /> Add task
                </Button>
              </div>
            )}
          </div>
          <div className="grid gap-2 lg:grid-cols-4">
            {["todo", "in_progress", "review", "done"].map((status) => (
              <div key={status} className="border border-border bg-card">
                <div className="flex items-center justify-between border-b border-border px-2.5 py-2">
                  <p className="text-[11px] font-semibold">
                    {titleCase(status)}
                  </p>
                  <span className="text-[11.5px] text-muted-foreground">
                    {(tasks ?? []).filter((t) => t.status === status).length}
                  </span>
                </div>
                <div className="space-y-1.5 p-1.5">
                  {(tasks ?? [])
                    .filter((t) => t.status === status)
                    .map((task) => (
                      <div
                        key={task._id as string}
                        className="border border-border bg-background p-2"
                      >
                        <div className="flex items-start gap-1.5">
                          <button
                            type="button"
                            aria-label="Complete task"
                            disabled={!canWrite}
                            onClick={async () => {
                              try {
                                await update({
                                  entity: "tasks",
                                  id: task._id,
                                  values: {
                                    status:
                                      task.status === "done" ? "todo" : "done",
                                  },
                                });
                              } catch (err) {
                                toast.error(
                                  err instanceof Error
                                    ? err.message
                                    : "Could not update task",
                                );
                              }
                            }}
                          >
                            {task.status === "done" ? (
                              <CheckCircle2 className="mt-0.5 size-3.5 text-emerald-600" />
                            ) : (
                              <Circle className="mt-0.5 size-3.5 text-muted-foreground/50" />
                            )}
                          </button>
                          <div className="min-w-0 flex-1">
                            <p
                              className={cn(
                                "text-[11px] leading-4 font-medium",
                                task.status === "done" &&
                                  "line-through text-muted-foreground",
                              )}
                            >
                              {task.title as string}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                              <StatusPill value={task.priority as string} />
                              <span>
                                {task.dueDate
                                  ? dueLabel(Number(task.dueDate))
                                  : "No date"}
                              </span>
                              <span>· {nameFor(task.assigneeId)}</span>
                            </div>
                          </div>
                        </div>
                        <select
                          value={task.status as string}
                          onChange={async (e) => {
                            try {
                              await update({
                                entity: "tasks",
                                id: task._id,
                                values: { status: e.target.value },
                              });
                            } catch (err) {
                              toast.error(
                                err instanceof Error
                                  ? err.message
                                  : "Could not update task",
                              );
                            }
                          }}
                          className="mt-1.5 h-6 w-full rounded border border-border bg-transparent px-1 text-[11px] disabled:opacity-60"
                          aria-label="Task status"
                          disabled={!canWrite}
                        >
                          {[
                            "todo",
                            "in_progress",
                            "review",
                            "blocked",
                            "done",
                          ].map((s) => (
                            <option key={s} value={s}>
                              {titleCase(s)}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  {(tasks ?? []).filter((t) => t.status === status).length ===
                    0 && (
                    <p className="py-5 text-center text-[11.5px] text-muted-foreground">
                      No tasks
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
          <Panel title="Recorded time" bodyClassName="p-0">
            <div className="divide-y divide-border">
              {(timeEntries ?? []).slice(0, 8).map((entry) => (
                <div
                  key={entry._id as string}
                  className="flex items-center gap-3 px-3 py-2 text-[11px]"
                >
                  <Clock className="size-3 text-muted-foreground" />
                  <span>{date(entry.date)}</span>
                  <span className="font-medium tabular-nums">
                    {entry.hours as number}h
                  </span>
                  <span className="truncate text-muted-foreground">
                    {(entry.note as string) ?? "—"}
                  </span>
                </div>
              ))}
              {(timeEntries ?? []).length === 0 && (
                <p className="px-3 py-6 text-center text-[11.5px] text-muted-foreground">
                  No time entries recorded.
                </p>
              )}
            </div>
          </Panel>
        </TabsContent>

        <TabsContent value="milestones" className="mt-3">
          <Panel
            title="Project milestones"
            actions={
              canWrite ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setMilestoneOpen(true)}
                >
                  <Plus className="mr-1 size-3.5" /> Milestone
                </Button>
              ) : undefined
            }
            bodyClassName="p-0"
          >
            <div className="divide-y divide-border">
              {(milestones ?? [])
                .sort((a, b) => Number(a.dueDate) - Number(b.dueDate))
                .map((milestone) => {
                  const complete = ["complete", "completed"].includes(
                    String(milestone.status),
                  );
                  const overdue =
                    !complete && Number(milestone.dueDate) < Date.now();
                  return (
                    <div
                      key={milestone._id as string}
                      className="flex items-center gap-3 px-4 py-2.5"
                    >
                      <button
                        type="button"
                        disabled={!canWrite}
                        onClick={async () => {
                          try {
                            await update({
                              entity: "milestones",
                              id: milestone._id,
                              values: {
                                status: complete ? "pending" : "complete",
                                completedAt: complete ? undefined : Date.now(),
                              },
                            });
                          } catch (err) {
                            toast.error(
                              err instanceof Error
                                ? err.message
                                : "Could not update milestone",
                            );
                          }
                        }}
                        aria-label="Toggle milestone"
                      >
                        {complete ? (
                          <CheckCircle2 className="size-4 text-emerald-600" />
                        ) : (
                          <Circle
                            className={cn(
                              "size-4",
                              overdue
                                ? "text-red-500"
                                : "text-muted-foreground/50",
                            )}
                          />
                        )}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p
                          className={cn(
                            "text-xs font-medium",
                            complete && "line-through text-muted-foreground",
                          )}
                        >
                          {milestone.title as string}
                        </p>
                        <p className="text-[11.5px] text-muted-foreground">
                          Due {date(milestone.dueDate)} ·{" "}
                          {titleCase(milestone.status as string)}
                        </p>
                      </div>
                      {overdue && <StatusPill value="overdue" />}
                    </div>
                  );
                })}
              {(milestones ?? []).length === 0 && (
                <p className="px-4 py-8 text-center text-xs text-muted-foreground">
                  No milestones recorded.
                </p>
              )}
            </div>
          </Panel>
        </TabsContent>

        <TabsContent value="finance" className="mt-3">
          {!financeAllowed ? (
            <Panel title="Financial records restricted">
              <p className="text-xs text-muted-foreground">
                Your role can view project delivery information but not
                financial records. Finance access is enforced on the server, not
                only hidden in this interface.
              </p>
            </Panel>
          ) : (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <MetricTile
                  label="Approved budget"
                  value={KES(budgetTotal, true)}
                />
                <MetricTile
                  label="Committed"
                  value={KES(committed, true)}
                  detail="Supplier commitments recorded against budget lines"
                />
                <MetricTile
                  label="Actual"
                  value={KES(actual, true)}
                  detail="Approved expenditure charged to budget lines"
                  tone={
                    actual > budgetTotal && budgetTotal > 0
                      ? "danger"
                      : "neutral"
                  }
                />
                <MetricTile
                  label="Outstanding invoices"
                  value={KES(
                    outstandingInvoices.reduce(
                      (s, i) =>
                        s + Math.max(Number(i.total) - Number(i.amountPaid), 0),
                      0,
                    ),
                    true,
                  )}
                  detail={`${outstandingInvoices.length} open receivables`}
                />
              </div>
              <Panel
                title="Budget lines"
                description="Planned, committed and actual cost by category."
                bodyClassName="p-0"
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="border-b border-border text-left text-[11.5px] uppercase text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2">Category</th>
                        <th className="px-3 py-2 text-right">Planned</th>
                        <th className="px-3 py-2 text-right">Committed</th>
                        <th className="px-3 py-2 text-right">Actual</th>
                        <th className="px-3 py-2 text-right">Variance</th>
                        <th className="px-3 py-2">Utilisation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {budgetLines.map((line) => {
                        const variance =
                          Number(line.planned) - Number(line.actual);
                        const utilisation =
                          Number(line.planned) > 0
                            ? Math.round(
                                (Number(line.actual) / Number(line.planned)) *
                                  100,
                              )
                            : 0;
                        return (
                          <tr key={line._id as string}>
                            <td className="px-3 py-2">
                              {line.category as string}
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums">
                              {KES(Number(line.planned))}
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums">
                              {KES(Number(line.committed))}
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums">
                              {KES(Number(line.actual))}
                            </td>
                            <td
                              className={cn(
                                "px-3 py-2 text-right tabular-nums",
                                variance < 0 ? "text-red-600" : "",
                              )}
                            >
                              {KES(variance)}
                            </td>
                            <td className="px-3 py-2">
                              <div className="flex items-center gap-1.5">
                                <div className="h-1 w-16 bg-muted">
                                  <div
                                    className={cn(
                                      "h-full",
                                      utilisation > 100
                                        ? "bg-red-600"
                                        : "bg-[#1F5F8B]",
                                    )}
                                    style={{
                                      width: `${Math.min(utilisation, 100)}%`,
                                    }}
                                  />
                                </div>
                                <span className="text-[11px] text-muted-foreground">
                                  {utilisation}%
                                </span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {budgetLines.length === 0 && (
                        <tr>
                          <td
                            colSpan={6}
                            className="px-3 py-6 text-center text-muted-foreground"
                          >
                            No budget lines. Create a budget in Finance.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </Panel>
              <div className="grid gap-4 lg:grid-cols-2">
                <Panel title="Invoices" bodyClassName="p-0">
                  {(invoices ?? []).slice(0, 8).map((invoice) => (
                    <div
                      key={invoice._id as string}
                      className="flex items-center gap-2 border-b border-border px-3 py-2 text-[11px] last:border-0"
                    >
                      <span className="font-mono text-[11.5px]">
                        {invoice.number as string}
                      </span>
                      <span className="ml-auto tabular-nums">
                        {KES(
                          Number(invoice.total) - Number(invoice.amountPaid),
                          true,
                        )}{" "}
                        due
                      </span>
                      <StatusPill value={invoice.status as string} />
                    </div>
                  ))}
                  {(invoices ?? []).length === 0 && (
                    <p className="px-3 py-6 text-center text-[11.5px] text-muted-foreground">
                      No invoices linked.
                    </p>
                  )}
                </Panel>
                <Panel title="Expenses" bodyClassName="p-0">
                  {(expenses ?? []).slice(0, 8).map((expense) => (
                    <div
                      key={expense._id as string}
                      className="flex items-center gap-2 border-b border-border px-3 py-2 text-[11px] last:border-0"
                    >
                      <span className="font-mono text-[11.5px]">
                        {expense.ref as string}
                      </span>
                      <span className="truncate text-muted-foreground">
                        {expense.description as string}
                      </span>
                      <span className="ml-auto tabular-nums">
                        {KES(Number(expense.amount), true)}
                      </span>
                      <StatusPill value={expense.status as string} />
                    </div>
                  ))}
                  {(expenses ?? []).length === 0 && (
                    <p className="px-3 py-6 text-center text-[11.5px] text-muted-foreground">
                      No expenses recorded.
                    </p>
                  )}
                </Panel>
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="risks" className="mt-3 space-y-3">
          {!riskAllowed && (
            <Panel title="Risk register restricted">
              <p className="text-xs text-muted-foreground">
                Your role can view project delivery details but not the risk
                register. Risk access is enforced server-side.
              </p>
            </Panel>
          )}
          {riskAllowed && (
            <Panel
              title="Project risk register"
              description="Likelihood × impact. Scores of 12 or above require executive attention."
              actions={
                riskCanWrite ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setRiskOpen(true)}
                  >
                    <Plus className="mr-1 size-3.5" /> Add risk
                  </Button>
                ) : undefined
              }
              bodyClassName="p-0"
            >
              <div className="divide-y divide-border">
                {(risks ?? []).map((risk) => (
                  <div
                    key={risk._id as string}
                    className="flex items-start gap-3 px-4 py-2.5"
                  >
                    <ShieldAlert
                      className={cn(
                        "mt-0.5 size-4 shrink-0",
                        Number(risk.score) >= 12
                          ? "text-red-600"
                          : "text-amber-500",
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium">
                        {risk.title as string}{" "}
                        <span className="font-normal text-muted-foreground">
                          ({risk.ref as string})
                        </span>
                      </p>
                      <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">
                        {(risk.mitigation as string) ??
                          "No mitigation recorded."}
                      </p>
                      <p className="mt-1 text-[11.5px] text-muted-foreground">
                        Likelihood {risk.likelihood as number} × impact{" "}
                        {risk.impact as number} · owner {nameFor(risk.ownerId)}{" "}
                        · due {date(risk.dueDate as number)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-display text-lg font-semibold tabular-nums">
                        {risk.score as number}
                      </p>
                      <StatusPill value={risk.status as string} />
                    </div>
                  </div>
                ))}
                {(risks ?? []).length === 0 && (
                  <p className="px-4 py-8 text-center text-xs text-muted-foreground">
                    No risks recorded for this project.
                  </p>
                )}
              </div>
            </Panel>
          )}
        </TabsContent>

        <TabsContent value="activity" className="mt-3">
          <Panel title="Project activity & discussion">
            <ActivityFeed recordType="projects" recordId={id!} />
          </Panel>
        </TabsContent>
      </Tabs>

      <FormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        title="Edit project"
        fields={projectFields}
        initialValues={p}
        wide
        onSubmit={async (values) => {
          await update({ entity: "projects", id: id!, values });
          toast.success("Project updated");
        }}
      />
      <FormDialog
        open={taskOpen}
        onOpenChange={setTaskOpen}
        title="Add project task"
        fields={taskFields}
        onSubmit={async (values) => {
          await create({
            entity: "tasks",
            values: {
              ...values,
              projectId: id,
              organisationId: p.organisationId,
            },
          });
          toast.success("Task added");
        }}
      />
      <FormDialog
        open={milestoneOpen}
        onOpenChange={setMilestoneOpen}
        title="Add milestone"
        fields={milestoneFields}
        onSubmit={async (values) => {
          await create({
            entity: "milestones",
            values: {
              ...values,
              projectId: id,
              dueDate: values.dueDate ?? Date.now(),
            },
          });
          toast.success("Milestone added");
        }}
      />
      <FormDialog
        open={riskOpen}
        onOpenChange={setRiskOpen}
        title="Add project risk"
        fields={riskFields}
        onSubmit={async (values) => {
          await create({
            entity: "risks",
            values: { ...values, projectId: id },
          });
          toast.success("Risk recorded");
        }}
      />
      <FormDialog
        open={timeOpen}
        onOpenChange={setTimeOpen}
        title="Log time"
        fields={timeFields}
        onSubmit={async (values) => {
          await create({
            entity: "timeEntries",
            values: { ...values, projectId: id, userId: p.managerId },
          });
          toast.success("Time entry recorded");
        }}
      />
    </div>
  );
}
