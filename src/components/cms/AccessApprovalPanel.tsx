import {
  DataTable,
  MetricTile,
  Panel,
  StatusPill,
} from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { dateTime, num } from "@/lib/format";
import { ROLES } from "@/lib/options";
import { useMutation, useQuery } from "convex/react";
import {
  CheckCircle2,
  Clock3,
  MailPlus,
  ShieldCheck,
  UserCheck,
  UserX,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

type DepartmentOption = { _id: string; code: string; name: string };
type RequestRow = Doc<"accessRequests"> & {
  userExists: boolean;
  accountRole: string | null;
  accountDisabled: boolean;
};
type DialogState =
  | { mode: "invite" }
  | { mode: "approve"; request: RequestRow }
  | { mode: "reject"; request: RequestRow }
  | null;

const SCOPES = [
  { value: "assigned", label: "Assigned records" },
  { value: "own", label: "Own records" },
  { value: "department", label: "Department" },
  { value: "all", label: "Whole workspace" },
];

const APPROVABLE_ROLES = ROLES.filter((role) => role.value !== "pending");

function roleLabel(value?: string | null) {
  return ROLES.find((role) => role.value === value)?.label ?? "Not assigned";
}

function scopeLabel(value?: string | null) {
  return SCOPES.find((scope) => scope.value === value)?.label ?? "Role default";
}

export function AccessApprovalPanel({
  departments,
  canManage,
}: {
  departments: DepartmentOption[];
  canManage: boolean;
}) {
  const requests = useQuery(api.access.listAccessRequests);
  const inviteAccess = useMutation(api.access.inviteAccess);
  const approveAccess = useMutation(api.access.approveAccess);
  const rejectAccess = useMutation(api.access.rejectAccess);
  const resendInvite = useMutation(api.access.resendInvite);
  const revokeInvite = useMutation(api.access.revokeInvite);

  const [dialog, setDialog] = useState<DialogState>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    email: "",
    name: "",
    role: "collaborator",
    accessScope: "assigned",
    departmentId: "",
    note: "",
    reason: "",
  });

  const ordered = [...(requests ?? [])].sort((a, b) => {
    const rank = (status: string) =>
      status === "pending" ? 0 : status === "approved" ? 1 : 2;
    return rank(a.status) - rank(b.status) || b.requestedAt - a.requestedAt;
  });
  const pending = ordered.filter((row) => row.status === "pending");
  const approved = ordered.filter((row) => row.status === "approved");
  const rejected = ordered.filter((row) => row.status === "rejected");

  const openInvite = () => {
    setForm({
      email: "",
      name: "",
      role: "collaborator",
      accessScope: "assigned",
      departmentId: "",
      note: "",
      reason: "",
    });
    setDialog({ mode: "invite" });
  };

  const openApprove = (request: RequestRow) => {
    setForm({
      email: request.email,
      name: request.name ?? "",
      role:
        request.role && request.role !== "pending"
          ? request.role
          : "collaborator",
      accessScope: request.accessScope ?? "assigned",
      departmentId: request.departmentId ?? "",
      note: "",
      reason: "",
    });
    setDialog({ mode: "approve", request });
  };

  const submit = async () => {
    if (!dialog) return;
    setBusy(true);
    try {
      if (dialog.mode === "invite") {
        if (!form.email.trim()) throw new Error("Enter the email address.");
        await inviteAccess({
          email: form.email,
          name: form.name || undefined,
          role: form.role,
          accessScope: form.accessScope,
          departmentId: form.departmentId || undefined,
          note: form.note || undefined,
        });
        toast.success(
          "Access approved and an invite email was queued for the person.",
        );
      } else if (dialog.mode === "approve") {
        await approveAccess({
          requestId: dialog.request._id,
          role: form.role,
          accessScope: form.accessScope,
          departmentId: form.departmentId || undefined,
          note: form.note || undefined,
        });
        toast.success("Access approved and role assigned.");
      } else {
        await rejectAccess({
          requestId: dialog.request._id,
          note: form.reason || undefined,
        });
        toast.success("Access request declined.");
      }
      setDialog(null);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not update access.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <MetricTile
          label="Awaiting approval"
          value={num(pending.length)}
          detail="No sign-in code is sent until approved"
          tone={pending.length ? "warning" : "positive"}
          icon={<Clock3 className="size-4" />}
        />
        <MetricTile
          label="Approved"
          value={num(approved.length)}
          detail="Role and scope assigned before first sign-in"
          tone="positive"
          icon={<UserCheck className="size-4" />}
        />
        <MetricTile
          label="Declined"
          value={num(rejected.length)}
          detail="Requests closed without workspace access"
          icon={<UserX className="size-4" />}
        />
      </div>

      <Panel
        title="Sign-in access approvals"
        description="Every new email address is held here before a login code is issued. Approving a request assigns the role and record scope that account receives."
        actions={
          <Button
            size="sm"
            className="gap-1.5"
            disabled={!canManage}
            onClick={openInvite}
          >
            <MailPlus className="size-3.5" /> Approve an email
          </Button>
        }
        bodyClassName="p-0"
      >
        <DataTable
          rows={ordered.map((row) => ({ ...row }))}
          searchKeys={["email", "name", "status", "role"]}
          emptyTitle="No access requests"
          emptyDescription="When someone requests access, or you pre-approve an email, it appears here for role assignment."
          columns={[
            {
              key: "email",
              header: "Person",
              render: (row) => (
                <div>
                  <p className="font-medium">
                    {(row.name as string) || (row.email as string)}
                  </p>
                  <p className="text-[11.5px] text-muted-foreground">
                    {row.email as string}
                  </p>
                  <p className="mt-0.5 text-[10px] uppercase tracking-wide text-muted-foreground/75">
                    {row.userExists ? "Account created" : "No account yet"}
                  </p>
                </div>
              ),
            },
            {
              key: "status",
              header: "Status",
              render: (row) => (
                <StatusPill value={row.status as string} />
              ),
            },
            {
              key: "role",
              header: "Role",
              hideOnMobile: true,
              render: (row) =>
                row.role ? (
                  <span className="text-[11.5px]">
                    {roleLabel(row.role as string)}
                  </span>
                ) : (
                  <span className="text-[11px] text-muted-foreground">
                    Assign on approval
                  </span>
                ),
            },
            {
              key: "accessScope",
              header: "Scope",
              hideOnMobile: true,
              render: (row) =>
                row.accessScope ? (
                  <span className="text-[11.5px]">
                    {scopeLabel(row.accessScope as string)}
                  </span>
                ) : (
                  <span className="text-[11px] text-muted-foreground">—</span>
                ),
            },
            {
              key: "requestedAt",
              header: "Requested",
              hideOnMobile: true,
              render: (row) => (
                <div>
                  <p>{dateTime(row.requestedAt as number)}</p>
                  {row.status === "approved" && row.expiresAt ? (
                    <p className="text-[10px] text-muted-foreground">
                      {row.expiresAt < Date.now()
                        ? "Invite expired"
                        : `Expires ${dateTime(row.expiresAt)}`}
                    </p>
                  ) : null}
                </div>
              ),
            },
            {
              key: "action",
              header: "Action",
              render: (row) =>
                row.status === "pending" ? (
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      className="h-6 bg-emerald-700 text-[11.5px] text-white hover:bg-emerald-800"
                      disabled={!canManage}
                      onClick={() => openApprove(row as RequestRow)}
                    >
                      Review
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-6 text-[11.5px] text-red-700"
                      disabled={!canManage}
                      onClick={() => {
                        setForm((current) => ({
                          ...current,
                          reason: "",
                        }));
                        setDialog({
                          mode: "reject",
                          request: row as RequestRow,
                        });
                      }}
                    >
                      Decline
                    </Button>
                  </div>
                ) : row.status === "approved" ? (
                  <div className="flex flex-wrap gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-6 text-[11px]"
                      disabled={!canManage}
                      onClick={async () => {
                        try {
                          await resendInvite({ requestId: row._id as never });
                          toast.success("Invite email sent again");
                        } catch (error) {
                          toast.error(
                            error instanceof Error
                              ? error.message
                              : "Could not resend the invite",
                          );
                        }
                      }}
                    >
                      Resend
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-6 text-[11px] text-red-700"
                      disabled={!canManage}
                      onClick={async () => {
                        try {
                          await revokeInvite({ requestId: row._id as never });
                          toast.success("Invitation withdrawn");
                        } catch (error) {
                          toast.error(
                            error instanceof Error
                              ? error.message
                              : "Could not withdraw the invite",
                          );
                        }
                      }}
                    >
                      Withdraw
                    </Button>
                  </div>
                ) : (
                  <span className="text-[11px] text-muted-foreground">
                    {row.reviewedAt
                      ? `Reviewed ${dateTime(row.reviewedAt as number)}`
                      : "—"}
                  </span>
                ),
            },
          ]}
        />
      </Panel>

      <div className="grid gap-2 text-[11px] leading-5 text-muted-foreground sm:grid-cols-3">
        <p className="rounded-xl border border-border bg-card px-3 py-2">
          <ShieldCheck className="mr-1.5 inline size-3.5 text-[#0B6B4F]" />
          A login code is withheld until the address is approved or already has
          an active role.
        </p>
        <p className="rounded-xl border border-border bg-card px-3 py-2">
          <CheckCircle2 className="mr-1.5 inline size-3.5 text-[#0B6B4F]" />
          Approval writes the role and scope to the account before the first
          session opens.
        </p>
        <p className="rounded-xl border border-border bg-card px-3 py-2">
          <Clock3 className="mr-1.5 inline size-3.5 text-[#155F8D]" />
          Every approval, decline and request is attributed in the audit trail.
        </p>
      </div>

      <Dialog
        open={Boolean(dialog)}
        onOpenChange={(open) => !open && setDialog(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {dialog?.mode === "invite"
                ? "Approve an email"
                : dialog?.mode === "reject"
                  ? "Decline access"
                  : "Review access request"}
            </DialogTitle>
            <DialogDescription>
              {dialog?.mode === "invite"
                ? "Pre-approve an email address, assign the role and scope it will receive, and send the invite email."
                : dialog?.mode === "reject"
                  ? `Close the request from ${dialog.request.email} without granting workspace access.`
                  : `Assign the role and record scope for ${dialog?.request.email ?? "this request"}.`}
            </DialogDescription>
          </DialogHeader>

          {dialog?.mode === "reject" ? (
            <div className="space-y-1.5">
              <Label className="text-xs">Reason (optional)</Label>
              <Textarea
                rows={3}
                value={form.reason}
                onChange={(event) =>
                  setForm({ ...form, reason: event.target.value })
                }
                placeholder="Explain why access is being declined."
                className="text-sm"
              />
            </div>
          ) : (
            <div className="space-y-3">
              {dialog?.mode === "invite" && (
                <>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Email address</Label>
                    <Input
                      type="email"
                      value={form.email}
                      onChange={(event) =>
                        setForm({ ...form, email: event.target.value })
                      }
                      placeholder="person@company.com"
                      className="h-9 text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Full name (optional)</Label>
                    <Input
                      value={form.name}
                      onChange={(event) =>
                        setForm({ ...form, name: event.target.value })
                      }
                      placeholder="Their name"
                      className="h-9 text-sm"
                    />
                  </div>
                </>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs">Role</Label>
                  <Select
                    value={form.role}
                    onValueChange={(value) =>
                      setForm({ ...form, role: value })
                    }
                  >
                    <SelectTrigger className="h-9 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {APPROVABLE_ROLES.map((role) => (
                        <SelectItem key={role.value} value={role.value}>
                          {role.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Record scope</Label>
                  <Select
                    value={form.accessScope}
                    onValueChange={(value) =>
                      setForm({ ...form, accessScope: value })
                    }
                  >
                    <SelectTrigger className="h-9 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SCOPES.map((scope) => (
                        <SelectItem key={scope.value} value={scope.value}>
                          {scope.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Department (optional)</Label>
                <Select
                  value={form.departmentId || "unassigned"}
                  onValueChange={(value) =>
                    setForm({
                      ...form,
                      departmentId: value === "unassigned" ? "" : value,
                    })
                  }
                >
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unassigned">Unassigned</SelectItem>
                    {departments.map((department) => (
                      <SelectItem key={department._id} value={department._id}>
                        {department.code} · {department.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Note (optional)</Label>
                <Textarea
                  rows={2}
                  value={form.note}
                  onChange={(event) =>
                    setForm({ ...form, note: event.target.value })
                  }
                  placeholder="Why this access is appropriate."
                  className="text-sm"
                />
              </div>

              <p className="rounded-xl border border-border bg-muted/30 px-3 py-2 text-[11px] leading-4 text-muted-foreground">
                {form.accessScope === "all"
                  ? "This grants access across the whole workspace."
                  : form.accessScope === "department"
                    ? "This limits the account to records in its department."
                    : form.accessScope === "assigned"
                      ? "This limits the account to records assigned to it."
                      : "This limits the account to records it owns."}
              </p>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(null)}>
              Cancel
            </Button>
            <Button
              variant={dialog?.mode === "reject" ? "destructive" : "default"}
              disabled={busy || (dialog?.mode === "invite" && !form.email.trim())}
              onClick={() => void submit()}
            >
              {busy
                ? "Saving…"
                : dialog?.mode === "reject"
                  ? "Decline access"
                  : dialog?.mode === "invite"
                    ? "Approve email"
                    : "Approve and assign"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
