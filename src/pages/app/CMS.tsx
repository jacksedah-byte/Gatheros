import { AccessApprovalPanel } from "@/components/cms/AccessApprovalPanel";
import { HubDepartmentPanel } from "@/components/connections/HubDepartmentPanel";
import {
  EntityManager,
  FormDialog,
  MetricTile,
  PageHeader,
  Panel,
  StatusPill,
  SummaryStrip,
  type FormField,
} from "@/components/app/primitives";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/convex/_generated/api";
import { date, initials, num, titleCase } from "@/lib/format";
import { opt } from "@/lib/options";
import { cn } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Eye,
  Globe2,
  Layers3,
  LayoutTemplate,
  Network,
  PenTool,
  Plus,
  Settings2,
  ShieldCheck,
  UserCog,
  UserMinus,
} from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { toast } from "sonner";

type DepartmentDialog =
  | { mode: "create" }
  | { mode: "edit"; id: string }
  | null;

type SystemDialog = { mode: "create" } | { mode: "edit"; id: string } | null;

const CONTENT_TYPES = [
  "page",
  "service",
  "project",
  "property",
  "event",
  "insight",
  "team",
  "partner",
  "legal",
];
const CONTENT_STATUSES = [
  "draft",
  "review",
  "scheduled",
  "published",
  "archived",
];
const SYSTEM_STATUSES = ["active", "planned", "archived"];
const CRITICALITIES = ["low", "medium", "high", "critical"];

function roleTone(role: string) {
  if (role === "head")
    return "border-[#0B6B4F]/20 bg-[#0B6B4F]/10 text-[#0B6B4F] dark:text-[#8CE6C3]";
  if (role === "lead")
    return "border-[#155F8D]/20 bg-[#155F8D]/10 text-[#155F8D] dark:text-[#8CCFF2]";
  return "border-border bg-secondary/60 text-muted-foreground";
}

export default function CMS() {
  const [searchParams, setSearchParams] = useSearchParams();
  const entries = useQuery(api.records.list, { entity: "cmsEntries" });
  const projects = useQuery(api.records.list, { entity: "projects" });
  const properties = useQuery(api.records.list, { entity: "eventProperties" });
  const access = useQuery(api.admin.myAccess);
  const directory = useQuery(api.departments.directory);
  const canWrite = Boolean(access?.modules.cms.write);
  const canAdmin = Boolean(directory?.canManage);
  const requestedTab = searchParams.get("tab");
  const activeTab =
    requestedTab === "content"
      ? "content"
      : requestedTab === "access" && canAdmin
        ? "access"
        : "departments";

  const updateContent = useMutation(api.records.update);
  const createDepartment = useMutation(api.departments.createDepartment);
  const updateDepartment = useMutation(api.departments.updateDepartment);
  const bootstrapDepartments = useMutation(
    api.departments.bootstrapDepartments,
  );
  const createSystem = useMutation(api.departments.createSystem);
  const updateSystem = useMutation(api.departments.updateSystem);
  const assignDepartmentUser = useMutation(
    api.departments.assignDepartmentUser,
  );
  const removeDepartmentUser = useMutation(
    api.departments.removeDepartmentUser,
  );

  const [selectedDepartmentId, setSelectedDepartmentId] = useState<
    string | null
  >(null);
  const [departmentDialog, setDepartmentDialog] =
    useState<DepartmentDialog>(null);
  const [systemDialog, setSystemDialog] = useState<SystemDialog>(null);
  const [memberDialog, setMemberDialog] = useState(false);
  const [busy, setBusy] = useState(false);

  const departments = directory?.departments ?? [];
  const selectedDepartment =
    departments.find((department) => department._id === selectedDepartmentId) ??
    departments[0] ??
    null;
  const editingDepartment =
    departmentDialog?.mode === "edit"
      ? (departments.find(
          (department) => department._id === departmentDialog.id,
        ) ?? null)
      : null;
  const editingSystem =
    systemDialog?.mode === "edit" && selectedDepartment
      ? (selectedDepartment.systems.find(
          (system) => system._id === systemDialog.id,
        ) ?? null)
      : null;

  const departmentOptions = departments.map((department) => ({
    value: department._id,
    label: `${department.code} · ${department.name}`,
  }));

  const projectOptions = (projects ?? []).map((project) => ({
    value: project._id as string,
    label: `${project.code} · ${project.name}`,
  }));
  const propertyOptions = (properties ?? []).map((property) => ({
    value: property._id as string,
    label: property.name as string,
  }));
  const userOptions = (directory?.users ?? []).map((user) => ({
    value: user._id,
    label: `${user.name}${user.email ? ` · ${user.email}` : ""}`,
  }));

  const departmentName = (id: unknown) =>
    departments.find((department) => department._id === id)?.name ??
    "Unassigned department";

  const contentFields: FormField[] = [
    { key: "title", label: "Title", required: true, full: true },
    {
      key: "type",
      label: "Content type",
      type: "select",
      required: true,
      options: opt(CONTENT_TYPES),
      defaultValue: "page",
    },
    {
      key: "slug",
      label: "URL slug",
      required: true,
      placeholder: "e.g. about-us",
    },
    {
      key: "departmentId",
      label: "Owning department",
      type: "select",
      options: departmentOptions,
      help: "The department accountable for this page, campaign or publication.",
    },
    {
      key: "status",
      label: "Publication status",
      type: "select",
      required: true,
      options: opt(CONTENT_STATUSES),
      defaultValue: "draft",
    },
    { key: "summary", label: "Summary", type: "textarea" },
    {
      key: "body",
      label: "Body content",
      type: "textarea",
      full: true,
      help: "Plain text or markdown-style content. Publish status is retained in GatherOS for a public-site adapter.",
    },
    { key: "seoTitle", label: "SEO title" },
    { key: "seoDescription", label: "SEO description", type: "textarea" },
    {
      key: "linkedProjectId",
      label: "Linked project",
      type: "select",
      options: projectOptions,
    },
    {
      key: "linkedPropertyId",
      label: "Linked property",
      type: "select",
      options: propertyOptions,
    },
    { key: "publishedAt", label: "Publication date", type: "date" },
  ];

  const departmentFields: FormField[] = [
    { key: "name", label: "Department name", required: true },
    {
      key: "code",
      label: "Department code",
      required: true,
      placeholder: "e.g. OPS",
    },
    {
      key: "status",
      label: "Status",
      type: "select",
      required: true,
      options: opt(["active", "archived"]),
      defaultValue: "active",
    },
    {
      key: "color",
      label: "Accent colour",
      placeholder: "#0B6B4F",
      help: "Six-digit hex colour used on the department register.",
    },
    { key: "description", label: "Description", type: "textarea", full: true },
    {
      key: "mandate",
      label: "Department mandate",
      type: "textarea",
      full: true,
    },
  ];

  const systemFields: FormField[] = [
    ...(canAdmin
      ? [
          {
            key: "departmentId",
            label: "Owning department",
            type: "select" as const,
            required: true,
            options: departmentOptions,
          },
        ]
      : []),
    { key: "name", label: "System name", required: true },
    {
      key: "code",
      label: "System code",
      required: true,
      placeholder: "e.g. OPS-CAL",
    },
    {
      key: "status",
      label: "Status",
      type: "select",
      required: true,
      options: opt(SYSTEM_STATUSES),
      defaultValue: "active",
    },
    {
      key: "criticality",
      label: "Business criticality",
      type: "select",
      required: true,
      options: opt(CRITICALITIES),
      defaultValue: "medium",
    },
    { key: "category", label: "System category", placeholder: "e.g. Planning" },
    {
      key: "ownerId",
      label: "System owner",
      type: "select",
      options: userOptions,
      help: "The person accountable for the system itself, distinct from its department head.",
    },
    {
      key: "linkedModule",
      label: "Linked module or path",
      placeholder: "/events",
    },
    { key: "url", label: "External URL", placeholder: "https://…" },
    { key: "description", label: "Description", type: "textarea", full: true },
  ];

  const memberFields: FormField[] = [
    {
      key: "userId",
      label: "Team member",
      type: "select",
      required: true,
      options: userOptions,
    },
    {
      key: "role",
      label: "Department role",
      type: "select",
      required: true,
      options: opt(["head", "lead", "member"]),
      defaultValue: "member",
    },
    {
      key: "title",
      label: "Operating title",
      placeholder: "e.g. Production Lead",
    },
  ];

  const setTab = (value: string) => {
    const params = new URLSearchParams(searchParams);
    params.set("tab", value);
    setSearchParams(params, { replace: true });
  };

  const contentDepartment = (entry: Record<string, unknown>) => {
    if (!entry.departmentId)
      return (
        <span className="text-[11.5px] text-muted-foreground">Unassigned</span>
      );
    const department = departments.find(
      (row) => row._id === entry.departmentId,
    );
    return department ? (
      <span className="inline-flex items-center gap-1.5">
        <span
          className="size-1.5 rounded-full"
          style={{ background: department.color ?? "#0B6B4F" }}
        />
        <span className="text-[11px]">{department.name}</span>
      </span>
    ) : (
      <span className="text-[11.5px] text-muted-foreground">
        Unknown department
      </span>
    );
  };

  const saveDepartment = async (values: Record<string, unknown>) => {
    const payload = {
      name: String(values.name ?? ""),
      code: String(values.code ?? ""),
      description: String(values.description ?? "") || undefined,
      mandate: String(values.mandate ?? "") || undefined,
      status: String(values.status ?? "active"),
      color: String(values.color ?? "") || undefined,
    };
    if (departmentDialog?.mode === "edit" && editingDepartment) {
      await updateDepartment({
        departmentId: editingDepartment._id as never,
        ...payload,
      });
      toast.success("Department updated");
    } else {
      const id = await createDepartment(payload);
      setSelectedDepartmentId(id as string);
      toast.success("Department created");
    }
  };

  const saveSystem = async (values: Record<string, unknown>) => {
    const payload = {
      departmentId: String(
        values.departmentId ?? selectedDepartment?._id ?? "",
      ) as never,
      name: String(values.name ?? ""),
      code: String(values.code ?? ""),
      description: String(values.description ?? "") || undefined,
      category: String(values.category ?? "") || undefined,
      status: String(values.status ?? "active"),
      criticality: String(values.criticality ?? "medium"),
      linkedModule: String(values.linkedModule ?? "") || undefined,
      url: String(values.url ?? "") || undefined,
      ownerId: values.ownerId ? (String(values.ownerId) as never) : undefined,
    };
    if (systemDialog?.mode === "edit" && editingSystem) {
      await updateSystem({ systemId: editingSystem._id as never, ...payload });
      toast.success("System updated");
    } else {
      await createSystem(payload);
      toast.success("System added to department");
    }
  };

  const assignUser = async (userId: string, role: string, title?: string) => {
    if (!selectedDepartment || !userId) return;
    try {
      await assignDepartmentUser({
        departmentId: selectedDepartment._id as never,
        userId: userId as never,
        role,
        title: title || undefined,
      });
      toast.success(
        role === "head"
          ? "Department head assigned"
          : role === "lead"
            ? "Department lead assigned"
            : "Team member assigned",
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not update the assignment",
      );
    }
  };

  const removeMember = async (userId: string, name: string) => {
    setBusy(true);
    try {
      await removeDepartmentUser({ userId: userId as never });
      toast.success(`${name} removed from the department`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not remove the assignment",
      );
    } finally {
      setBusy(false);
    }
  };

  const published = (entries ?? []).filter(
    (entry) => entry.status === "published",
  );
  const drafts = (entries ?? []).filter((entry) => entry.status === "draft");

  return (
    <div className="space-y-6">
      <PageHeader
        title="CMS & operating departments"
        description="Website content, sign-in access approvals and the company operating model: departments, the systems they run, who leads them and who owns each piece of content."
        actions={
          <>
            {canAdmin && (
              <Button
                size="sm"
                className="gap-1.5"
                onClick={() => setDepartmentDialog({ mode: "create" })}
              >
                <Plus className="size-3.5" /> New department
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => setTab("content")}
            >
              <LayoutTemplate className="size-3.5" /> Website content
            </Button>
            {canAdmin && (
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => setTab("access")}
              >
                <UserCog className="size-3.5" /> Access approvals
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Departments"
          value={num(directory?.totals.departments)}
          detail={`${num(directory?.totals.assignedLeaders)} head and lead appointments`}
          icon={<Building2 className="size-4" />}
        />
        <MetricTile
          label="Systems registered"
          value={num(directory?.totals.systems)}
          detail={`${num(directory?.totals.criticalSystems)} critical systems in the catalogue`}
          tone="accent"
          icon={<Layers3 className="size-4" />}
        />
        <MetricTile
          label="Department content"
          value={num(
            (entries ?? []).filter((entry) => entry.departmentId).length,
          )}
          detail={`${num((entries ?? []).filter((entry) => !entry.departmentId).length)} entries need an owner`}
          tone={
            (entries ?? []).some((entry) => !entry.departmentId)
              ? "warning"
              : "positive"
          }
          icon={<Globe2 className="size-4" />}
        />
        <MetricTile
          label="Unowned systems"
          value={num(directory?.totals.unownedSystems)}
          detail="Assign a system owner for accountability"
          tone={
            (directory?.totals.unownedSystems ?? 0) > 0 ? "warning" : "positive"
          }
          icon={<ShieldCheck className="size-4" />}
        />
      </div>

      <Tabs value={activeTab} onValueChange={setTab}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="departments">Departments & systems</TabsTrigger>
          <TabsTrigger value="content">Website content</TabsTrigger>
          {canAdmin && (
            <TabsTrigger value="access">Access approvals</TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="departments" className="mt-4 space-y-5">
          {!departments.length ? (
            <div className="panel-shadow rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
              <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-secondary text-[#0B6B4F]">
                <Network className="size-5" />
              </div>
              <h2 className="font-display mt-4 text-lg font-semibold">
                No departments yet
              </h2>
              <p className="mx-auto mt-2 max-w-md text-xs leading-5 text-muted-foreground">
                Provision the starter operating model or create a department
                from scratch. Departments hold systems, content ownership and
                leadership appointments.
              </p>
              {canAdmin && (
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <Button
                    size="sm"
                    className="gap-1.5"
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const result = await bootstrapDepartments();
                        toast.success(
                          `Starter catalogue provisioned · ${result.createdDepartments} departments, ${result.createdSystems} systems`,
                        );
                      } catch (err) {
                        toast.error(
                          err instanceof Error
                            ? err.message
                            : "Could not provision the catalogue",
                        );
                      } finally {
                        setBusy(false);
                      }
                    }}
                    disabled={busy}
                  >
                    <CheckCircle2 className="size-3.5" /> Provision starter
                    catalogue
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setDepartmentDialog({ mode: "create" })}
                  >
                    Create manually
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="grid gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
              <Panel
                title="Department register"
                description="Select a department to manage its systems, people and content."
                actions={
                  <span className="text-[11.5px] text-muted-foreground">
                    {departments.length} registered
                  </span>
                }
                bodyClassName="p-2"
              >
                <div className="space-y-1.5">
                  {departments.map((department) => {
                    const active = selectedDepartment?._id === department._id;
                    return (
                      <button
                        key={department._id}
                        type="button"
                        onClick={() => setSelectedDepartmentId(department._id)}
                        className={cn(
                          "relative w-full overflow-hidden rounded-xl border p-3 text-left transition-all duration-200",
                          active
                            ? "border-border bg-secondary/40 shadow-[0_8px_25px_-22px_rgba(7,31,23,0.55)]"
                            : "border-transparent hover:border-border/70 hover:bg-secondary/25",
                        )}
                        style={
                          active
                            ? {
                                borderColor: `${department.color ?? "#0B6B4F"}55`,
                                boxShadow: `inset 3px 0 0 ${department.color ?? "#0B6B4F"}`,
                              }
                            : undefined
                        }
                      >
                        <div className="flex items-start gap-2.5">
                          <span
                            className="mt-1 flex size-8 shrink-0 items-center justify-center rounded-lg text-[10.5px] font-bold text-white shadow-sm"
                            style={{
                              background: department.color ?? "#0B6B4F",
                            }}
                          >
                            {department.code.slice(0, 3)}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-2">
                              <span className="truncate text-[12px] font-semibold">
                                {department.name}
                              </span>
                              {department.status === "archived" && (
                                <span className="shrink-0 rounded-full bg-secondary px-1.5 py-0.5 text-[11.5px] uppercase text-muted-foreground">
                                  Archived
                                </span>
                              )}
                            </span>
                            <span className="mt-0.5 block truncate text-[11.5px] text-muted-foreground">
                              {department.systems.length} systems ·{" "}
                              {department.members.length} people ·{" "}
                              {department.contentCount} content
                            </span>
                            <span className="mt-2 flex items-center gap-1.5 text-[10.5px] text-muted-foreground">
                              {department.head ? (
                                <>
                                  <Avatar className="size-4">
                                    <AvatarFallback className="bg-[#0B6B4F] text-[9.5px] font-semibold text-white">
                                      {initials(department.head.name)}
                                    </AvatarFallback>
                                  </Avatar>
                                  <span className="truncate">
                                    {department.head.name}
                                  </span>
                                  <span className="text-[11.5px] uppercase tracking-wide">
                                    Head
                                  </span>
                                </>
                              ) : (
                                <>
                                  <UserCog className="size-3" /> No head
                                  assigned
                                </>
                              )}
                            </span>
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </Panel>

              {selectedDepartment && (
                <div className="min-w-0 space-y-5">
                  <section className="panel-shadow overflow-hidden rounded-2xl border border-border/80 bg-card">
                    <div
                      className="relative overflow-hidden p-5 text-white md:p-6"
                      style={{
                        background: `linear-gradient(135deg, ${selectedDepartment.color ?? "#0B6B4F"} 0%, #071B15 82%)`,
                      }}
                    >
                      <div
                        className="pointer-events-none absolute inset-0 grid-veil opacity-35"
                        aria-hidden
                      />
                      <div className="relative flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-[11.5px] font-semibold tracking-[0.12em] uppercase">
                              {selectedDepartment.code}
                            </span>
                            <span className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[11.5px] uppercase tracking-[0.1em] text-white/60">
                              <span className="size-1.5 rounded-full bg-[#8CE6C3]" />
                              {selectedDepartment.status}
                            </span>
                          </div>
                          <h2 className="font-display mt-3 text-[clamp(1.6rem,3vw,2.2rem)] leading-[1.05] font-semibold tracking-[-0.045em]">
                            {selectedDepartment.name}
                          </h2>
                          <p className="mt-2 max-w-2xl text-[11.5px] leading-5 text-white/50">
                            {selectedDepartment.description ??
                              "No department description recorded yet."}
                          </p>
                        </div>
                        {canAdmin && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="gap-1.5 border-white/15 bg-white/10 text-white hover:bg-white/15 hover:text-white"
                            onClick={() =>
                              setDepartmentDialog({
                                mode: "edit",
                                id: selectedDepartment._id,
                              })
                            }
                          >
                            <Settings2 className="size-3.5" /> Edit department
                          </Button>
                        )}
                      </div>
                      {selectedDepartment.mandate && (
                        <div className="relative mt-5 rounded-xl border border-white/10 bg-black/10 px-3.5 py-3">
                          <p className="text-[11.5px] font-semibold tracking-[0.14em] text-[#8CE6C3]/75 uppercase">
                            Mandate
                          </p>
                          <p className="mt-1 max-w-3xl text-[10.5px] leading-5 text-white/60">
                            {selectedDepartment.mandate}
                          </p>
                        </div>
                      )}
                    </div>
                    <div className="grid grid-cols-2 divide-x divide-y divide-border/70 sm:grid-cols-4 sm:divide-y-0">
                      {[
                        {
                          label: "Systems",
                          value: selectedDepartment.systems.length,
                        },
                        {
                          label: "Active",
                          value: selectedDepartment.activeSystemCount,
                        },
                        {
                          label: "People",
                          value: selectedDepartment.members.length,
                        },
                        {
                          label: "Content",
                          value: selectedDepartment.contentCount,
                        },
                      ].map((item) => (
                        <div key={item.label} className="px-4 py-3.5">
                          <p className="label-eyebrow text-[10.5px] text-muted-foreground">
                            {item.label}
                          </p>
                          <p className="font-display mt-1 text-xl font-semibold tabular-nums">
                            {item.value}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>

                  <HubDepartmentPanel departmentId={selectedDepartment._id} />

                  <div className="grid gap-4 md:grid-cols-2">
                    <Panel
                      title="Department leadership"
                      description="Super admins can appoint one head and multiple leads. Appointments notify the person."
                      bodyClassName="p-4"
                    >
                      <div className="space-y-4">
                        <div className="rounded-xl border border-border/80 bg-secondary/20 p-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <p className="label-eyebrow text-[10.5px] text-muted-foreground">
                              Department head
                            </p>
                            <span className="rounded-full bg-[#0B6B4F]/10 px-2 py-0.5 text-[11.5px] font-semibold text-[#0B6B4F] uppercase dark:text-[#8CE6C3]">
                              Single owner
                            </span>
                          </div>
                          {selectedDepartment.head ? (
                            <div className="mt-3 flex items-center gap-2.5">
                              <Avatar className="size-8">
                                <AvatarFallback className="bg-[#0B6B4F] text-[11.5px] font-semibold text-white">
                                  {initials(selectedDepartment.head.name)}
                                </AvatarFallback>
                              </Avatar>
                              <div className="min-w-0">
                                <p className="truncate text-[11px] font-semibold">
                                  {selectedDepartment.head.name}
                                </p>
                                <p className="truncate text-[10.5px] text-muted-foreground">
                                  {selectedDepartment.head.departmentTitle ??
                                    selectedDepartment.head.email ??
                                    "Department head"}
                                </p>
                              </div>
                            </div>
                          ) : (
                            <p className="mt-3 text-[11.5px] text-muted-foreground">
                              No head appointed. This department has no
                              accountable executive.
                            </p>
                          )}
                          {canAdmin && (
                            <select
                              value={selectedDepartment.head?._id ?? ""}
                              onChange={(event) =>
                                void assignUser(event.target.value, "head")
                              }
                              className="mt-3 h-9 w-full rounded-lg border border-input bg-card px-2.5 text-[11.5px]"
                              aria-label="Assign department head"
                            >
                              <option value="">Assign a head…</option>
                              {(directory?.users ?? []).map((user) => (
                                <option key={user._id} value={user._id}>
                                  {user.name} · {titleCase(user.role)}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>

                        <div className="rounded-xl border border-border/80 bg-secondary/20 p-3.5">
                          <p className="label-eyebrow text-[10.5px] text-muted-foreground">
                            Department leads
                          </p>
                          {selectedDepartment.leads.length ? (
                            <div className="mt-3 flex flex-wrap gap-1.5">
                              {selectedDepartment.leads.map((lead) => (
                                <span
                                  key={lead._id}
                                  className="inline-flex items-center gap-1.5 rounded-full border border-[#155F8D]/15 bg-[#155F8D]/8 px-2 py-1 text-[10.5px] font-medium text-[#155F8D] dark:text-[#8CCFF2]"
                                >
                                  <span className="size-1.5 rounded-full bg-current" />{" "}
                                  {lead.name}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <p className="mt-3 text-[11.5px] text-muted-foreground">
                              No leads appointed yet.
                            </p>
                          )}
                          {canAdmin && (
                            <select
                              value=""
                              onChange={(event) =>
                                void assignUser(event.target.value, "lead")
                              }
                              className="mt-3 h-9 w-full rounded-lg border border-input bg-card px-2.5 text-[11.5px]"
                              aria-label="Add a department lead"
                            >
                              <option value="">Add a lead…</option>
                              {(directory?.users ?? []).map((user) => (
                                <option key={user._id} value={user._id}>
                                  {user.name} · {titleCase(user.role)}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                        {!canAdmin && (
                          <p className="text-[10.5px] leading-4 text-muted-foreground">
                            Leadership appointments require super-administrator
                            access.
                          </p>
                        )}
                      </div>
                    </Panel>

                    <Panel
                      title="Department people"
                      description="The people assigned to this department and their operating roles."
                      actions={
                        canAdmin ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1.5"
                            onClick={() => setMemberDialog(true)}
                          >
                            <Plus className="size-3.5" /> Assign person
                          </Button>
                        ) : undefined
                      }
                      bodyClassName="p-0"
                    >
                      {selectedDepartment.members.length ? (
                        <div className="divide-y divide-border/70">
                          {selectedDepartment.members.map((member) => (
                            <div
                              key={member._id}
                              className="flex items-center gap-2.5 px-4 py-2.5"
                            >
                              <Avatar className="size-7">
                                <AvatarFallback className="bg-secondary text-[10.5px] font-semibold text-foreground">
                                  {initials(member.name)}
                                </AvatarFallback>
                              </Avatar>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-[11px] font-medium">
                                  {member.name}
                                </p>
                                <p className="truncate text-[10.5px] text-muted-foreground">
                                  {member.departmentTitle ??
                                    member.email ??
                                    "No operating title"}
                                </p>
                              </div>
                              <span
                                className={cn(
                                  "rounded-full border px-2 py-0.5 text-[11.5px] font-semibold uppercase",
                                  roleTone(member.departmentRole),
                                )}
                              >
                                {member.departmentRole}
                              </span>
                              {canAdmin && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void removeMember(member._id, member.name)
                                  }
                                  disabled={busy}
                                  className="flex size-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-40"
                                  aria-label={`Remove ${member.name} from department`}
                                >
                                  <UserMinus className="size-3.5" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="px-4 py-8 text-center text-[11.5px] text-muted-foreground">
                          No people are assigned to this department. Use “Assign
                          person” to allocate a role.
                        </p>
                      )}
                    </Panel>
                  </div>

                  <Panel
                    title="Systems in this department"
                    description="The tools, workflows and operating systems this department owns."
                    actions={
                      selectedDepartment.canManage ? (
                        <Button
                          size="sm"
                          className="gap-1.5"
                          onClick={() => setSystemDialog({ mode: "create" })}
                        >
                          <Plus className="size-3.5" /> Add system
                        </Button>
                      ) : (
                        <span className="text-[10.5px] text-muted-foreground">
                          Read-only
                        </span>
                      )
                    }
                    bodyClassName="p-3"
                  >
                    {selectedDepartment.systems.length ? (
                      <div className="space-y-2">
                        {selectedDepartment.systems.map((system) => {
                          const owner = (directory?.users ?? []).find(
                            (user) => user._id === system.ownerId,
                          );
                          return (
                            <div
                              key={system._id}
                              className="group flex items-start gap-3 rounded-xl border border-border/70 bg-background/40 p-3.5 transition-colors hover:border-primary/20 hover:bg-secondary/20"
                            >
                              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border/70 bg-card text-[#155F8D]">
                                <Layers3 className="size-4" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="text-[11.5px] font-semibold">
                                    {system.name}
                                  </p>
                                  <span className="font-mono text-[11.5px] text-muted-foreground">
                                    {system.code}
                                  </span>
                                  <StatusPill value={system.status} />
                                  <StatusPill
                                    value={system.criticality}
                                    label={`${titleCase(system.criticality)} criticality`}
                                  />
                                </div>
                                <p className="mt-1 line-clamp-2 text-[11.5px] leading-4 text-muted-foreground">
                                  {system.description ??
                                    "No system description recorded."}
                                </p>
                                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-muted-foreground">
                                  {system.category && (
                                    <span>{system.category}</span>
                                  )}
                                  <span>
                                    {owner
                                      ? `Owner: ${owner.name}`
                                      : "No system owner"}
                                  </span>
                                  {system.linkedModule &&
                                    system.linkedModule.startsWith("/") && (
                                      <Link
                                        to={system.linkedModule}
                                        className="inline-flex items-center gap-1 font-medium text-[#155F8D] hover:underline dark:text-[#8CCFF2]"
                                      >
                                        Open module{" "}
                                        <ArrowUpRight className="size-2.5" />
                                      </Link>
                                    )}
                                  {system.url && (
                                    <a
                                      href={system.url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1 font-medium text-[#155F8D] hover:underline dark:text-[#8CCFF2]"
                                    >
                                      External system{" "}
                                      <ArrowUpRight className="size-2.5" />
                                    </a>
                                  )}
                                </div>
                              </div>
                              {selectedDepartment.canManage && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 shrink-0 px-2 text-[10.5px]"
                                  onClick={() =>
                                    setSystemDialog({
                                      mode: "edit",
                                      id: system._id,
                                    })
                                  }
                                >
                                  Edit
                                </Button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-border px-4 py-10 text-center">
                        <Layers3 className="mx-auto size-5 text-muted-foreground/50" />
                        <p className="mt-2 text-[11px] font-medium">
                          No systems registered
                        </p>
                        <p className="mt-1 text-[10.5px] text-muted-foreground">
                          Add the tools and operating workflows this department
                          is accountable for.
                        </p>
                      </div>
                    )}
                  </Panel>

                  <Panel
                    title="Department content"
                    description="Website content currently owned by this department."
                    bodyClassName="p-0"
                  >
                    {(entries ?? []).filter(
                      (entry) => entry.departmentId === selectedDepartment._id,
                    ).length ? (
                      <div className="divide-y divide-border/70">
                        {(entries ?? [])
                          .filter(
                            (entry) =>
                              entry.departmentId === selectedDepartment._id,
                          )
                          .slice(0, 8)
                          .map((entry) => (
                            <div
                              key={entry._id}
                              className="flex items-center gap-3 px-4 py-2.5"
                            >
                              <LayoutTemplate className="size-3.5 shrink-0 text-muted-foreground" />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-[11px] font-medium">
                                  {entry.title as string}
                                </p>
                                <p className="font-mono text-[11.5px] text-muted-foreground">
                                  /{entry.slug as string}
                                </p>
                              </div>
                              <StatusPill value={entry.status as string} />
                            </div>
                          ))}
                      </div>
                    ) : (
                      <p className="px-4 py-8 text-center text-[11.5px] text-muted-foreground">
                        No content entries are assigned to this department.
                      </p>
                    )}
                    <div className="border-t border-border/70 px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => setTab("content")}
                        className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold text-[#155F8D] hover:underline dark:text-[#8CCFF2]"
                      >
                        Open website content <ArrowUpRight className="size-3" />
                      </button>
                    </div>
                  </Panel>
                </div>
              )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="content" className="mt-4 space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <MetricTile
              label="Content records"
              value={num(entries?.length)}
              detail={`${num(published.length)} published · ${num(drafts.length)} draft`}
              icon={<LayoutTemplate className="size-4" />}
            />
            <MetricTile
              label="Published"
              value={num(published.length)}
              detail="Status recorded as live"
              tone="positive"
              icon={<Globe2 className="size-4" />}
            />
            <MetricTile
              label="In review"
              value={num(
                (entries ?? []).filter((entry) => entry.status === "review")
                  .length,
              )}
              detail="Awaiting approval"
              tone="warning"
              icon={<PenTool className="size-4" />}
            />
            <MetricTile
              label="SEO complete"
              value={num(
                (entries ?? []).filter(
                  (entry) => entry.seoTitle && entry.seoDescription,
                ).length,
              )}
              detail={`${num((entries ?? []).filter((entry) => !entry.seoTitle || !entry.seoDescription).length)} missing metadata`}
              icon={<Eye className="size-4" />}
            />
          </div>

          <EntityManager
            entity="cmsEntries"
            singular="Content entry"
            plural="Website content"
            rows={entries}
            fields={contentFields}
            filters={[
              {
                field: "status",
                label: "Status",
                options: opt(CONTENT_STATUSES),
              },
              {
                field: "departmentId",
                label: "Department",
                options: departmentOptions,
              },
            ]}
            columns={[
              {
                key: "title",
                header: "Title",
                render: (row) => (
                  <div>
                    <p className="font-medium">{row.title as string}</p>
                    <p className="font-mono text-[10.5px] text-muted-foreground">
                      /{row.slug as string}
                    </p>
                  </div>
                ),
              },
              { key: "type", header: "Type" },
              {
                key: "departmentId",
                header: "Department",
                hideOnMobile: true,
                render: (row) => contentDepartment(row),
              },
              {
                key: "status",
                header: "Status",
                render: (row) => <StatusPill value={row.status as string} />,
              },
              {
                key: "publishedAt",
                header: "Published",
                hideOnMobile: true,
                render: (row) => date(row.publishedAt as number),
              },
              {
                key: "seoTitle",
                header: "SEO",
                hideOnMobile: true,
                render: (row) =>
                  row.seoTitle ? (
                    <span className="text-[11.5px] text-emerald-700 dark:text-emerald-400">
                      Complete
                    </span>
                  ) : (
                    <span className="text-[11.5px] text-muted-foreground">
                      Missing
                    </span>
                  ),
              },
            ]}
            detailExtra={(row) => (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {canWrite && row.status === "draft" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        try {
                          await updateContent({
                            entity: "cmsEntries",
                            id: row._id,
                            values: { status: "review" },
                          });
                          toast.success("Sent for review");
                        } catch (err) {
                          toast.error(
                            err instanceof Error
                              ? err.message
                              : "Update failed",
                          );
                        }
                      }}
                    >
                      Submit for review
                    </Button>
                  )}
                  {canWrite && row.status === "review" && (
                    <Button
                      size="sm"
                      onClick={async () => {
                        try {
                          await updateContent({
                            entity: "cmsEntries",
                            id: row._id,
                            values: {
                              status: "published",
                              publishedAt: Date.now(),
                            },
                          });
                          toast.success("Marked published");
                        } catch (err) {
                          toast.error(
                            err instanceof Error
                              ? err.message
                              : "Update failed",
                          );
                        }
                      }}
                    >
                      Publish
                    </Button>
                  )}
                  {canWrite && row.status === "published" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        try {
                          await updateContent({
                            entity: "cmsEntries",
                            id: row._id,
                            values: { status: "archived" },
                          });
                          toast.success("Archived");
                        } catch (err) {
                          toast.error(
                            err instanceof Error
                              ? err.message
                              : "Update failed",
                          );
                        }
                      }}
                    >
                      Archive
                    </Button>
                  )}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-border/70 bg-secondary/20 p-3">
                    <p className="label-eyebrow mb-1 text-muted-foreground">
                      Owning department
                    </p>
                    <p className="text-[11px]">
                      {departmentName(row.departmentId)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border/70 bg-secondary/20 p-3">
                    <p className="label-eyebrow mb-1 text-muted-foreground">
                      Public path
                    </p>
                    <p className="font-mono text-[11.5px]">
                      /{row.slug as string}
                    </p>
                  </div>
                </div>
                <div className="rounded-xl border border-border/70 p-3">
                  <p className="label-eyebrow mb-1 text-muted-foreground">
                    Summary
                  </p>
                  <p className="text-[11px] leading-5">
                    {(row.summary as string) ?? "No summary recorded."}
                  </p>
                </div>
                <div>
                  <p className="label-eyebrow mb-1 text-muted-foreground">
                    SEO
                  </p>
                  <p className="text-[11.5px]">
                    <span className="text-muted-foreground">Title:</span>{" "}
                    {(row.seoTitle as string) ?? "Missing"}
                  </p>
                  <p className="text-[11.5px]">
                    <span className="text-muted-foreground">Description:</span>{" "}
                    {(row.seoDescription as string) ?? "Missing"}
                  </p>
                </div>
              </div>
            )}
          />

          <SummaryStrip
            items={[
              {
                label: "Pages",
                value: num(
                  (entries ?? []).filter((entry) => entry.type === "page")
                    .length,
                ),
              },
              {
                label: "Department-owned",
                value: num(
                  (entries ?? []).filter((entry) => entry.departmentId).length,
                ),
              },
              {
                label: "Scheduled",
                value: num(
                  (entries ?? []).filter(
                    (entry) => entry.status === "scheduled",
                  ).length,
                ),
              },
              {
                label: "Archived",
                value: num(
                  (entries ?? []).filter((entry) => entry.status === "archived")
                    .length,
                ),
              },
              {
                label: "Needs department",
                value: num(
                  (entries ?? []).filter((entry) => !entry.departmentId).length,
                ),
                tone: "warning" as const,
              },
            ]}
          />
        </TabsContent>

        {canAdmin && (
          <TabsContent value="access" className="mt-4">
            <AccessApprovalPanel
              departments={departments.map((department) => ({
                _id: department._id,
                code: department.code,
                name: department.name,
              }))}
              canManage={canAdmin}
            />
          </TabsContent>
        )}
      </Tabs>

      <FormDialog
        open={Boolean(departmentDialog)}
        onOpenChange={(open) => !open && setDepartmentDialog(null)}
        title={
          departmentDialog?.mode === "edit"
            ? "Edit department"
            : "Create department"
        }
        description="Departments are structural records. Only super administrators can create or change them."
        fields={departmentFields}
        initialValues={
          editingDepartment
            ? {
                name: editingDepartment.name,
                code: editingDepartment.code,
                description: editingDepartment.description ?? "",
                mandate: editingDepartment.mandate ?? "",
                status: editingDepartment.status,
                color: editingDepartment.color ?? "#0B6B4F",
              }
            : { status: "active", color: "#0B6B4F" }
        }
        submitLabel={
          departmentDialog?.mode === "edit"
            ? "Save department"
            : "Create department"
        }
        onSubmit={saveDepartment}
      />

      <FormDialog
        open={Boolean(systemDialog)}
        onOpenChange={(open) => !open && setSystemDialog(null)}
        title={
          systemDialog?.mode === "edit" ? "Edit system" : "Register a system"
        }
        description="Record the tools, workflows and operating systems owned by this department."
        fields={systemFields}
        wide
        initialValues={
          editingSystem
            ? {
                departmentId: editingSystem.departmentId,
                name: editingSystem.name,
                code: editingSystem.code,
                description: editingSystem.description ?? "",
                category: editingSystem.category ?? "",
                status: editingSystem.status,
                criticality: editingSystem.criticality,
                linkedModule: editingSystem.linkedModule ?? "",
                url: editingSystem.url ?? "",
                ownerId: editingSystem.ownerId ?? "",
              }
            : {
                departmentId: selectedDepartment?._id ?? "",
                status: "active",
                criticality: "medium",
              }
        }
        submitLabel={
          systemDialog?.mode === "edit" ? "Save system" : "Register system"
        }
        onSubmit={saveSystem}
      />

      <FormDialog
        open={memberDialog}
        onOpenChange={setMemberDialog}
        title={`Assign a person to ${selectedDepartment?.name ?? "department"}`}
        description="Appointments update the person's departmental role and notify them. A head is the single accountable owner; leads can be multiple."
        fields={memberFields}
        initialValues={{ role: "member" }}
        submitLabel="Assign person"
        onSubmit={async (values) => {
          await assignUser(
            String(values.userId ?? ""),
            String(values.role ?? "member"),
            String(values.title ?? ""),
          );
        }}
      />
    </div>
  );
}
