import {
  DataTable,
  FormDialog,
  MetricTile,
  PageHeader,
  Panel,
  SearchInput,
  StatusPill,
  SummaryStrip,
  type FormField,
} from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/convex/_generated/api";
import { date, dueLabel, KES, num, titleCase } from "@/lib/format";
import { PRIORITY, PROJECT_HEALTH, PROJECT_STATUS, opt } from "@/lib/options";
import { cn } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import {
  CalendarRange,
  ChevronRight,
  FolderKanban,
  List,
  Plus,
  Columns3,
  AlertTriangle,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";

export default function Projects() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const projects = useQuery(api.records.list, { entity: "projects" });
  const tasks = useQuery(api.records.list, { entity: "tasks" });
  const orgs = useQuery(api.records.list, { entity: "organisations" });
  const directory = useQuery(api.admin.directory);
  const access = useQuery(api.admin.myAccess);
  const create = useMutation(api.records.create);
  const canWrite = Boolean(access?.modules.projects.write);
  const [view, setView] = useState<"table" | "board" | "timeline">("table");
  const [createOpen, setCreateOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (searchParams.get("new") === "1") setCreateOpen(true);
  }, [searchParams]);

  const orgOptions = (orgs ?? []).map((o) => ({
    value: o._id as string,
    label: o.name as string,
  }));
  const managerOptions = (directory ?? []).map((u) => ({
    value: u._id as string,
    label: u.name,
  }));
  const orgName = (id: unknown) =>
    orgOptions.find((o) => o.value === String(id ?? ""))?.label ??
    "Internal / unassigned";
  const managerName = (id: unknown) =>
    managerOptions.find((o) => o.value === String(id ?? ""))?.label ??
    "Unassigned";

  const fields: FormField[] = [
    {
      key: "code",
      label: "Project code",
      required: true,
      placeholder: `PRJ-${String((projects?.length ?? 0) + 1).padStart(3, "0")}`,
    },
    { key: "name", label: "Project name", required: true },
    {
      key: "organisationId",
      label: "Client",
      type: "select",
      options: orgOptions,
    },
    {
      key: "category",
      label: "Project category",
      type: "select",
      options: opt([
        "Client event",
        "Company-owned event",
        "Licensed event property",
        "Consultancy",
        "Campaign",
        "Internal initiative",
      ]),
    },
    {
      key: "managerId",
      label: "Project manager",
      type: "select",
      options: managerOptions,
    },
    {
      key: "status",
      label: "Status",
      type: "select",
      required: true,
      options: PROJECT_STATUS,
      defaultValue: "planning",
    },
    {
      key: "health",
      label: "Health",
      type: "select",
      options: PROJECT_HEALTH,
      defaultValue: "on_track",
    },
    {
      key: "priority",
      label: "Priority",
      type: "select",
      required: true,
      options: PRIORITY,
      defaultValue: "medium",
    },
    { key: "startDate", label: "Start date", type: "date" },
    { key: "endDate", label: "End date", type: "date" },
    { key: "budget", label: "Approved budget (KES)", type: "number" },
    { key: "revenueTarget", label: "Revenue target (KES)", type: "number" },
    { key: "description", label: "Description", type: "textarea" },
    { key: "objectives", label: "Objectives", type: "textarea" },
    { key: "scope", label: "Scope", type: "textarea" },
  ];

  const progressFor = (projectId: string) => {
    const projectTasks = (tasks ?? []).filter((t) => t.projectId === projectId);
    const done = projectTasks.filter((t) => t.status === "done").length;
    return {
      done,
      total: projectTasks.length,
      pct: projectTasks.length
        ? Math.round((done / projectTasks.length) * 100)
        : 0,
    };
  };

  const filtered = useMemo(() => {
    if (!query.trim()) return projects ?? [];
    const q = query.toLowerCase();
    return (projects ?? []).filter(
      (p) =>
        String(p.name).toLowerCase().includes(q) ||
        String(p.code).toLowerCase().includes(q) ||
        orgName(p.organisationId).toLowerCase().includes(q),
    );
  }, [projects, query, orgOptions]);

  const atRisk = (projects ?? []).filter((p) =>
    ["at_risk", "delayed", "over_budget", "blocked"].includes(String(p.health)),
  ).length;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Module 04 · Projects"
        title="Project delivery"
        description="Commissioned work and internal initiatives, with tasks, milestones, risks, budget and delivery health on one record."
        actions={
          canWrite ? (
            <Button
              size="sm"
              className="gap-1.5"
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="size-3.5" /> New project
            </Button>
          ) : (
            <StatusPill value="restricted" label="Read-only access" />
          )
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Active projects"
          value={num(
            (projects ?? []).filter((p) => p.status === "active").length,
          )}
          detail={`${num(projects?.length)} projects on record`}
          icon={<FolderKanban className="size-4" />}
        />
        <MetricTile
          label="Requiring attention"
          value={num(atRisk)}
          detail="Health marked at risk, delayed, over budget or blocked"
          tone={atRisk ? "warning" : "positive"}
          icon={<AlertTriangle className="size-4" />}
        />
        <MetricTile
          label="Portfolio budget"
          value={KES(
            (projects ?? []).reduce((s, p) => s + Number(p.budget ?? 0), 0),
            true,
          )}
          detail="Sum of project-level approved budgets"
        />
        <MetricTile
          label="Open tasks"
          value={num((tasks ?? []).filter((t) => t.status !== "done").length)}
          detail={`${num((tasks ?? []).filter((t) => t.dueDate && Number(t.dueDate) < Date.now() && t.status !== "done").length)} overdue`}
          tone={
            (tasks ?? []).some(
              (t) =>
                t.dueDate &&
                Number(t.dueDate) < Date.now() &&
                t.status !== "done",
            )
              ? "warning"
              : "positive"
          }
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Filter projects…"
          className="w-full sm:max-w-xs"
        />
        <Tabs
          value={view}
          onValueChange={(value) => setView(value as typeof view)}
        >
          <TabsList className="h-8">
            <TabsTrigger value="table" className="gap-1 text-xs">
              <List className="size-3" /> Table
            </TabsTrigger>
            <TabsTrigger value="board" className="gap-1 text-xs">
              <Columns3 className="size-3" /> Board
            </TabsTrigger>
            <TabsTrigger value="timeline" className="gap-1 text-xs">
              <CalendarRange className="size-3" /> Timeline
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {view === "table" && (
        <div className="border border-border bg-card">
          <DataTable
            rows={filtered}
            savedViewKey="projects-table"
            csvName="gatheros-projects"
            onRowClick={(row) => navigate(`/projects/${row._id}`)}
            columns={[
              { key: "code", header: "Code", className: "w-20" },
              {
                key: "name",
                header: "Project",
                render: (row) => (
                  <span className="font-medium">{row.name as string}</span>
                ),
              },
              {
                key: "organisationId",
                header: "Client",
                hideOnMobile: true,
                render: (row) => orgName(row.organisationId),
              },
              {
                key: "managerId",
                header: "Manager",
                hideOnMobile: true,
                render: (row) => managerName(row.managerId),
              },
              {
                key: "progress",
                header: "Tasks",
                render: (row) => {
                  const progress = progressFor(row._id as string);
                  return (
                    <div className="flex w-24 items-center gap-1.5">
                      <div className="h-1 flex-1 bg-muted">
                        <div
                          className="h-full bg-[#1F5F8B]"
                          style={{ width: `${progress.pct}%` }}
                        />
                      </div>
                      <span className="text-[11.5px] tabular-nums text-muted-foreground">
                        {progress.done}/{progress.total}
                      </span>
                    </div>
                  );
                },
              },
              {
                key: "status",
                header: "Status",
                render: (row) => <StatusPill value={row.status as string} />,
              },
              {
                key: "health",
                header: "Health",
                render: (row) => <StatusPill value={row.health as string} />,
              },
              {
                key: "endDate",
                header: "Deadline",
                hideOnMobile: true,
                render: (row) => date(row.endDate as number),
              },
              {
                key: "budget",
                header: "Budget",
                align: "right",
                hideOnMobile: true,
                render: (row) => KES(Number(row.budget ?? 0), true),
              },
            ]}
            emptyTitle="No projects yet"
            emptyDescription="Create a project directly, or convert a won opportunity into a project from Business Development."
          />
        </div>
      )}

      {view === "board" && (
        <div className="flex gap-2 overflow-x-auto pb-2">
          {["planning", "active", "on_hold", "completed", "cancelled"].map(
            (status) => {
              const items = filtered.filter((p) => p.status === status);
              return (
                <div
                  key={status}
                  className="w-[260px] shrink-0 border border-border bg-card"
                >
                  <div className="flex items-center justify-between border-b border-border px-3 py-2">
                    <p className="text-xs font-semibold">{titleCase(status)}</p>
                    <span className="text-[11.5px] text-muted-foreground">
                      {items.length}
                    </span>
                  </div>
                  <div className="space-y-2 p-2">
                    {items.map((project) => {
                      const progress = progressFor(project._id as string);
                      return (
                        <button
                          key={project._id as string}
                          type="button"
                          onClick={() => navigate(`/projects/${project._id}`)}
                          className="w-full border border-border bg-background p-2.5 text-left hover:border-[#1F5F8B]/40"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-[11px] font-medium leading-4">
                              {project.name as string}
                            </p>
                            <StatusPill value={project.health as string} />
                          </div>
                          <p className="mt-1 text-[11.5px] text-muted-foreground">
                            {orgName(project.organisationId)}
                          </p>
                          <div className="mt-2 h-1 bg-muted">
                            <div
                              className="h-full bg-[#1F5F8B]"
                              style={{ width: `${progress.pct}%` }}
                            />
                          </div>
                          <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
                            <span>{project.code as string}</span>
                            <span>
                              Due {dueLabel(project.endDate as number)}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                    {items.length === 0 && (
                      <p className="py-6 text-center text-[11.5px] text-muted-foreground">
                        No projects
                      </p>
                    )}
                  </div>
                </div>
              );
            },
          )}
        </div>
      )}

      {view === "timeline" && <TimelineView projects={filtered} />}

      <SummaryStrip
        items={[
          {
            label: "Planning",
            value: num(
              (projects ?? []).filter((p) => p.status === "planning").length,
            ),
          },
          {
            label: "Active",
            value: num(
              (projects ?? []).filter((p) => p.status === "active").length,
            ),
          },
          {
            label: "Completed",
            value: num(
              (projects ?? []).filter((p) => p.status === "completed").length,
            ),
          },
          {
            label: "Overdue tasks",
            value: num(
              (tasks ?? []).filter(
                (t) =>
                  t.dueDate &&
                  Number(t.dueDate) < Date.now() &&
                  t.status !== "done",
              ).length,
            ),
            tone: "warning",
          },
          {
            label: "Unassigned tasks",
            value: num(
              (tasks ?? []).filter((t) => !t.assigneeId && t.status !== "done")
                .length,
            ),
          },
        ]}
      />

      {canWrite && (
        <FormDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          title="New project"
          description="Create a delivery record. Financial approvals remain separate from project creation."
          fields={fields}
          wide
          submitLabel="Create project"
          onSubmit={async (values) => {
            const code = String(
              values.code ??
                `PRJ-${String((projects?.length ?? 0) + 1).padStart(3, "0")}`,
            );
            const id = await create({
              entity: "projects",
              values: { ...values, code },
            });
            toast.success("Project created");
            navigate(`/projects/${id}`);
          }}
        />
      )}
    </div>
  );
}

function TimelineView({ projects }: { projects: Record<string, any>[] }) {
  const navigate = useNavigate();
  const starts = projects.map((p) => Number(p.startDate ?? Date.now()));
  const ends = projects.map((p) => Number(p.endDate ?? Date.now()));
  const min = Math.min(...starts, Date.now() - 7 * 86_400_000);
  const max = Math.max(...ends, Date.now() + 7 * 86_400_000);
  const span = Math.max(max - min, 1);
  return (
    <Panel
      title="Portfolio timeline"
      description="Recorded project windows. Dates are planning inputs, not a promise of delivery."
      bodyClassName="p-0"
    >
      <div className="min-w-[680px]">
        <div className="flex border-b border-border px-3 py-1.5 text-[11px] text-muted-foreground">
          <div className="w-56 shrink-0">Project</div>
          <div className="relative flex-1">
            <span>{date(min, "d MMM")}</span>
            <span className="absolute right-0">{date(max, "d MMM")}</span>
            <span className="absolute left-1/2 -translate-x-1/2 text-[#1F5F8B]">
              Today
            </span>
          </div>
        </div>
        {projects.map((project) => {
          const left = ((Number(project.startDate ?? min) - min) / span) * 100;
          const width = Math.max(
            ((Number(project.endDate ?? min) -
              Number(project.startDate ?? min)) /
              span) *
              100,
            1.5,
          );
          return (
            <button
              key={project._id as string}
              type="button"
              onClick={() => navigate(`/projects/${project._id}`)}
              className="flex w-full items-center border-b border-border px-3 py-2 text-left hover:bg-muted/40"
            >
              <div className="w-56 shrink-0 pr-3">
                <p className="truncate text-[11px] font-medium">
                  {project.name as string}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {project.code as string} · {titleCase(String(project.health))}
                </p>
              </div>
              <div className="relative h-4 flex-1 bg-muted/40">
                <div
                  className={cn(
                    "absolute top-1 h-2 rounded-sm",
                    String(project.health) === "at_risk" ||
                      String(project.health) === "delayed"
                      ? "bg-amber-500"
                      : String(project.health) === "over_budget"
                        ? "bg-red-600"
                        : "bg-[#1F5F8B]",
                  )}
                  style={{
                    left: `${left}%`,
                    width: `${Math.min(width, 100 - left)}%`,
                  }}
                />
                <div
                  className="absolute top-0 h-4 w-px bg-[#2F7D5F]"
                  style={{ left: `${((Date.now() - min) / span) * 100}%` }}
                />
              </div>
              <ChevronRight className="ml-2 size-3 text-muted-foreground/40" />
            </button>
          );
        })}
        {projects.length === 0 && (
          <p className="px-3 py-8 text-center text-xs text-muted-foreground">
            No projects to plot.
          </p>
        )}
      </div>
    </Panel>
  );
}
