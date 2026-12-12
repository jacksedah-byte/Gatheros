import { Button } from "@/components/ui/button";
import { MailPlus, RotateCcw, ShieldCheck, UserCheck, UserX } from "lucide-react";
import { useMutation } from "convex/react";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import { ROLES } from "@/lib/options";
import { date, dateTime, titleCase } from "@/lib/format";
import { cn } from "@/lib/utils";

export type InviteRow = {
  _id: string;
  email: string;
  name?: string | null;
  status: string;
  role?: string | null;
  accessScope?: string | null;
  requestedAt?: number | null;
  reviewedAt?: number | null;
  expiresAt?: number | null;
  note?: string | null;
  userExists: boolean;
  accountRole: string | null;
  accountDisabled: boolean;
};

const STATUS_STYLE: Record<string, string> = {
  pending: "border-amber-600/25 bg-amber-500/10 text-amber-900 dark:text-amber-300",
  approved: "border-emerald-600/25 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
  rejected: "border-red-600/25 bg-red-500/10 text-red-800 dark:text-red-300",
  revoked: "border-border bg-secondary/60 text-muted-foreground",
};

function statusStyle(status: string) {
  return STATUS_STYLE[status] ?? "border-border bg-secondary/60 text-foreground/75";
}

function roleLabel(value: string | null | undefined) {
  if (!value) return "—";
  return ROLES.find((role) => role.value === value)?.label ?? titleCase(value);
}

export function InvitesTab({
  requests,
  departments,
  onInvite,
}: {
  requests: InviteRow[] | undefined;
  departments: Array<{ _id: string; label: string }>;
  onInvite: () => void;
}) {
  const approve = useMutation(api.access.approveAccess);
  const reject = useMutation(api.access.rejectAccess);
  const resend = useMutation(api.access.resendInvite);
  const revoke = useMutation(api.access.revokeInvite);
  const [drafts, setDrafts] = useState<
    Record<string, { role: string; accessScope: string; departmentId: string }>
  >({});
  const [busy, setBusy] = useState<string | null>(null);

  const draftFor = (row: InviteRow) =>
    drafts[row._id] ?? {
      role: row.role ?? "collaborator",
      accessScope: row.accessScope ?? "assigned",
      departmentId: "",
    };

  const update = (id: string, patch: Partial<{ role: string; accessScope: string; departmentId: string }>) =>
    setDrafts((current) => ({
      ...current,
      [id]: { ...(current[id] ?? { role: "", accessScope: "", departmentId: "" }), ...patch },
    }));

  const run = async (id: string, label: string, work: () => Promise<unknown>) => {
    setBusy(id);
    try {
      await work();
      toast.success(label);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "That action did not go through.");
    } finally {
      setBusy(null);
    }
  };

  const rows = requests ?? [];
  const pending = rows.filter((row) => row.status === "pending");
  const approved = rows.filter((row) => row.status === "approved");

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-2xl border border-border/80 bg-card panel-shadow">
        <div className="flex flex-col gap-3 border-b border-border/70 bg-gradient-to-r from-secondary/35 via-card to-card px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-[14px] font-semibold tracking-[-0.01em]">
              Invite people to the team
            </h2>
            <p className="mt-1 text-[12px] leading-5 text-muted-foreground">
              Add one address or many. GatherOS approves the address, sets the role and emails
              the person a sign-in link.
            </p>
          </div>
          <Button size="sm" className="h-8 gap-1.5 text-[11.5px]" onClick={onInvite}>
            <MailPlus className="size-3.5" /> Invite someone
          </Button>
        </div>
        <div className="px-4 py-3 text-[11.5px] leading-5 text-muted-foreground">
          A person signs in at the workspace address with a one-time code. Set the accepted email
          domains under <span className="font-semibold text-foreground">Workspace settings</span>.
        </div>
      </section>

      <div className="grid gap-2 sm:grid-cols-3">
        {[
          { label: "Waiting for a decision", value: pending.length },
          { label: "Invited and approved", value: approved.length },
          { label: "Declined or withdrawn", value: rows.length - pending.length - approved.length },
        ].map((item) => (
          <div
            key={item.label}
            className="flex items-center justify-between rounded-2xl border border-border/80 bg-card px-4 py-3 panel-shadow"
          >
            <span className="text-[11.5px] text-muted-foreground">{item.label}</span>
            <span className="font-display text-lg font-semibold tabular-nums">{item.value}</span>
          </div>
        ))}
      </div>

      <section className="overflow-hidden rounded-2xl border border-border/80 bg-card panel-shadow">
        {rows.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <p className="text-[13px] font-semibold">No invitations yet</p>
            <p className="mt-1 text-[11.5px] text-muted-foreground">
              Press “Invite someone” to add the first person to the team.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border/70">
            {rows.map((row) => {
              const draft = draftFor(row);
              const working = busy === row._id;
              return (
                <li key={row._id} className="px-4 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-semibold">
                        {row.name?.trim() || row.email}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">{row.email}</p>
                      <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                        {row.status === "approved"
                          ? `Approved as ${roleLabel(row.role)} · ${titleCase(row.accessScope ?? "assigned")} scope${
                              row.expiresAt ? ` · invite ends ${date(row.expiresAt)}` : ""
                            }`
                          : row.status === "pending"
                            ? `Asked ${row.requestedAt ? dateTime(row.requestedAt) : "recently"}`
                            : row.reviewedAt
                              ? `Reviewed ${dateTime(row.reviewedAt)}`
                              : "No date"}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "inline-flex shrink-0 items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold",
                        statusStyle(row.status),
                      )}
                    >
                      {titleCase(row.status)}
                    </span>
                  </div>

                  {row.status === "pending" && (
                    <div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto]">
                      <select
                        value={draft.role}
                        onChange={(event) => update(row._id, { role: event.target.value })}
                        className="h-8 w-full rounded-lg border border-input bg-card px-2 text-[11.5px]"
                        aria-label="Role for this invite"
                      >
                        {ROLES.filter((role) => role.value !== "pending").map((role) => (
                          <option key={role.value} value={role.value}>
                            {role.label}
                          </option>
                        ))}
                      </select>
                      <select
                        value={draft.accessScope}
                        onChange={(event) => update(row._id, { accessScope: event.target.value })}
                        className="h-8 w-full rounded-lg border border-input bg-card px-2 text-[11.5px]"
                        aria-label="Record scope for this invite"
                      >
                        <option value="assigned">Assigned records</option>
                        <option value="own">Own records</option>
                        <option value="department">Department</option>
                        <option value="all">Whole workspace</option>
                      </select>
                      <Button
                        size="sm"
                        className="h-8 gap-1 text-[11.5px]"
                        disabled={working}
                        onClick={() =>
                          run(row._id, `${row.email} approved`, () =>
                            approve({
                              requestId: row._id as never,
                              role: draft.role,
                              accessScope: draft.accessScope,
                              departmentId: draft.departmentId || undefined,
                            }),
                          )
                        }
                      >
                        <UserCheck className="size-3.5" /> Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 gap-1 text-[11.5px] text-red-700"
                        disabled={working}
                        onClick={() =>
                          run(row._id, `${row.email} declined`, () =>
                            reject({ requestId: row._id as never }),
                          )
                        }
                      >
                        <UserX className="size-3.5" /> Decline
                      </Button>
                      {draft.accessScope === "department" && departments.length > 0 && (
                        <select
                          value={draft.departmentId}
                          onChange={(event) =>
                            update(row._id, { departmentId: event.target.value })
                          }
                          className="h-8 w-full rounded-lg border border-input bg-card px-2 text-[11.5px] sm:col-span-2"
                          aria-label="Department for this invite"
                        >
                          <option value="">Choose a department</option>
                          {departments.map((department) => (
                            <option key={department._id} value={department._id}>
                              {department.label}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}

                  {row.status === "approved" && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 gap-1 text-[11px]"
                        disabled={working}
                        onClick={() =>
                          run(row._id, `Invite email sent again to ${row.email}`, () =>
                            resend({ requestId: row._id as never }),
                          )
                        }
                      >
                        <RotateCcw className="size-3" /> Send again
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 gap-1 text-[11px] text-red-700"
                        disabled={working}
                        onClick={() =>
                          run(row._id, `Invitation for ${row.email} withdrawn`, () =>
                            revoke({ requestId: row._id as never }),
                          )
                        }
                      >
                        <UserX className="size-3" /> Withdraw
                      </Button>
                      {row.accountDisabled && (
                        <span className="inline-flex items-center gap-1 text-[10.5px] text-amber-700">
                          <ShieldCheck className="size-3" /> Account closed
                        </span>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
