import { DataTable, EmptyState, MetricTile, PageHeader, Panel, StatusPill, SummaryStrip } from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/convex/_generated/api";
import { dateTime, KES, num, titleCase } from "@/lib/format";
import { ROLES } from "@/lib/options";
import { useMutation, useQuery } from "convex/react";
import { AlertOctagon, Bot, CheckCircle2, Database, Play, RefreshCcw, Settings2, ShieldCheck, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";

const APPROVAL_MODULE: Record<string, string> = {
  invoices: "finance",
  expenses: "finance",
  purchaseOrders: "procurement",
  proposals: "bd",
  contracts: "contracts",
};

const ADMIN_TABS = ["approvals", "users", "audit", "automations", "settings", "demo"] as const;

export default function Admin() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab") ?? "approvals";
  const activeTab = (ADMIN_TABS as readonly string[]).includes(requestedTab) ? requestedTab : "approvals";
  const access = useQuery(api.admin.myAccess);
  const me = useQuery(api.overview.me);
  const approvals = useQuery(api.admin.approvals);
  const directory = useQuery(api.admin.directory);
  const users = useQuery(api.admin.users, access?.admin ? {} : "skip");
  const auditLogs = useQuery(api.admin.auditLogs, access?.modules.admin.read ? { limit: 100 } : "skip");
  const automations = useQuery(api.admin.automationRules, access?.modules.admin.read ? {} : "skip");
  const settings = useQuery(api.admin.settings);

  const decide = useMutation(api.workflows.decideApproval);
  const setRole = useMutation(api.admin.setUserRole);
  const toggleAutomation = useMutation(api.admin.toggleAutomation);
  const runAutomations = useMutation(api.workflows.runAutomations);
  const resetDemo = useMutation(api.admin.resetDemo);
  const clearDemo = useMutation(api.admin.clearDemo);
  const updateSetting = useMutation(api.admin.updateSetting);

  const [selectedApproval, setSelectedApproval] = useState<Record<string, any> | null>(null);
  const [decision, setDecision] = useState<"approved" | "rejected">("approved");
  const [decisionReason, setDecisionReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [demoAction, setDemoAction] = useState<"reset" | "clear" | null>(null);
  const [company, setCompany] = useState({ name: "", country: "", baseCurrency: "", timezone: "", taxLabel: "", defaultTaxRate: 0 });
  const [thresholds, setThresholds] = useState({ expense: 0, purchaseOrder: 0, invoice: 0 });
  const [settingsSaving, setSettingsSaving] = useState(false);

  useEffect(() => {
    const companySetting = settings?.find((row) => row.key === "company")?.value as Record<string, any> | undefined;
    const thresholdSetting = settings?.find((row) => row.key === "approval_thresholds")?.value as Record<string, number> | undefined;
    if (companySetting) {
      setCompany({
        name: String(companySetting.name ?? ""),
        country: String(companySetting.country ?? ""),
        baseCurrency: String(companySetting.baseCurrency ?? ""),
        timezone: String(companySetting.timezone ?? ""),
        taxLabel: String(companySetting.taxLabel ?? ""),
        defaultTaxRate: Number(companySetting.defaultTaxRate ?? 0),
      });
    }
    if (thresholdSetting) {
      setThresholds({
        expense: Number(thresholdSetting.expense ?? 0),
        purchaseOrder: Number(thresholdSetting.purchaseOrder ?? 0),
        invoice: Number(thresholdSetting.invoice ?? 0),
      });
    }
  }, [settings]);

  const requester = (id: unknown) => directory?.find((d) => d._id === String(id ?? ""))?.name ?? "Team member";
  const canDecide = (recordType: string) => {
    const moduleName = APPROVAL_MODULE[recordType];
    const modules = access?.modules as Record<string, { read: boolean; write: boolean }> | undefined;
    return moduleName ? Boolean(modules?.[moduleName]?.write) : false;
  };

  const pending = (approvals ?? []).filter((a) => a.status === "pending");

  const saveSettings = async (key: string, value: unknown) => {
    setSettingsSaving(true);
    try {
      await updateSetting({ key, value });
      toast.success("Settings saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save settings");
    } finally {
      setSettingsSaving(false);
    }
  };

  if (!access) return <p className="text-xs text-muted-foreground">Checking your access…</p>;

  const approvalsOnly = !access.modules.admin.read && Boolean(access.canApprove);

  if (!access.modules.admin.read && !access.canApprove) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Administration" title="Administration" description="Administrative access is restricted." />
        <EmptyState title="Administrator access required" description="Your role does not have access to workspace administration or the approvals queue. Ask a super administrator if you need access." />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={approvalsOnly ? "Approvals" : "Workspace administration"}
        title={approvalsOnly ? "Approval queue" : "Governance & administration"}
        description={
          approvalsOnly
            ? "Review expenses, purchase orders, proposals and contracts you are authorised to decide. Decisions are attributed and recorded in the audit trail; you cannot approve your own request."
            : "Approvals, access, audit trail, automations and workspace configuration. Administrative actions are themselves audited. Demonstration data is isolated and can be cleared to start a live workspace."
        }
        actions={<StatusPill value={access.admin ? "active" : "restricted"} label={access.admin ? "Super administrator" : titleCase(access.label)} />}
      />

      {!approvalsOnly && <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile label="Pending approvals" value={num(pending.length)} detail={`${KES(pending.reduce((s, a) => s + Number(a.amount ?? 0), 0), true)} value under review`} tone={pending.length ? "warning" : "positive"} icon={<CheckCircle2 className="size-4" />} />
        <MetricTile label="Workspace users" value={num(access.admin ? users?.length : directory?.length)} detail={`${num((users ?? []).filter((u) => u.role === "super_admin").length)} administrators`} icon={<Users className="size-4" />} />
        <MetricTile label="Audit entries" value={num(auditLogs?.length)} detail="Most recent entries shown · append-only" icon={<ShieldCheck className="size-4" />} />
        <MetricTile label="Automation rules" value={num(automations?.rules.length)} detail={`${num(automations?.rules.filter((r) => r.enabled).length)} enabled`} icon={<Bot className="size-4" />} />
      </div>}

      <Tabs
        value={approvalsOnly ? "approvals" : activeTab}
        onValueChange={(value) => {
          setSearchParams((previous) => {
            const next = new URLSearchParams(previous);
            next.set("tab", value);
            return next;
          }, { replace: true });
        }}
      >
        <TabsList className="h-8 flex-wrap">
          <TabsTrigger value="approvals" className="text-xs">Approvals</TabsTrigger>
          {!approvalsOnly && <TabsTrigger value="users" className="text-xs">Users & roles</TabsTrigger>}
          {!approvalsOnly && <TabsTrigger value="audit" className="text-xs">Audit trail</TabsTrigger>}
          {!approvalsOnly && <TabsTrigger value="automations" className="text-xs">Automations</TabsTrigger>}
          {!approvalsOnly && <TabsTrigger value="settings" className="text-xs">Settings</TabsTrigger>}
          {!approvalsOnly && <TabsTrigger value="demo" className="text-xs">Demonstration data</TabsTrigger>}
        </TabsList>

        <TabsContent value="approvals" className="mt-3 space-y-3">
          <p className="text-xs text-muted-foreground">
            Segregation of duties is enforced: you cannot approve a request you raised. Decisions are recorded with your identity and an optional reason.
          </p>
          <div className="border border-border bg-card">
            <DataTable
              rows={(approvals ?? []).map((a) => ({ ...a, requesterName: requester(a.requestedBy) }))}
              searchKeys={["title", "recordType", "status", "requesterName"]}
              emptyTitle="No approval requests"
              emptyDescription="Expenses, purchase orders, invoices, proposals and contracts submitted for approval appear here."
              columns={[
                { key: "title", header: "Request", render: (row) => <div><p className="font-medium">{row.title as string}</p><p className="text-[10px] text-muted-foreground">{titleCase(row.recordType as string)}</p></div> },
                { key: "requesterName", header: "Requested by", hideOnMobile: true },
                { key: "amount", header: "Amount", align: "right", render: (row) => row.amount ? KES(Number(row.amount)) : "—" },
                { key: "createdAt", header: "Raised", hideOnMobile: true, render: (row) => dateTime(row.createdAt as number) },
                { key: "status", header: "Status", render: (row) => <StatusPill value={row.status as string} /> },
                {
                  key: "action",
                  header: "Action",
                  render: (row) =>
                    row.status === "pending" && canDecide(String(row.recordType)) ? (
                      <div className="flex gap-1" onClick={(event) => event.stopPropagation()}>
                        <Button size="sm" className="h-6 bg-emerald-700 text-[10px] text-white hover:bg-emerald-800" onClick={() => { setSelectedApproval(row); setDecision("approved"); setDecisionReason(""); }}>Approve</Button>
                        <Button size="sm" variant="outline" className="h-6 text-[10px] text-red-700" onClick={() => { setSelectedApproval(row); setDecision("rejected"); setDecisionReason(""); }}>Reject</Button>
                      </div>
                    ) : row.status === "pending" ? (
                      <span className="text-[10px] text-muted-foreground">Your role cannot decide this</span>
                    ) : (
                      <span className="text-[10px] text-muted-foreground">{row.decidedAt ? dateTime(row.decidedAt as number) : "—"}</span>
                    ),
                },
              ]}
            />
          </div>
          <Panel title="Approval policy">
            <div className="grid gap-2 text-[11px] leading-5 text-muted-foreground sm:grid-cols-2">
              <p>Configured thresholds are read from workspace settings, not hard-coded. A positive invoice threshold requires approval at or above that value before issue.</p>
              <p>Requests are visible only to roles with read access to the underlying module.</p>
              <p>Self-approval is rejected server-side even if a decision is submitted directly through the API.</p>
              <p>Approving an invoice, expense or purchase order updates its status and records the decision in the audit trail.</p>
            </div>
          </Panel>
        </TabsContent>

        <TabsContent value="users" className="mt-3 space-y-3">
          {access.admin ? (
            <div className="border border-border bg-card">
              <DataTable
                rows={(users ?? []).map((u) => ({ ...u }))}
                searchKeys={["name", "email", "role"]}
                emptyTitle="No users"
                emptyDescription="Users appear after they sign in to the workspace."
                columns={[
                  { key: "name", header: "User", render: (row) => <div><p className="font-medium">{row.name as string}</p><p className="text-[10px] text-muted-foreground">{row.email as string ?? "No email"}</p></div> },
                  {
                    key: "role",
                    header: "Role",
                    render: (row) => (
                      <select
                        value={row.role as string}
                        onChange={async (event) => {
                          try {
                            await setRole({ userId: row._id as never, role: event.target.value });
                            toast.success("Role updated");
                          } catch (err) {
                            toast.error(err instanceof Error ? err.message : "Could not update role");
                          }
                        }}
                        className="h-7 rounded border border-input bg-transparent px-1 text-[11px]"
                        aria-label={`Role for ${row.name}`}
                      >
                        {ROLES.map((role) => <option key={role.value} value={role.value}>{role.label}</option>)}
                      </select>
                    ),
                  },
                  { key: "lastSeenAt", header: "Last seen", hideOnMobile: true, render: (row) => row.lastSeenAt ? dateTime(row.lastSeenAt as number) : "Not yet" },
                ]}
              />
            </div>
          ) : (
            <Panel title="Team directory">
              <div className="divide-y divide-border">
                {(directory ?? []).map((person) => (
                  <div key={person._id} className="flex items-center justify-between py-2 text-xs">
                    <span>{person.name}</span>
                    <span className="text-[10px] text-muted-foreground">{person.email}</span>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-[10px] text-muted-foreground">Role assignment requires super-administrator access.</p>
            </Panel>
          )}
          <Panel title="Role model" description="Access is enforced on the server for every query and mutation.">
            <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
              {ROLES.map((role) => (
                <div key={role.value} className="flex items-center justify-between border border-border px-2 py-1.5 text-[10px]">
                  <span>{role.label}</span>
                  <span className="text-muted-foreground">{num((users ?? []).filter((u) => u.role === role.value).length)}</span>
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
                { key: "createdAt", header: "Timestamp", render: (row) => <span className="text-[10px] tabular-nums">{dateTime(row.createdAt as number)}</span> },
                { key: "action", header: "Action", render: (row) => <StatusPill value={row.action as string} /> },
                { key: "entity", header: "Entity" },
                { key: "summary", header: "Summary" },
                { key: "actorName", header: "Actor", hideOnMobile: true, render: (row) => row.actorName as string ?? "System" },
              ]}
            />
          </div>
          <p className="text-[10px] text-muted-foreground">Audit entries are append-only. Ordinary users cannot edit or delete them; export for external review is available.</p>
        </TabsContent>

        <TabsContent value="automations" className="mt-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">Rules run against live dates and statuses. Each execution is deduplicated and logged.</p>
            <Button
              size="sm"
              className="gap-1.5"
              disabled={!access.admin}
              title={access.admin ? undefined : "Administrator access is required"}
              onClick={async () => {
                try {
                  const executed = await runAutomations();
                  toast.success(`Automation run complete · ${executed.length} action${executed.length === 1 ? "" : "s"} executed`);
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Automation run failed");
                }
              }}
            >
              <Play className="size-3.5" /> Run all rules now
            </Button>
          </div>
          <div className="grid gap-2 lg:grid-cols-2">
            {(automations?.rules ?? []).map((rule) => (
              <div key={rule._id as string} className="border border-border bg-card p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold">{rule.name as string}</p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">When {titleCase(rule.trigger as string)} · {rule.condition as string ?? "no additional condition"}</p>
                  </div>
                  <StatusPill value={rule.enabled ? "active" : "paused"} />
                </div>
                <p className="mt-1.5 text-[10px] text-muted-foreground">Action: {titleCase(rule.action as string)}{rule.channel ? ` · ${rule.channel}` : ""}</p>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[9px] text-muted-foreground">{rule.lastRunAt ? `Last run ${dateTime(rule.lastRunAt as number)}` : "Never run"} · {rule.runCount as number} runs</span>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-6 text-[10px]"
                    disabled={!access.admin}
                    onClick={async () => {
                      try {
                        await toggleAutomation({ ruleId: rule._id as never });
                        toast.success(`Rule ${rule.enabled ? "paused" : "enabled"}`);
                      } catch (err) {
                        toast.error(err instanceof Error ? err.message : "Could not toggle rule");
                      }
                    }}
                  >
                    {rule.enabled ? "Pause" : "Enable"}
                  </Button>
                </div>
              </div>
            ))}
            {(automations?.rules ?? []).length === 0 && <p className="text-[10px] text-muted-foreground">No automation rules configured.</p>}
          </div>
          <Panel title="Recent executions" bodyClassName="p-0">
            <div className="divide-y divide-border">
              {(automations?.executions ?? []).map((execution) => (
                <div key={execution._id as string} className="flex items-start gap-2 px-3 py-2 text-[10px]">
                  <StatusPill value={execution.result as string} />
                  <span className="min-w-0 flex-1">{execution.message as string}</span>
                  <span className="text-muted-foreground">{dateTime(execution.createdAt as number)}</span>
                </div>
              ))}
              {(automations?.executions ?? []).length === 0 && <p className="px-3 py-6 text-center text-[10px] text-muted-foreground">No automation executions recorded.</p>}
            </div>
          </Panel>
        </TabsContent>

        <TabsContent value="settings" className="mt-3 space-y-4">
          {!access.admin && (
            <p className="border border-border bg-muted/30 px-3 py-2 text-[10px] text-muted-foreground">
              Workspace settings are read-only for your role. Only a super administrator can change company policy, approval thresholds or stored configuration.
            </p>
          )}
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Company profile" description="Used on generated documents and operational screens.">
              <div className="space-y-3">
                <div className="space-y-1.5"><Label className="text-xs">Company name</Label><Input value={company.name} onChange={(e) => setCompany({ ...company, name: e.target.value })} className="h-9 text-sm" /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5"><Label className="text-xs">Country</Label><Input value={company.country} onChange={(e) => setCompany({ ...company, country: e.target.value })} className="h-9 text-sm" /></div>
                  <div className="space-y-1.5"><Label className="text-xs">Base currency</Label><Input value={company.baseCurrency} onChange={(e) => setCompany({ ...company, baseCurrency: e.target.value })} className="h-9 text-sm" /></div>
                  <div className="space-y-1.5"><Label className="text-xs">Timezone</Label><Input value={company.timezone} onChange={(e) => setCompany({ ...company, timezone: e.target.value })} className="h-9 text-sm" /></div>
                  <div className="space-y-1.5"><Label className="text-xs">Tax label</Label><Input value={company.taxLabel} onChange={(e) => setCompany({ ...company, taxLabel: e.target.value })} className="h-9 text-sm" /></div>
                </div>
                <div className="space-y-1.5"><Label className="text-xs">Default tax rate (%)</Label><Input type="number" value={company.defaultTaxRate} onChange={(e) => setCompany({ ...company, defaultTaxRate: Number(e.target.value) })} className="h-9 text-sm" /></div>
                <Button size="sm" disabled={settingsSaving || !access.admin} onClick={() => saveSettings("company", company)}>Save company profile</Button>
              </div>
            </Panel>

            <Panel title="Approval thresholds" description="Amounts above these values should require approval. Policy configuration, not statutory thresholds.">
              <div className="space-y-3">
                <div className="space-y-1.5"><Label className="text-xs">Expense approval threshold (KES)</Label><Input type="number" value={thresholds.expense} onChange={(e) => setThresholds({ ...thresholds, expense: Number(e.target.value) })} className="h-9 text-sm" /></div>
                <div className="space-y-1.5"><Label className="text-xs">Purchase order threshold (KES)</Label><Input type="number" value={thresholds.purchaseOrder} onChange={(e) => setThresholds({ ...thresholds, purchaseOrder: Number(e.target.value) })} className="h-9 text-sm" /></div>
                <div className="space-y-1.5"><Label className="text-xs">Invoice approval threshold (KES)</Label><Input type="number" value={thresholds.invoice} onChange={(e) => setThresholds({ ...thresholds, invoice: Number(e.target.value) })} className="h-9 text-sm" /></div>
                <Button size="sm" disabled={settingsSaving || !access.admin} onClick={() => saveSettings("approval_thresholds", thresholds)}>Save thresholds</Button>
                <p className="text-[10px] leading-4 text-muted-foreground">Changing thresholds affects future approval policy. Existing approvals are not retroactively altered.</p>
              </div>
            </Panel>
          </div>

          <Panel title="Stored configuration" description="Every workspace setting currently persisted." bodyClassName="p-0">
            <div className="divide-y divide-border">
              {(settings ?? []).map((setting) => (
                <div key={setting._id as string} className="px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-medium">{setting.key as string}</span>
                    <span className="text-[9px] text-muted-foreground">{dateTime(setting.updatedAt as number)}</span>
                  </div>
                  <pre className="mt-1 overflow-x-auto whitespace-pre-wrap break-words text-[10px] text-muted-foreground">{JSON.stringify(setting.value, null, 0)}</pre>
                </div>
              ))}
            </div>
          </Panel>
        </TabsContent>

        <TabsContent value="demo" className="mt-3 space-y-4">
          <Panel className="border-[#B49A70]/40 bg-[#B49A70]/6" title="Demonstration workspace" description="Separate from live operational data.">
            <div className="space-y-3 text-[11px] leading-5">
              <p>
                This workspace currently contains a clearly labelled demonstration dataset spanning all modules. It exists so the system can be evaluated with realistic relationships. It is not a record of real business transactions.
              </p>
              <p className="text-muted-foreground">
                Resetting deletes all operational records and reseeds the demonstration dataset. Clearing removes everything and places the workspace in live mode — only do this when you are ready to capture real records.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button variant="outline" size="sm" className="gap-1.5" disabled={!access.admin} onClick={() => setDemoAction("reset")}><RefreshCcw className="size-3.5" /> Reset demonstration data</Button>
                <Button variant="destructive" size="sm" className="gap-1.5" disabled={!access.admin} onClick={() => setDemoAction("clear")}><AlertOctagon className="size-3.5" /> Clear and start live</Button>
                {!access.admin && <p className="w-full text-[10px] text-muted-foreground">Only a super administrator can reset or clear the workspace dataset.</p>}
              </div>
            </div>
          </Panel>
          <div className="grid gap-3 lg:grid-cols-2">
            <Panel title="What happens on reset">
              <ul className="space-y-1.5 text-[11px] leading-5 text-muted-foreground">
                <li>· All operational records are deleted, including finance, events and documents.</li>
                <li>· The demonstration dataset is reseeded with today's dates.</li>
                <li>· Users and their roles are preserved.</li>
                <li>· The reset itself is written to the audit trail.</li>
              </ul>
            </Panel>
            <Panel title="What happens on clear">
              <ul className="space-y-1.5 text-[11px] leading-5 text-muted-foreground">
                <li>· All operational records are deleted permanently.</li>
                <li>· Company settings and users are preserved.</li>
                <li>· The workspace moves to live mode and stops reseeding.</li>
                <li>· This action is irreversible.</li>
              </ul>
            </Panel>
          </div>
        </TabsContent>
      </Tabs>

      <SummaryStrip
        items={[
          { label: "Approved requests", value: num((approvals ?? []).filter((a) => a.status === "approved").length) },
          { label: "Rejected requests", value: num((approvals ?? []).filter((a) => a.status === "rejected").length) },
          ...(!approvalsOnly ? [
            { label: "Enabled automations", value: num(automations?.rules.filter((r) => r.enabled).length) },
            { label: "Users", value: num(access.admin ? users?.length : directory?.length) },
            { label: "Workspace mode", value: me?.demoMode ? "Demonstration" : "Live" },
          ] : []),
        ]}
      />

      <Dialog open={Boolean(selectedApproval)} onOpenChange={(open) => !open && setSelectedApproval(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{decision === "approved" ? "Approve request" : "Reject request"}</DialogTitle>
            <DialogDescription>
              {selectedApproval?.title as string} · {selectedApproval?.amount ? KES(Number(selectedApproval.amount)) : "No monetary value"}. This decision is attributed to you and recorded in the audit trail.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label className="text-xs">Reason / note {decision === "rejected" ? "(recommended)" : "(optional)"}</Label>
            <Textarea value={decisionReason} onChange={(e) => setDecisionReason(e.target.value)} rows={3} className="text-sm" placeholder={decision === "approved" ? "Approved within budget." : "Explain what needs to change."} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedApproval(null)}>Cancel</Button>
            <Button
              variant={decision === "rejected" ? "destructive" : "default"}
              disabled={busy}
              onClick={async () => {
                if (!selectedApproval) return;
                setBusy(true);
                try {
                  await decide({ approvalId: selectedApproval._id, decision, reason: decisionReason.trim() || undefined });
                  toast.success(decision === "approved" ? "Request approved" : "Request rejected");
                  setSelectedApproval(null);
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Could not record decision");
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? "Recording…" : decision === "approved" ? "Approve" : "Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(demoAction)} onOpenChange={(open) => !open && setDemoAction(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{demoAction === "clear" ? "Clear the workspace?" : "Reset demonstration data?"}</DialogTitle>
            <DialogDescription>
              {demoAction === "clear"
                ? "This permanently deletes every operational record and moves the workspace into live mode. Users and company settings are kept. It cannot be undone."
                : "This deletes all current operational records and reseeds the demonstration dataset with refreshed dates. Any records you created will also be removed."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDemoAction(null)}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  if (demoAction === "clear") await clearDemo();
                  else await resetDemo();
                  toast.success(demoAction === "clear" ? "Workspace cleared and set to live mode" : "Demonstration data reset");
                  setDemoAction(null);
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Workspace action failed");
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? "Working…" : demoAction === "clear" ? "Clear permanently" : "Reset data"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <p className="flex items-center gap-1.5 text-[10px] text-muted-foreground"><Database className="size-3" /> Configuration is stored in Convex. Environment secrets are managed separately and are never displayed here.</p>
      <p className="flex items-center gap-1.5 text-[10px] text-muted-foreground"><Settings2 className="size-3" /> Policies in this workspace are configurable. Statutory tax and filing thresholds must be maintained against current Kenyan requirements.</p>
    </div>
  );
}
