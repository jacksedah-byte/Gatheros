import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  DataTable,
  MetricTile,
  Panel,
  StatusPill,
} from "@/components/app/primitives";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { dateTime, KES, titleCase } from "@/lib/format";
import { useMutation, useQuery } from "convex/react";
import { GitBranch, Plus, ShieldCheck, Trash2, Workflow } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

type DraftStep = {
  label: string;
  approverRole: string;
  approverId: string;
  slaHours: string;
};
type Draft = {
  id?: Doc<"approvalPolicies">["_id"];
  name: string;
  recordType: string;
  description: string;
  minAmount: string;
  maxAmount: string;
  department: string;
  active: boolean;
  priority: string;
  steps: DraftStep[];
};

const EMPTY: Draft = {
  name: "",
  recordType: "invoices",
  description: "",
  minAmount: "",
  maxAmount: "",
  department: "",
  active: true,
  priority: "0",
  steps: [
    {
      label: "Finance review",
      approverRole: "finance_manager",
      approverId: "",
      slaHours: "24",
    },
  ],
};

const ROLE_OPTIONS = [
  "super_admin",
  "executive",
  "ops_manager",
  "finance_manager",
  "bd_manager",
  "project_manager",
  "event_producer",
  "marketing_manager",
  "hr_admin",
  "procurement_officer",
];

export function WorkflowPanel({ canManage }: { canManage: boolean }) {
  const data = useQuery(api.controls.workflowsData);
  const directory = useQuery(api.admin.directory);
  const save = useMutation(api.controls.saveApprovalPolicy);
  const toggle = useMutation(api.controls.toggleApprovalPolicy);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [busy, setBusy] = useState(false);

  if (!data)
    return (
      <p className="text-xs text-muted-foreground">
        Loading approval policies…
      </p>
    );

  const update = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const updateStep = (index: number, key: keyof DraftStep, value: string) =>
    setDraft((current) => ({
      ...current,
      steps: current.steps.map((step, stepIndex) =>
        stepIndex === index ? { ...step, [key]: value } : step,
      ),
    }));

  const edit = (policy: Doc<"approvalPolicies">) => {
    setDraft({
      id: policy._id,
      name: policy.name,
      recordType: policy.recordType,
      description: policy.description ?? "",
      minAmount: policy.minAmount === undefined ? "" : String(policy.minAmount),
      maxAmount: policy.maxAmount === undefined ? "" : String(policy.maxAmount),
      department: policy.department ?? "",
      active: policy.active,
      priority: String(policy.priority),
      steps: policy.steps.map((step) => ({
        label: step.label,
        approverRole: step.approverRole ?? "",
        approverId: step.approverId ?? "",
        slaHours: String(step.slaHours),
      })),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const submit = async () => {
    setBusy(true);
    try {
      await save({
        id: draft.id,
        name: draft.name,
        recordType: draft.recordType,
        description: draft.description || undefined,
        minAmount: draft.minAmount ? Number(draft.minAmount) : undefined,
        maxAmount: draft.maxAmount ? Number(draft.maxAmount) : undefined,
        department: draft.department || undefined,
        active: draft.active,
        priority: Number(draft.priority || 0),
        steps: draft.steps.map((step) => ({
          label: step.label,
          approverRole: step.approverId
            ? undefined
            : step.approverRole || undefined,
          approverId: step.approverId || undefined,
          slaHours: Number(step.slaHours || 24),
        })),
      });
      toast.success(
        draft.id ? "Approval policy updated" : "Approval policy created",
      );
      setDraft(EMPTY);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not save approval policy",
      );
    } finally {
      setBusy(false);
    }
  };

  const pending = data.approvals.filter(
    (approval) => approval.status === "pending",
  );

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Active policies"
          value={data.policies.filter((policy) => policy.active).length}
          detail="Amount and department aware"
          icon={<Workflow className="size-4" />}
        />
        <MetricTile
          label="Pending approvals"
          value={pending.length}
          detail={`${data.approvals.filter((approval) => approval.status === "approved").length} approved to date`}
          tone={pending.length ? "warning" : "positive"}
          icon={<ShieldCheck className="size-4" />}
        />
        <MetricTile
          label="Multi-step policies"
          value={
            data.policies.filter((policy) => policy.steps.length > 1).length
          }
          detail="Sequential approval paths"
          tone="accent"
          icon={<GitBranch className="size-4" />}
        />
        <MetricTile
          label="Step decisions"
          value={data.decisions.length}
          detail="Attributed approval history"
          icon={<GitBranch className="size-4" />}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
        <Panel
          title={draft.id ? "Edit approval policy" : "New approval policy"}
          description="Policies are matched by record type, amount band and department. The highest-priority matching policy wins."
          actions={
            draft.id ? (
              <Button
                size="sm"
                variant="ghost"
                className="h-7 text-[11px]"
                onClick={() => setDraft(EMPTY)}
              >
                New policy
              </Button>
            ) : undefined
          }
        >
          <div className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-[11.5px]">Policy name</Label>
                <Input
                  value={draft.name}
                  onChange={(event) => update("name", event.target.value)}
                  className="h-9 text-xs"
                  placeholder="Finance approval above KES 250,000"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px]">Record type</Label>
                <select
                  value={draft.recordType}
                  onChange={(event) => update("recordType", event.target.value)}
                  className="h-9 w-full rounded-lg border border-input bg-card px-2 text-xs"
                >
                  {data.recordTypes.map((type) => (
                    <option key={type} value={type}>
                      {titleCase(type)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px]">Priority</Label>
                <Input
                  type="number"
                  value={draft.priority}
                  onChange={(event) => update("priority", event.target.value)}
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px]">Minimum amount (KES)</Label>
                <Input
                  type="number"
                  value={draft.minAmount}
                  onChange={(event) => update("minAmount", event.target.value)}
                  className="h-9 text-xs"
                  placeholder="0"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px]">Maximum amount (KES)</Label>
                <Input
                  type="number"
                  value={draft.maxAmount}
                  onChange={(event) => update("maxAmount", event.target.value)}
                  className="h-9 text-xs"
                  placeholder="No limit"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px]">Department</Label>
                <select
                  value={draft.department}
                  onChange={(event) => update("department", event.target.value)}
                  className="h-9 w-full rounded-lg border border-input bg-card px-2 text-xs"
                >
                  <option value="">All departments</option>
                  {data.departments.map((department) => (
                    <option key={department._id} value={department.name}>
                      {department.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2 pt-5">
                <input
                  id="policy-active"
                  type="checkbox"
                  checked={draft.active}
                  onChange={(event) => update("active", event.target.checked)}
                />
                <Label htmlFor="policy-active" className="text-[11.5px]">
                  Active
                </Label>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-[11.5px]">Description</Label>
                <Textarea
                  value={draft.description}
                  onChange={(event) =>
                    update("description", event.target.value)
                  }
                  rows={2}
                  className="text-xs"
                  placeholder="What this policy controls."
                />
              </div>
            </div>

            <div className="space-y-2 border-t border-border pt-3">
              <div className="flex items-center justify-between">
                <p className="text-[11.5px] font-semibold">Approval steps</p>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 gap-1 text-[11px]"
                  onClick={() =>
                    setDraft((current) => ({
                      ...current,
                      steps: [
                        ...current.steps,
                        {
                          label: "Approval",
                          approverRole: "executive",
                          approverId: "",
                          slaHours: "24",
                        },
                      ],
                    }))
                  }
                >
                  <Plus className="size-3" /> Add step
                </Button>
              </div>
              {draft.steps.map((step, index) => (
                <div
                  key={`${index}-${step.label}`}
                  className="grid gap-2 rounded-lg border border-border bg-secondary/20 p-2 sm:grid-cols-[1fr_130px_100px_auto]"
                >
                  <div className="space-y-1">
                    <Label className="text-[10.5px]">
                      Step {index + 1} label
                    </Label>
                    <Input
                      value={step.label}
                      onChange={(event) =>
                        updateStep(index, "label", event.target.value)
                      }
                      className="h-8 text-[11px]"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[10.5px]">Approver</Label>
                    <select
                      value={step.approverId || step.approverRole}
                      onChange={(event) => {
                        const value = event.target.value;
                        const isRole = ROLE_OPTIONS.includes(value);
                        setDraft((current) => ({
                          ...current,
                          steps: current.steps.map((item, itemIndex) =>
                            itemIndex === index
                              ? {
                                  ...item,
                                  approverRole: isRole ? value : "",
                                  approverId: isRole ? "" : value,
                                }
                              : item,
                          ),
                        }));
                      }}
                      className="h-8 w-full rounded border border-input bg-card px-1 text-[10.5px]"
                    >
                      <optgroup label="Role">
                        {ROLE_OPTIONS.map((role) => (
                          <option key={role} value={role}>
                            {titleCase(role)}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Named person">
                        {(directory ?? []).map((person) => (
                          <option key={person._id} value={person._id}>
                            {person.name}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[10.5px]">SLA hours</Label>
                    <Input
                      type="number"
                      value={step.slaHours}
                      onChange={(event) =>
                        updateStep(index, "slaHours", event.target.value)
                      }
                      className="h-8 text-[11px]"
                    />
                  </div>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    className="mt-4 text-muted-foreground hover:text-destructive"
                    disabled={draft.steps.length === 1}
                    onClick={() =>
                      setDraft((current) => ({
                        ...current,
                        steps: current.steps.filter(
                          (_, itemIndex) => itemIndex !== index,
                        ),
                      }))
                    }
                    aria-label="Remove step"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              ))}
            </div>

            <Button
              size="sm"
              disabled={!canManage || busy || !draft.name.trim()}
              onClick={() => void submit()}
            >
              {busy ? "Saving…" : draft.id ? "Save policy" : "Create policy"}
            </Button>
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel
            title="Configured policies"
            description="Every commitment follows the first matching, highest-priority policy. No match falls back to the default approver for the record type."
            bodyClassName="p-0"
          >
            <div className="divide-y divide-border">
              {data.policies.map((policy) => (
                <button
                  key={policy._id}
                  type="button"
                  onClick={() => edit(policy)}
                  className="block w-full px-4 py-3 text-left transition hover:bg-secondary/30"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold">{policy.name}</p>
                      <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                        {titleCase(policy.recordType)} ·{" "}
                        {policy.minAmount
                          ? `from ${KES(policy.minAmount)}`
                          : "any amount"}
                        {policy.maxAmount ? ` to ${KES(policy.maxAmount)}` : ""}{" "}
                        · {policy.department ?? "all departments"} · priority{" "}
                        {policy.priority}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusPill value={policy.active ? "active" : "paused"} />
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 text-[10.5px]"
                        disabled={!canManage}
                        onClick={async (event) => {
                          event.stopPropagation();
                          try {
                            await toggle({ id: policy._id });
                            toast.success(
                              policy.active
                                ? "Policy paused"
                                : "Policy enabled",
                            );
                          } catch (error) {
                            toast.error(
                              error instanceof Error
                                ? error.message
                                : "Could not toggle policy",
                            );
                          }
                        }}
                      >
                        {policy.active ? "Pause" : "Enable"}
                      </Button>
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {policy.steps.map((step, index) => (
                      <span
                        key={`${step.label}-${index}`}
                        className="rounded-full border border-border bg-card px-2 py-0.5 text-[10px] text-muted-foreground"
                      >
                        {index + 1}. {step.label} ·{" "}
                        {step.approverId
                          ? "named"
                          : titleCase(step.approverRole)}{" "}
                        · {step.slaHours}h
                      </span>
                    ))}
                  </div>
                </button>
              ))}
              {data.policies.length === 0 && (
                <p className="px-4 py-8 text-center text-xs text-muted-foreground">
                  No policies yet. Requests use the default one-step approval
                  path.
                </p>
              )}
            </div>
          </Panel>

          <Panel
            title="Recent approval steps"
            description="Each step is attributed and preserved."
            bodyClassName="p-0"
          >
            <div className="max-h-[260px] divide-y divide-border overflow-y-auto">
              {data.decisions.slice(0, 12).map((decision) => (
                <div
                  key={decision._id}
                  className="flex items-center gap-2 px-4 py-2.5 text-[11px]"
                >
                  <StatusPill value={decision.decision} />
                  <span className="min-w-0 flex-1 truncate">
                    {decision.stepLabel} · {decision.decidedByName}
                  </span>
                  <span className="text-muted-foreground">
                    {dateTime(decision.createdAt)}
                  </span>
                </div>
              ))}
              {data.decisions.length === 0 && (
                <p className="px-4 py-8 text-center text-xs text-muted-foreground">
                  No approval decisions recorded yet.
                </p>
              )}
            </div>
          </Panel>
        </div>
      </div>

      <Panel
        title="Approval queue"
        description="Live approval state including current step and policy."
        bodyClassName="p-0"
      >
        <DataTable
          rows={data.approvals.map((approval) => ({ ...approval }))}
          searchKeys={["title", "recordType", "status", "policyName"]}
          pageSize={10}
          emptyTitle="No approvals"
          emptyDescription="Approval requests will appear here as records enter the workflow."
          columns={[
            {
              key: "title",
              header: "Request",
              render: (row) => (
                <div>
                  <p className="font-medium">{row.title as string}</p>
                  <p className="text-[10.5px] text-muted-foreground">
                    {titleCase(row.recordType as string)} ·{" "}
                    {(row.policyName as string) ?? "Default path"}
                  </p>
                </div>
              ),
            },
            {
              key: "amount",
              header: "Value",
              align: "right",
              render: (row) => (row.amount ? KES(Number(row.amount)) : "—"),
            },
            {
              key: "currentStep",
              header: "Step",
              render: (row) => {
                const steps = (row.steps ?? []) as {
                  label: string;
                  status: string;
                }[];
                const index = Number(row.currentStep ?? 0);
                return (
                  <span className="text-[11px]">
                    {steps.length
                      ? `${index + 1}/${steps.length} · ${steps[index]?.label ?? "Approval"}`
                      : "Single step"}
                  </span>
                );
              },
            },
            {
              key: "status",
              header: "Status",
              render: (row) => <StatusPill value={row.status as string} />,
            },
            {
              key: "createdAt",
              header: "Raised",
              hideOnMobile: true,
              render: (row) => dateTime(row.createdAt as number),
            },
          ]}
        />
      </Panel>
    </div>
  );
}
