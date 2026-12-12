import {
  DataTable,
  EmptyState,
  MetricTile,
  PageHeader,
  Panel,
  StatusPill,
  SummaryStrip,
} from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { SafePanel } from "@/components/app/SafePanel";
import { ConnectionsPanel } from "@/components/connections/ConnectionsPanel";
import { IntegrationsPanel } from "@/components/connections/IntegrationsPanel";
import { SystemsPanel } from "@/components/connections/SystemsPanel";
import { UserChecklistDialog } from "@/components/admin/UserChecklistDialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { dateTime, initials, KES, num, titleCase } from "@/lib/format";
import { ROLES } from "@/lib/options";
import { HUB_URL } from "@/lib/systems";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowUpRight,
  Bot,
  Building2,
  CheckCircle2,
  Database,
  MailPlus,
  Play,
  RotateCcw,
  Settings2,
  ShieldCheck,
  Upload,
  Users,
} from "lucide-react";
import { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { toast } from "sonner";

const ROLE_TEMPLATES = [
  { name: "Super administrator", role: "super_admin", accessScope: "all" },
  { name: "Operations manager", role: "ops_manager", accessScope: "all" },
  { name: "Finance manager", role: "finance_manager", accessScope: "all" },
  { name: "Project manager", role: "project_manager", accessScope: "assigned" },
  { name: "Event producer", role: "event_producer", accessScope: "assigned" },
  { name: "Marketing manager", role: "marketing_manager", accessScope: "all" },
  { name: "Creative team", role: "creative", accessScope: "assigned" },
  { name: "HR / administration", role: "hr_admin", accessScope: "all" },
  {
    name: "Procurement officer",
    role: "procurement_officer",
    accessScope: "all",
  },
  { name: "Freelancer", role: "freelancer", accessScope: "assigned" },
  { name: "Reviewer (read only)", role: "reviewer", accessScope: "all" },
];

const ADMIN_TABS = [
  "approvals",
  "users",
  "audit",
  "automations",
  "settings",
  "integrations",
  "connections",
] as const;

export default function Admin() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab") ?? "approvals";
  const activeTab = (ADMIN_TABS as readonly string[]).includes(requestedTab)
    ? requestedTab
    : "approvals";
  const access = useQuery(api.admin.myAccess);
  const approvals = useQuery(api.admin.approvals);
  const directory = useQuery(api.admin.directory);
  const users = useQuery(api.admin.users, access?.admin ? {} : "skip");
  const departments = useQuery(
    api.departments.directory,
    access?.modules.admin.read ? {} : "skip",
  );
  const auditLogs = useQuery(
    api.admin.auditLogs,
    access?.modules.admin.read ? { limit: 100 } : "skip",
  );
  const automations = useQuery(
    api.admin.automationRules,
    access?.modules.admin.read ? {} : "skip",
  );
  const settings = useQuery(api.admin.settings);
  const publicBranding = useQuery(api.admin.publicBranding);

  const decide = useMutation(api.workflows.decideApproval);
  const setRole = useMutation(api.admin.setUserRole);
  const inviteAccess = useMutation(api.access.inviteAccess);
  const bulkInvite = useMutation(api.access.bulkInvite);
  const accessPolicy = useQuery(
    api.access.accessPolicy,
    access?.admin ? {} : "skip",
  );
  const saveAccessPolicy = useMutation(api.access.setAccessPolicy);
  const savePlacement = useMutation(api.admin.setUserPlacement);
  const toggleAutomation = useMutation(api.admin.toggleAutomation);
  const runAutomations = useMutation(api.workflows.runAutomations);
  const updateSetting = useMutation(api.admin.updateSetting);
  const updateBranding = useMutation(api.admin.updateBranding);
  const generateBrandUploadUrl = useMutation(api.admin.generateBrandUploadUrl);
  const setBrandAsset = useMutation(api.admin.setBrandAsset);
  const systems = useQuery(api.systems.list);
  const registerSystem = useMutation(api.systems.register);
  const hubUrl = systems?.peers.find((p) => p.name === "hub")?.url ?? HUB_URL;
  const hubFormRef = useRef<HTMLFormElement>(null);

  const [selectedApproval, setSelectedApproval] =
    useState<Doc<"approvals"> | null>(null);
  const [checklistUser, setChecklistUser] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteBusy, setInviteBusy] = useState(false);
  const [inviteForm, setInviteForm] = useState({
    email: "",
    name: "",
    emails: "",
    role: "collaborator",
    accessScope: "assigned",
    departmentId: "",
    note: "",
    expiresInDays: "30",
    bulk: false,
    domains: "",
  });
  const [placement, setPlacement] = useState<{
    userId: string;
    name: string;
    managerId: string;
    buddyId: string;
    startDate: string;
    leaveDate: string;
  } | null>(null);
  const [decision, setDecision] = useState<"approved" | "rejected">("approved");
  const [decisionReason, setDecisionReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [brandBusy, setBrandBusy] = useState<
    "logo" | "favicon" | "icon" | null
  >(null);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const brandFormRef = useRef<HTMLFormElement>(null);
  const domainsFormRef = useRef<HTMLFormElement>(null);
  const companyFormRef = useRef<HTMLFormElement>(null);
  const thresholdFormRef = useRef<HTMLFormElement>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const faviconInput = useRef<HTMLInputElement>(null);
  const iconInput = useRef<HTMLInputElement>(null);

  const companySetting = settings?.find((row) => row.key === "company")
    ?.value as Record<string, unknown> | undefined;
  const thresholdSetting = settings?.find(
    (row) => row.key === "approval_thresholds",
  )?.value as Record<string, unknown> | undefined;

  const departmentOptions: Array<{ _id: string; label: string }> = Array.isArray(
    departments,
  )
    ? []
    : (departments?.departments ?? []).map((department) => ({
        _id: String(department._id),
        label: `${department.code} · ${department.name}`,
      }));

  const signInUrl =
    typeof window === "undefined"
      ? "/auth?returnTo=/dashboard"
      : `${window.location.origin}/auth?returnTo=/dashboard`;

  const requester = (id: unknown) =>
    directory?.find((d) => d._id === String(id ?? ""))?.name ?? "Team member";
  const canDecide = (row: Record<string, unknown>) => Boolean(row.canDecide);

  const pending = (approvals ?? []).filter((a) => a.status === "pending");

  const saveBrandIdentity = async () => {
    const form = brandFormRef.current;
    if (!form) return;
    const data = new FormData(form);
    setSettingsSaving(true);
    try {
      await updateBranding({
        appName: String(data.get("appName") ?? ""),
        companyName: String(data.get("companyName") ?? ""),
        tagline: String(data.get("tagline") ?? ""),
      });
      toast.success("Brand identity saved");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save brand identity",
      );
    } finally {
      setSettingsSaving(false);
    }
  };

  const uploadBrandAsset = async (
    kind: "logo" | "favicon" | "icon",
    file: File | null | undefined,
  ) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Choose an image file (SVG, PNG, JPEG or WebP).");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Brand images must be 2 MB or smaller.");
      return;
    }
    setBrandBusy(kind);
    try {
      const postUrl = await generateBrandUploadUrl({});
      const response = await fetch(postUrl, {
        method: "POST",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file,
      });
      if (!response.ok) throw new Error("The image upload failed. Try again.");
      const body = (await response.json()) as { storageId?: string };
      if (!body.storageId)
        throw new Error("The upload did not return a stored image.");
      await setBrandAsset({ kind, storageId: body.storageId as never });
      toast.success(
        `${kind === "logo" ? "Logo" : kind === "favicon" ? "Favicon" : "App icon"} updated`,
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not upload the image",
      );
    } finally {
      setBrandBusy(null);
    }
  };

  const resetBrandAsset = async (kind: "logo" | "favicon" | "icon") => {
    setBrandBusy(kind);
    try {
      await setBrandAsset({ kind, storageId: null });
      toast.success("Default restored");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not restore the default",
      );
    } finally {
      setBrandBusy(null);
    }
  };

  const saveCompany = async () => {
    const form = companyFormRef.current;
    if (!form) return;
    const data = new FormData(form);
    await saveSettings("company", {
      name: String(data.get("name") ?? ""),
      country: String(data.get("country") ?? ""),
      baseCurrency: String(data.get("baseCurrency") ?? ""),
      timezone: String(data.get("timezone") ?? ""),
      taxLabel: String(data.get("taxLabel") ?? ""),
      defaultTaxRate: Number(data.get("defaultTaxRate") ?? 0),
    });
  };

  const saveThresholds = async () => {
    const form = thresholdFormRef.current;
    if (!form) return;
    const data = new FormData(form);
    await saveSettings("approval_thresholds", {
      expense: Number(data.get("expense") ?? 0),
      purchaseOrder: Number(data.get("purchaseOrder") ?? 0),
      invoice: Number(data.get("invoice") ?? 0),
    });
  };

  const saveHubLink = async () => {
    const form = hubFormRef.current;
    if (!form) return;
    const url = String(new FormData(form).get("hubUrl") ?? "").trim();
    if (!url) {
      toast.error("Type the Hub's address first.");
      return;
    }
    setSettingsSaving(true);
    try {
      await registerSystem({ name: "hub", url });
      toast.success("Hub link saved. GatherOS will send records to this address.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save the Hub link",
      );
    } finally {
      setSettingsSaving(false);
    }
  };

  const saveDomains = async () => {
    const form = domainsFormRef.current;
    if (!form) return;
    const data = new FormData(form);
    const domains = String(data.get("domains") ?? "")
      .split(/[\s,]+/)
      .map((entry) => entry.trim().toLowerCase().replace(/^@/, ""))
      .filter(Boolean);
    setSettingsSaving(true);
    try {
      await saveAccessPolicy({ allowedDomains: domains });
      toast.success(
        domains.length
          ? "Invitation domains saved"
          : "Invitation domain limit cleared",
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save the domains",
      );
    } finally {
      setSettingsSaving(false);
    }
  };

  const saveSettings = async (key: string, value: unknown) => {
    setSettingsSaving(true);
    try {
      await updateSetting({ key, value });
      toast.success("Settings saved");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save settings",
      );
    } finally {
      setSettingsSaving(false);
    }
  };

  if (!access)
    return (
      <p className="text-xs text-muted-foreground">Checking your access…</p>
    );

  const approvalsOnly =
    !access.modules.admin.read && Boolean(access.canApprove);

  if (!access.modules.admin.read && !access.canApprove) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Administration"
          description="Administrative access is restricted to authorised roles."
        />
        <EmptyState
          title="Administrator access required"
          description="Your role cannot open workspace administration or the approvals queue. Ask a super administrator if you need access."
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={approvalsOnly ? "Approval queue" : "Governance & administration"}
        description={
          approvalsOnly
            ? "Review expenses, purchase orders, proposals and contracts you are authorised to decide. Decisions are attributed and recorded in the audit trail; you cannot approve your own request."
            : "Approvals, access, audit history, automations and company settings. Every administrative action is recorded against your account."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/controls"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-[11.5px] font-semibold transition-colors hover:bg-secondary/50"
            >
              Control centre <ArrowUpRight className="size-3" />
            </Link>
            <StatusPill
              value={access.admin ? "active" : "restricted"}
              label={
                access.admin ? "Super administrator" : titleCase(access.label)
              }
            />
          </div>
        }
      />

      {!approvalsOnly && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <MetricTile
            label="Pending approvals"
            value={num(pending.length)}
            detail={`${KES(
              pending.reduce((s, a) => s + Number(a.amount ?? 0), 0),
              true,
            )} value under review`}
            tone={pending.length ? "warning" : "positive"}
            icon={<CheckCircle2 className="size-4" />}
          />
          <MetricTile
            label="Workspace users"
            value={num(access.admin ? users?.length : directory?.length)}
            detail={`${num((users ?? []).filter((u) => u.role === "super_admin").length)} administrators`}
            icon={<Users className="size-4" />}
          />
          <MetricTile
            label="Departments"
            value={num(departments?.totals.departments)}
            detail={`${num(departments?.totals.systems)} systems · ${num(departments?.totals.assignedLeaders)} leaders`}
            tone="accent"
            icon={<Building2 className="size-4" />}
          />
          <MetricTile
            label="Audit entries"
            value={num(auditLogs?.length)}
            detail="Most recent entries shown · append-only"
            icon={<ShieldCheck className="size-4" />}
          />
          <MetricTile
            label="Automation rules"
            value={num(automations?.rules.length)}
            detail={`${num(automations?.rules.filter((r) => r.enabled).length)} enabled`}
            icon={<Bot className="size-4" />}
          />
        </div>
      )}

      <Tabs
        value={approvalsOnly ? "approvals" : activeTab}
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
        <TabsList className="h-8 flex-wrap">
          <TabsTrigger value="approvals" className="text-xs">
            Approvals
          </TabsTrigger>
          {!approvalsOnly && (
            <TabsTrigger value="users" className="text-xs">
              Users & roles
            </TabsTrigger>
          )}
          {!approvalsOnly && (
            <TabsTrigger value="audit" className="text-xs">
              Audit trail
            </TabsTrigger>
          )}
          {!approvalsOnly && (
            <TabsTrigger value="automations" className="text-xs">
              Automations
            </TabsTrigger>
          )}
          {!approvalsOnly && (
            <TabsTrigger value="settings" className="text-xs">
              Workspace settings
            </TabsTrigger>
          )}
          {!approvalsOnly && access?.admin && (
            <TabsTrigger value="integrations" className="text-xs">
              Integrations
            </TabsTrigger>
          )}
          {!approvalsOnly && (
            <TabsTrigger value="connections" className="text-xs">
              Connections
            </TabsTrigger>
          )}
        </TabsList>

        {!approvalsOnly && access?.admin && (
          <TabsContent value="integrations" className="mt-3 space-y-3">
            <SafePanel label="Integrations">
              <IntegrationsPanel />
            </SafePanel>
          </TabsContent>
        )}

        <TabsContent value="connections" className="mt-3 space-y-3">
          <SafePanel label="Connected platforms">
            <SystemsPanel />
          </SafePanel>
          <SafePanel label="Connections">
            <ConnectionsPanel />
          </SafePanel>
        </TabsContent>

        <TabsContent value="approvals" className="mt-3 space-y-3">
          <p className="text-xs text-muted-foreground">
            Segregation of duties is enforced: you cannot approve a request you
            raised. Decisions are recorded with your identity and an optional
            reason.
          </p>
          <div className="border border-border bg-card">
            <DataTable
              rows={(approvals ?? []).map((a) => ({
                ...a,
                requesterName: requester(a.requestedBy),
              }))}
              searchKeys={["title", "recordType", "status", "requesterName"]}
              emptyTitle="No approval requests"
              emptyDescription="Expenses, purchase orders, invoices, proposals and contracts submitted for approval appear here."
              columns={[
                {
                  key: "title",
                  header: "Request",
                  render: (row) => (
                    <div>
                      <p className="font-medium">{row.title as string}</p>
                      <p className="text-[11.5px] text-muted-foreground">
                        {titleCase(row.recordType as string)}
                      </p>
                    </div>
                  ),
                },
                {
                  key: "requesterName",
                  header: "Requested by",
                  hideOnMobile: true,
                },
                {
                  key: "step",
                  header: "Step",
                  hideOnMobile: true,
                  render: (row) => {
                    const steps = (row.steps ?? []) as {
                      label: string;
                      status: string;
                    }[];
                    const index = Number(row.currentStep ?? 0);
                    return (
                      <div>
                        <p className="text-[11.5px]">
                          {steps.length
                            ? `${index + 1}/${steps.length}`
                            : "1/1"}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {steps[index]?.label ?? "Approval"}
                        </p>
                      </div>
                    );
                  },
                },
                {
                  key: "amount",
                  header: "Amount",
                  align: "right",
                  render: (row) => (row.amount ? KES(Number(row.amount)) : "—"),
                },
                {
                  key: "createdAt",
                  header: "Raised",
                  hideOnMobile: true,
                  render: (row) => dateTime(row.createdAt as number),
                },
                {
                  key: "status",
                  header: "Status",
                  render: (row) => <StatusPill value={row.status as string} />,
                },
                {
                  key: "action",
                  header: "Action",
                  render: (row) =>
                    row.status === "pending" &&
                    canDecide(row as Record<string, unknown>) ? (
                      <div
                        className="flex gap-1"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <Button
                          size="sm"
                          className="h-6 bg-emerald-700 text-[11.5px] text-white hover:bg-emerald-800"
                          onClick={() => {
                            setSelectedApproval(row as Doc<"approvals">);
                            setDecision("approved");
                            setDecisionReason("");
                          }}
                        >
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-6 text-[11.5px] text-red-700"
                          onClick={() => {
                            setSelectedApproval(row as Doc<"approvals">);
                            setDecision("rejected");
                            setDecisionReason("");
                          }}
                        >
                          Reject
                        </Button>
                      </div>
                    ) : row.status === "pending" ? (
                      <span className="text-[11.5px] text-muted-foreground">
                        Your role cannot decide this
                      </span>
                    ) : (
                      <span className="text-[11.5px] text-muted-foreground">
                        {row.decidedAt
                          ? dateTime(row.decidedAt as number)
                          : "—"}
                      </span>
                    ),
                },
              ]}
            />
          </div>
          <Panel title="Approval policy">
            <div className="grid gap-2 text-[11px] leading-5 text-muted-foreground sm:grid-cols-2">
              <p>
                Configured thresholds are read from workspace settings, not
                hard-coded. A positive invoice threshold requires approval at or
                above that value before issue.
              </p>
              <p>
                Requests are visible only to roles with read access to the
                underlying module.
              </p>
              <p>
                Self-approval is rejected server-side even if a decision is
                submitted directly through the API.
              </p>
              <p>
                Approving an invoice, expense or purchase order updates its
                status and records the decision in the audit trail.
              </p>
            </div>
          </Panel>
        </TabsContent>

        <TabsContent value="users" className="mt-3 space-y-3">
          {access.admin ? (
            <div className="border border-border/80 bg-card panel-shadow overflow-hidden rounded-2xl">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-3 py-2.5">
                <p className="text-[11.5px] leading-4 text-muted-foreground">
                  Invite someone with their official email address and choose
                  their role. The invite email comes from the workspace sender.
                </p>
                <Button
                  asChild
                  size="sm"
                  variant="outline"
                  className="h-7 gap-1.5 text-[11.5px]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setInviteForm((current) => ({
                        ...current,
                        domains: (accessPolicy?.allowedDomains ?? []).join(", "),
                      }));
                      setInviteOpen(true);
                    }}
                    className="inline-flex h-7 items-center gap-1.5 rounded-md border border-input px-2.5 text-[11.5px] font-medium transition-colors hover:bg-secondary"
                  >
                    <MailPlus className="size-3.5" /> Invite someone
                  </button>
                </Button>
              </div>
              <DataTable
                rows={(users ?? []).map((u) => ({ ...u }))}
                searchKeys={["name", "email", "role", "departmentName"]}
                emptyTitle="No users"
                emptyDescription="Users appear after they sign in to the workspace."
                columns={[
                  {
                    key: "name",
                    header: "User",
                    render: (row) => (
                      <div className="flex items-center gap-2">
                        {row.imageUrl ? (
                          <img
                            src={row.imageUrl as string}
                            alt={`${row.name as string} profile photo`}
                            className="size-7 shrink-0 rounded-full object-cover"
                          />
                        ) : (
                          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary text-[10px] font-semibold text-foreground">
                            {initials(row.name as string)}
                          </span>
                        )}
                        <div>
                          <p className="font-medium">{row.name as string}</p>
                          <p className="text-[11.5px] text-muted-foreground">
                            {(row.email as string) ?? "No email"}
                          </p>
                        </div>
                      </div>
                    ),
                  },
                  {
                    key: "role",
                    header: "Role",
                    render: (row) => (
                      <select
                        value={row.role as string}
                        onChange={async (event) => {
                          try {
                            await setRole({
                              userId: row._id as never,
                              role: event.target.value,
                            });
                            toast.success("Role updated");
                          } catch (err) {
                            toast.error(
                              err instanceof Error
                                ? err.message
                                : "Could not update role",
                            );
                          }
                        }}
                        className="h-7 rounded border border-input bg-transparent px-1 text-[11px]"
                        aria-label={`Role for ${row.name}`}
                      >
                        {ROLES.map((role) => (
                          <option key={role.value} value={role.value}>
                            {role.label}
                          </option>
                        ))}
                      </select>
                    ),
                  },
                  {
                    key: "departmentName",
                    header: "Department",
                    hideOnMobile: true,
                    render: (row) =>
                      row.departmentName ? (
                        <div>
                          <p className="text-[11.5px] font-medium">
                            {row.departmentName as string}
                          </p>
                          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                            {titleCase(row.departmentRole as string)}
                          </p>
                        </div>
                      ) : (
                        <span className="text-[10.5px] text-muted-foreground">
                          Unassigned
                        </span>
                      ),
                  },
                  {
                    key: "lastSeenAt",
                    header: "Last seen",
                    hideOnMobile: true,
                    render: (row) =>
                      row.lastSeenAt
                        ? dateTime(row.lastSeenAt as number)
                        : "Not yet",
                  },
                  {
                    key: "placement",
                    header: "Placement",
                    hideOnMobile: true,
                    render: (row) => (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-6 px-2 text-[10.5px]"
                        onClick={(event) => {
                          event.stopPropagation();
                          setPlacement({
                            userId: row._id as string,
                            name: row.name as string,
                            managerId: "",
                            buddyId: "",
                            startDate: "",
                            leaveDate: "",
                          });
                        }}
                      >
                        Edit
                      </Button>
                    ),
                  },
                  {
                    key: "checklist",
                    header: "Checklist",
                    render: (row) => (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-6 px-2 text-[10.5px]"
                        onClick={(event) => {
                          event.stopPropagation();
                          setChecklistUser(row._id as string);
                        }}
                      >
                        Open
                      </Button>
                    ),
                  },
                ]}
              />
            </div>
          ) : (
            <Panel title="Team directory">
              <div className="divide-y divide-border">
                {(directory ?? []).map((person) => (
                  <div
                    key={person._id}
                    className="flex items-center justify-between py-2 text-xs"
                  >
                    <span>{person.name}</span>
                    <span className="text-[11.5px] text-muted-foreground">
                      {person.email}
                    </span>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-[11.5px] text-muted-foreground">
                Role assignment requires super-administrator access.
              </p>
            </Panel>
          )}
          <Panel
            title="Role model"
            description="Access is enforced on the server for every query and mutation."
            actions={
              <Link
                to="/cms?tab=departments"
                className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#155F8D] transition-colors hover:text-[#0B6B4F] dark:text-[#8CCFF2]"
              >
                Manage departments &amp; systems{" "}
                <ArrowUpRight className="size-3" />
              </Link>
            }
          >
            <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
              {ROLES.map((role) => (
                <div
                  key={role.value}
                  className="flex items-center justify-between border border-border px-2 py-1.5 text-[11.5px]"
                >
                  <span>{role.label}</span>
                  <span className="text-muted-foreground">
                    {num(
                      (users ?? []).filter((u) => u.role === role.value).length,
                    )}
                  </span>
                </div>
              ))}
            </div>
          </Panel>
        </TabsContent>

        <TabsContent value="audit" className="mt-3 space-y-3">
          <div className="border border-border bg-card">
            <DataTable
              rows={(auditLogs ?? []).map((entry) => ({ ...entry }))}
              searchKeys={["action", "entity", "summary", "actorName"]}
              csvName="gatheros-audit-log"
              emptyTitle="No audit entries"
              emptyDescription="Audit entries are written as records are created, changed, approved or archived."
              columns={[
                {
                  key: "createdAt",
                  header: "Timestamp",
                  render: (row) => (
                    <span className="text-[11.5px] tabular-nums">
                      {dateTime(row.createdAt as number)}
                    </span>
                  ),
                },
                {
                  key: "action",
                  header: "Action",
                  render: (row) => <StatusPill value={row.action as string} />,
                },
                { key: "entity", header: "Entity" },
                { key: "summary", header: "Summary" },
                {
                  key: "actorName",
                  header: "Actor",
                  hideOnMobile: true,
                  render: (row) => (row.actorName as string) ?? "System",
                },
              ]}
            />
          </div>
          <p className="text-[11.5px] text-muted-foreground">
            Audit entries are append-only. Ordinary users cannot edit or delete
            them; export for external review is available.
          </p>
        </TabsContent>

        <TabsContent value="automations" className="mt-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              Rules run against live dates and statuses. Each execution is
              deduplicated and logged.
            </p>
            <Button
              size="sm"
              className="gap-1.5"
              disabled={!access.admin}
              title={
                access.admin ? undefined : "Administrator access is required"
              }
              onClick={async () => {
                try {
                  const executed = await runAutomations();
                  toast.success(
                    `Automation run complete · ${executed.length} action${executed.length === 1 ? "" : "s"} executed`,
                  );
                } catch (err) {
                  toast.error(
                    err instanceof Error
                      ? err.message
                      : "Automation run failed",
                  );
                }
              }}
            >
              <Play className="size-3.5" /> Run all rules now
            </Button>
          </div>
          <div className="grid gap-2 lg:grid-cols-2">
            {(automations?.rules ?? []).map((rule) => (
              <div
                key={rule._id as string}
                className="border border-border bg-card p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold">
                      {rule.name as string}
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                      When {titleCase(rule.trigger as string)} ·{" "}
                      {(rule.condition as string) ?? "no additional condition"}
                    </p>
                  </div>
                  <StatusPill value={rule.enabled ? "active" : "paused"} />
                </div>
                <p className="mt-1.5 text-[11.5px] text-muted-foreground">
                  Action: {titleCase(rule.action as string)}
                  {rule.channel ? ` · ${rule.channel}` : ""}
                </p>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[10.5px] text-muted-foreground">
                    {rule.lastRunAt
                      ? `Last run ${dateTime(rule.lastRunAt as number)}`
                      : "Never run"}{" "}
                    · {rule.runCount as number} runs
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-6 text-[11.5px]"
                    disabled={!access.admin}
                    onClick={async () => {
                      try {
                        await toggleAutomation({ ruleId: rule._id as never });
                        toast.success(
                          `Rule ${rule.enabled ? "paused" : "enabled"}`,
                        );
                      } catch (err) {
                        toast.error(
                          err instanceof Error
                            ? err.message
                            : "Could not toggle rule",
                        );
                      }
                    }}
                  >
                    {rule.enabled ? "Pause" : "Enable"}
                  </Button>
                </div>
              </div>
            ))}
            {(automations?.rules ?? []).length === 0 && (
              <p className="text-[11.5px] text-muted-foreground">
                No automation rules configured.
              </p>
            )}
          </div>
          <Panel title="Recent executions" bodyClassName="p-0">
            <div className="divide-y divide-border">
              {(automations?.executions ?? []).map((execution) => (
                <div
                  key={execution._id as string}
                  className="flex items-start gap-2 px-3 py-2 text-[11.5px]"
                >
                  <StatusPill value={execution.result as string} />
                  <span className="min-w-0 flex-1">
                    {execution.message as string}
                  </span>
                  <span className="text-muted-foreground">
                    {dateTime(execution.createdAt as number)}
                  </span>
                </div>
              ))}
              {(automations?.executions ?? []).length === 0 && (
                <p className="px-3 py-6 text-center text-[11.5px] text-muted-foreground">
                  No automation executions recorded.
                </p>
              )}
            </div>
          </Panel>
        </TabsContent>

        <TabsContent value="settings" className="mt-3 space-y-4">
          {!access.admin && (
            <div className="rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2.5 text-[11.5px] leading-5 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
              <p className="font-semibold">
                You can view these settings but not change them.
              </p>
              <p className="mt-0.5">
                Your role ({titleCase(access.role)}) reads workspace settings.
                Only a super administrator can change the company profile,
                branding, approval thresholds and stored configuration. Ask a
                super administrator to make the change, or to give your role the
                administrator right.
              </p>
            </div>
          )}

          {settings === undefined && publicBranding === undefined && (
            <p className="text-xs text-muted-foreground">
              Loading workspace settings…
            </p>
          )}

          {publicBranding && (
            <Panel
              title="Brand identity"
              description="The name, logo, browser favicon and app icon used across GatherOS. Uploads apply immediately."
            >
              <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
                <form
                  ref={brandFormRef}
                  className="space-y-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void saveBrandIdentity();
                  }}
                >
                  <div className="space-y-1.5">
                    <Label className="text-xs">Application name</Label>
                    <Input
                      name="appName"
                      defaultValue={publicBranding.appName}
                      className="h-9 text-sm"
                      maxLength={60}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Company name</Label>
                    <Input
                      name="companyName"
                      defaultValue={publicBranding.companyName}
                      className="h-9 text-sm"
                      maxLength={80}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Tagline</Label>
                    <Input
                      name="tagline"
                      defaultValue={publicBranding.tagline}
                      className="h-9 text-sm"
                      maxLength={120}
                    />
                  </div>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={settingsSaving || !access.admin}
                  >
                    {settingsSaving ? "Saving…" : "Save brand identity"}
                  </Button>
                  <p className="text-[11.5px] leading-4 text-muted-foreground">
                    Use an SVG or transparent PNG for the logo. Favicon and app
                    icon work best as square images. Maximum 2 MB each.
                  </p>
                </form>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="border border-border p-3">
                    <div className="flex h-24 items-center justify-center rounded bg-muted/50 p-2">
                      <img
                        src={publicBranding?.logoUrl ?? "/logo.png"}
                        alt="Current logo"
                        className="max-h-16 max-w-full object-contain"
                      />
                    </div>
                    <p className="mt-2 text-[11px] font-semibold">Logo</p>
                    <p className="mt-0.5 text-[10.5px] leading-4 text-muted-foreground">
                      Sidebar, sign-in and public site.
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 gap-1 px-2 text-[11.5px]"
                        disabled={!access.admin || brandBusy !== null}
                        onClick={() => logoInput.current?.click()}
                      >
                        <Upload className="size-3" />{" "}
                        {brandBusy === "logo" ? "Uploading…" : "Upload"}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 gap-1 px-2 text-[11.5px]"
                        disabled={
                          !access.admin ||
                          brandBusy !== null ||
                          !publicBranding?.logoUrl
                        }
                        onClick={() => void resetBrandAsset("logo")}
                      >
                        <RotateCcw className="size-3" /> Default
                      </Button>
                    </div>
                  </div>

                  <div className="border border-border p-3">
                    <div className="flex h-24 items-center justify-center rounded bg-muted/50 p-2">
                      <img
                        src={publicBranding?.faviconUrl ?? "/favicon-32.png"}
                        alt="Current favicon"
                        className="size-12 object-contain"
                      />
                    </div>
                    <p className="mt-2 text-[11px] font-semibold">
                      Browser favicon
                    </p>
                    <p className="mt-0.5 text-[10.5px] leading-4 text-muted-foreground">
                      Browser tab and bookmarks.
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 gap-1 px-2 text-[11.5px]"
                        disabled={!access.admin || brandBusy !== null}
                        onClick={() => faviconInput.current?.click()}
                      >
                        <Upload className="size-3" />{" "}
                        {brandBusy === "favicon" ? "Uploading…" : "Upload"}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 gap-1 px-2 text-[11.5px]"
                        disabled={
                          !access.admin ||
                          brandBusy !== null ||
                          !publicBranding?.faviconUrl
                        }
                        onClick={() => void resetBrandAsset("favicon")}
                      >
                        <RotateCcw className="size-3" /> Default
                      </Button>
                    </div>
                  </div>

                  <div className="border border-border p-3">
                    <div className="flex h-24 items-center justify-center rounded bg-muted/50 p-2">
                      <img
                        src={publicBranding?.iconUrl ?? "/icon-512.png"}
                        alt="Current app icon"
                        className="size-12 object-contain"
                      />
                    </div>
                    <p className="mt-2 text-[11px] font-semibold">App icon</p>
                    <p className="mt-0.5 text-[10.5px] leading-4 text-muted-foreground">
                      Installed app, home screen and print header.
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 gap-1 px-2 text-[11.5px]"
                        disabled={!access.admin || brandBusy !== null}
                        onClick={() => iconInput.current?.click()}
                      >
                        <Upload className="size-3" />{" "}
                        {brandBusy === "icon" ? "Uploading…" : "Upload"}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 gap-1 px-2 text-[11.5px]"
                        disabled={
                          !access.admin ||
                          brandBusy !== null ||
                          !publicBranding?.iconUrl
                        }
                        onClick={() => void resetBrandAsset("icon")}
                      >
                        <RotateCcw className="size-3" /> Default
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
              <input
                ref={logoInput}
                type="file"
                accept="image/svg+xml,image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  void uploadBrandAsset("logo", file);
                }}
              />
              <input
                ref={faviconInput}
                type="file"
                accept="image/svg+xml,image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  void uploadBrandAsset("favicon", file);
                }}
              />
              <input
                ref={iconInput}
                type="file"
                accept="image/svg+xml,image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  void uploadBrandAsset("icon", file);
                }}
              />
            </Panel>
          )}

          {settings && (
            <div className="grid gap-4 lg:grid-cols-2">
              <Panel
                title="Company profile"
                description="Used on generated documents and operational screens."
              >
                <form
                  ref={companyFormRef}
                  className="space-y-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void saveCompany();
                  }}
                >
                  <div className="space-y-1.5">
                    <Label className="text-xs">Company name</Label>
                    <Input
                      name="name"
                      defaultValue={String(companySetting?.name ?? "")}
                      className="h-9 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Country</Label>
                      <Input
                        name="country"
                        defaultValue={String(companySetting?.country ?? "")}
                        className="h-9 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Base currency</Label>
                      <Input
                        name="baseCurrency"
                        defaultValue={String(
                          companySetting?.baseCurrency ?? "",
                        )}
                        className="h-9 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Timezone</Label>
                      <Input
                        name="timezone"
                        defaultValue={String(companySetting?.timezone ?? "")}
                        className="h-9 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Tax label</Label>
                      <Input
                        name="taxLabel"
                        defaultValue={String(companySetting?.taxLabel ?? "")}
                        className="h-9 text-sm"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Default tax rate (%)</Label>
                    <Input
                      name="defaultTaxRate"
                      type="number"
                      defaultValue={Number(companySetting?.defaultTaxRate ?? 0)}
                      className="h-9 text-sm"
                    />
                  </div>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={settingsSaving || !access.admin}
                  >
                    Save company profile
                  </Button>
                </form>
              </Panel>

              <Panel
                title="Approval thresholds"
                description="Amounts above these values should require approval. Policy configuration, not statutory thresholds."
              >
                <form
                  ref={thresholdFormRef}
                  className="space-y-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void saveThresholds();
                  }}
                >
                  <div className="space-y-1.5">
                    <Label className="text-xs">
                      Expense approval threshold (KES)
                    </Label>
                    <Input
                      name="expense"
                      type="number"
                      defaultValue={Number(thresholdSetting?.expense ?? 0)}
                      className="h-9 text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">
                      Purchase order threshold (KES)
                    </Label>
                    <Input
                      name="purchaseOrder"
                      type="number"
                      defaultValue={Number(
                        thresholdSetting?.purchaseOrder ?? 0,
                      )}
                      className="h-9 text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">
                      Invoice approval threshold (KES)
                    </Label>
                    <Input
                      name="invoice"
                      type="number"
                      defaultValue={Number(thresholdSetting?.invoice ?? 0)}
                      className="h-9 text-sm"
                    />
                  </div>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={settingsSaving || !access.admin}
                  >
                    Save thresholds
                  </Button>
                  <p className="text-[11.5px] leading-4 text-muted-foreground">
                    Changing thresholds affects future approval policy. Existing
                    approvals are not retroactively altered.
                  </p>
                </form>
              </Panel>
            </div>
          )}

          <Panel
            title="Knowledge Hub link"
            description="The Hub address GatherOS opens, and the address it sends people, documents and signatures to."
          >
            <form
              ref={hubFormRef}
              className="space-y-1.5"
              onSubmit={(event) => {
                event.preventDefault();
                void saveHubLink();
              }}
            >
              <Label className="text-xs">Hub address</Label>
              <Input
                name="hubUrl"
                defaultValue={hubUrl}
                placeholder={HUB_URL}
                className="h-9 text-sm font-mono text-[12px]"
              />
              <p className="text-[11px] leading-4 text-muted-foreground">
                Type the full address, for example {HUB_URL}. Press Save to
                keep it. The Knowledge &amp; Documents page then opens the Hub
                from its “Open the Hub” button.
              </p>
              <Button
                type="submit"
                size="sm"
                disabled={settingsSaving || !access.admin}
              >
                {settingsSaving ? "Saving…" : "Save Hub link"}
              </Button>
              <p className="text-[11px] leading-4 text-muted-foreground">
                Records move only when the Hub carries the same connection key.
                Create or show the key under Administration → Connections.
              </p>
            </form>
          </Panel>

          <Panel
            title="Sign-in and invitations"
            description="The address people use to open GatherOS, and which email domains the workspace accepts for an invite."
          >
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs">GatherOS sign-in link</Label>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    readOnly
                    value={signInUrl}
                    className="h-9 flex-1 font-mono text-[11.5px]"
                    onFocus={(event) => event.currentTarget.select()}
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-9"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(signInUrl);
                        toast.success("Sign-in link copied");
                      } catch {
                        toast.error("Select the link and copy it.");
                      }
                    }}
                  >
                    Copy
                  </Button>
                  <Button asChild size="sm" variant="ghost" className="h-9">
                    <a href={signInUrl} target="_blank" rel="noreferrer">
                      Open <ArrowUpRight className="size-3" />
                    </a>
                  </Button>
                </div>
                <p className="text-[11px] leading-4 text-muted-foreground">
                  Put this link on the public website as “Team sign in” so staff
                  reach the workspace in one click. Everyone signs in with a
                  one-time code sent to their official email address.
                </p>
              </div>

              {access.admin && (
                <form
                  ref={domainsFormRef}
                  className="space-y-1.5"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void saveDomains();
                  }}
                >
                  <Label className="text-xs">
                    Accepted invite email domains
                  </Label>
                  <Input
                    name="domains"
                    defaultValue={(accessPolicy?.allowedDomains ?? []).join(
                      ", ",
                    )}
                    placeholder="thegatheringandco.online"
                    className="h-9 text-sm"
                  />
                  <p className="text-[11px] leading-4 text-muted-foreground">
                    Leave this empty to allow any email address. When you add
                    one or more domains, an invite is only queued for an
                    address on those domains.
                  </p>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={settingsSaving}
                  >
                    {settingsSaving ? "Saving…" : "Save domains"}
                  </Button>
                </form>
              )}
            </div>
          </Panel>

          <Panel
            title="Stored configuration"
            description="Every workspace setting currently persisted."
            bodyClassName="p-0"
          >
            <div className="divide-y divide-border">
              {(settings ?? []).map((setting) => (
                <div key={setting._id as string} className="px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11.5px] font-medium">
                      {setting.key as string}
                    </span>
                    <span className="text-[10.5px] text-muted-foreground">
                      {dateTime(setting.updatedAt as number)}
                    </span>
                  </div>
                  <pre className="mt-1 overflow-x-auto whitespace-pre-wrap break-words text-[11.5px] text-muted-foreground">
                    {JSON.stringify(setting.value, null, 0)}
                  </pre>
                </div>
              ))}
            </div>
          </Panel>
        </TabsContent>
      </Tabs>

      <SummaryStrip
        items={[
          {
            label: "Approved requests",
            value: num(
              (approvals ?? []).filter((a) => a.status === "approved").length,
            ),
          },
          {
            label: "Rejected requests",
            value: num(
              (approvals ?? []).filter((a) => a.status === "rejected").length,
            ),
          },
          ...(!approvalsOnly
            ? [
                {
                  label: "Enabled automations",
                  value: num(
                    automations?.rules.filter((r) => r.enabled).length,
                  ),
                },
                {
                  label: "Users",
                  value: num(access.admin ? users?.length : directory?.length),
                },
              ]
            : []),
        ]}
      />

      <UserChecklistDialog
        userId={checklistUser}
        onClose={() => setChecklistUser(null)}
      />

      <Dialog
        open={Boolean(selectedApproval)}
        onOpenChange={(open) => !open && setSelectedApproval(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {decision === "approved" ? "Approve request" : "Reject request"}
            </DialogTitle>
            <DialogDescription>
              {selectedApproval?.title as string} ·{" "}
              {selectedApproval?.amount
                ? KES(Number(selectedApproval.amount))
                : "No monetary value"}
              . This decision is attributed to you and recorded in the audit
              trail.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label className="text-xs">
              Reason / note{" "}
              {decision === "rejected" ? "(recommended)" : "(optional)"}
            </Label>
            <Textarea
              value={decisionReason}
              onChange={(e) => setDecisionReason(e.target.value)}
              rows={3}
              className="text-sm"
              placeholder={
                decision === "approved"
                  ? "Approved within budget."
                  : "Explain what needs to change."
              }
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedApproval(null)}>
              Cancel
            </Button>
            <Button
              variant={decision === "rejected" ? "destructive" : "default"}
              disabled={busy}
              onClick={async () => {
                if (!selectedApproval) return;
                setBusy(true);
                try {
                  await decide({
                    approvalId: selectedApproval._id as never,
                    decision,
                    reason: decisionReason.trim() || undefined,
                  });
                  toast.success(
                    decision === "approved"
                      ? "Request approved"
                      : "Request rejected",
                  );
                  setSelectedApproval(null);
                } catch (err) {
                  toast.error(
                    err instanceof Error
                      ? err.message
                      : "Could not record decision",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy
                ? "Recording…"
                : decision === "approved"
                  ? "Approve"
                  : "Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Invite someone</DialogTitle>
            <DialogDescription>
              Approve an official email address, choose the role and scope, and
              send the invite. The person signs in with a one-time code.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex gap-1.5 text-[11.5px]">
              <button
                type="button"
                onClick={() => setInviteForm({ ...inviteForm, bulk: false })}
                className={`h-7 rounded-md border px-2.5 ${
                  !inviteForm.bulk
                    ? "border-primary bg-primary/10 font-medium"
                    : "border-input"
                }`}
              >
                One person
              </button>
              <button
                type="button"
                onClick={() => setInviteForm({ ...inviteForm, bulk: true })}
                className={`h-7 rounded-md border px-2.5 ${
                  inviteForm.bulk
                    ? "border-primary bg-primary/10 font-medium"
                    : "border-input"
                }`}
              >
                Many at once
              </button>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Role template</Label>
              <select
                value=""
                onChange={(event) => {
                  const template = ROLE_TEMPLATES.find(
                    (row) => row.name === event.target.value,
                  );
                  if (template) {
                    setInviteForm({
                      ...inviteForm,
                      role: template.role,
                      accessScope: template.accessScope,
                    });
                  }
                }}
                className="h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                aria-label="Role template"
              >
                <option value="">Choose a ready-made role</option>
                {ROLE_TEMPLATES.map((template) => (
                  <option key={template.name} value={template.name}>
                    {template.name}
                  </option>
                ))}
              </select>
            </div>

            {inviteForm.bulk ? (
              <div className="space-y-1.5">
                <Label className="text-xs">Email addresses</Label>
                <Textarea
                  rows={4}
                  value={inviteForm.emails}
                  onChange={(event) =>
                    setInviteForm({ ...inviteForm, emails: event.target.value })
                  }
                  placeholder="one@thegatheringandco.online, two@thegatheringandco.online"
                  className="text-sm"
                />
                <p className="text-[10.5px] text-muted-foreground">
                  Separate addresses with a comma, space or new line. Up to 50
                  at a time.
                </p>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs">Official email</Label>
                  <Input
                    type="email"
                    value={inviteForm.email}
                    onChange={(event) =>
                      setInviteForm({ ...inviteForm, email: event.target.value })
                    }
                    placeholder="person@thegatheringandco.online"
                    className="h-9 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Full name (optional)</Label>
                  <Input
                    value={inviteForm.name}
                    onChange={(event) =>
                      setInviteForm({ ...inviteForm, name: event.target.value })
                    }
                    className="h-9 text-sm"
                  />
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs">Role</Label>
                <select
                  value={inviteForm.role}
                  onChange={(event) =>
                    setInviteForm({ ...inviteForm, role: event.target.value })
                  }
                  className="h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                >
                  {ROLES.filter((role) => role.value !== "pending").map(
                    (role) => (
                      <option key={role.value} value={role.value}>
                        {role.label}
                      </option>
                    ),
                  )}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Record scope</Label>
                <select
                  value={inviteForm.accessScope}
                  onChange={(event) =>
                    setInviteForm({
                      ...inviteForm,
                      accessScope: event.target.value,
                    })
                  }
                  className="h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                >
                  <option value="assigned">Assigned records</option>
                  <option value="own">Own records</option>
                  <option value="department">Department</option>
                  <option value="all">Whole workspace</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Department (optional)</Label>
                <select
                  value={inviteForm.departmentId}
                  onChange={(event) =>
                    setInviteForm({
                      ...inviteForm,
                      departmentId: event.target.value,
                    })
                  }
                  className="h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                >
                  <option value="">Unassigned</option>
                  {departmentOptions.map((department) => (
                    <option key={department._id} value={department._id}>
                      {department.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Invite expires in (days)</Label>
                <Input
                  type="number"
                  min={1}
                  max={365}
                  value={inviteForm.expiresInDays}
                  onChange={(event) =>
                    setInviteForm({
                      ...inviteForm,
                      expiresInDays: event.target.value,
                    })
                  }
                  className="h-9 text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Note (optional)</Label>
              <Textarea
                rows={2}
                value={inviteForm.note}
                onChange={(event) =>
                  setInviteForm({ ...inviteForm, note: event.target.value })
                }
                className="text-sm"
              />
            </div>

            <div className="space-y-1.5 rounded-xl border border-border bg-muted/20 p-2.5">
              <Label className="text-xs">Allowed email domains</Label>
              <Input
                value={inviteForm.domains}
                onChange={(event) =>
                  setInviteForm({ ...inviteForm, domains: event.target.value })
                }
                placeholder="thegatheringandco.online"
                className="h-8 text-sm"
              />
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10.5px] text-muted-foreground">
                  Leave empty to allow any domain.
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-6 text-[10.5px]"
                  onClick={async () => {
                    try {
                      await saveAccessPolicy({
                        allowedDomains: inviteForm.domains
                          .split(",")
                          .map((row) => row.trim())
                          .filter(Boolean),
                      });
                      toast.success("Invitation domains saved");
                    } catch (err) {
                      toast.error(
                        err instanceof Error
                          ? err.message
                          : "Could not save the domain list",
                      );
                    }
                  }}
                >
                  Save domains
                </Button>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={
                inviteBusy ||
                (inviteForm.bulk
                  ? !inviteForm.emails.trim()
                  : !inviteForm.email.trim())
              }
              onClick={async () => {
                setInviteBusy(true);
                try {
                  const expiresInDays = Number(inviteForm.expiresInDays) || 30;
                  if (inviteForm.bulk) {
                    const result = await bulkInvite({
                      emails: inviteForm.emails,
                      role: inviteForm.role,
                      accessScope: inviteForm.accessScope,
                      departmentId: inviteForm.departmentId || undefined,
                      note: inviteForm.note || undefined,
                      expiresInDays,
                    });
                    toast.success(
                      `${result.invited} invite${result.invited === 1 ? "" : "s"} sent${
                        result.failed.length
                          ? `, ${result.failed.length} skipped`
                          : ""
                      }`,
                    );
                  } else {
                    await inviteAccess({
                      email: inviteForm.email,
                      name: inviteForm.name || undefined,
                      role: inviteForm.role,
                      accessScope: inviteForm.accessScope,
                      departmentId: inviteForm.departmentId || undefined,
                      note: inviteForm.note || undefined,
                      expiresInDays,
                    });
                    toast.success("Invite sent");
                  }
                  setInviteOpen(false);
                } catch (err) {
                  toast.error(
                    err instanceof Error ? err.message : "Could not invite",
                  );
                } finally {
                  setInviteBusy(false);
                }
              }}
            >
              {inviteBusy ? "Sending…" : "Send invite"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(placement)}
        onOpenChange={(open) => !open && setPlacement(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Placement and dates</DialogTitle>
            <DialogDescription>
              {placement?.name}. The manager and buddy appear on the profile.
              The leave date closes the account automatically.
            </DialogDescription>
          </DialogHeader>
          {placement && (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs">Line manager</Label>
                  <select
                    value={placement.managerId}
                    onChange={(event) =>
                      setPlacement({
                        ...placement,
                        managerId: event.target.value,
                      })
                    }
                    className="h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                  >
                    <option value="">Unassigned</option>
                    {(users ?? [])
                      .filter(
                        (row) =>
                          row._id !== placement.userId &&
                          row.role !== "pending",
                      )
                      .map((row) => (
                        <option key={row._id} value={row._id}>
                          {row.name}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Onboarding buddy</Label>
                  <select
                    value={placement.buddyId}
                    onChange={(event) =>
                      setPlacement({
                        ...placement,
                        buddyId: event.target.value,
                      })
                    }
                    className="h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                  >
                    <option value="">Unassigned</option>
                    {(users ?? [])
                      .filter(
                        (row) =>
                          row._id !== placement.userId &&
                          row.role !== "pending",
                      )
                      .map((row) => (
                        <option key={row._id} value={row._id}>
                          {row.name}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Start date</Label>
                  <Input
                    type="date"
                    value={placement.startDate}
                    onChange={(event) =>
                      setPlacement({
                        ...placement,
                        startDate: event.target.value,
                      })
                    }
                    className="h-9 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Leave date</Label>
                  <Input
                    type="date"
                    value={placement.leaveDate}
                    onChange={(event) =>
                      setPlacement({
                        ...placement,
                        leaveDate: event.target.value,
                      })
                    }
                    className="h-9 text-sm"
                  />
                </div>
              </div>
              <p className="text-[10.5px] leading-4 text-muted-foreground">
                On the leave date the account is closed by the daily job. A
                super administrator can reopen it.
              </p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPlacement(null)}>
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (!placement) return;
                try {
                  await savePlacement({
                    userId: placement.userId as never,
                    managerId: (placement.managerId || null) as never,
                    buddyId: (placement.buddyId || null) as never,
                    startDate: placement.startDate
                      ? new Date(placement.startDate).getTime()
                      : null,
                    leaveDate: placement.leaveDate
                      ? new Date(placement.leaveDate).getTime()
                      : null,
                  });
                  toast.success("Placement saved");
                  setPlacement(null);
                } catch (err) {
                  toast.error(
                    err instanceof Error
                      ? err.message
                      : "Could not save placement",
                  );
                }
              }}
            >
              Save placement
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <p className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
        <Database className="size-3" /> Configuration is stored in Convex.
        Environment secrets are managed separately and are never displayed here.
      </p>
      <p className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
        <Settings2 className="size-3" /> Policies in this workspace are
        configurable. Statutory tax and filing thresholds must be maintained
        against current Kenyan requirements.
      </p>
    </div>
  );
}
