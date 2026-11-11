import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  DataTable,
  EmptyState,
  MetricTile,
  Panel,
  StatusPill,
} from "@/components/app/primitives";
import { api } from "@/convex/_generated/api";
import { date, dateTime, titleCase } from "@/lib/format";
import { useAction, useMutation, useQuery } from "convex/react";
import {
  Clock,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { toast } from "sonner";

const ROLE_DEFAULT: Record<string, string> = {
  super_admin: "all",
  executive: "all",
  ops_manager: "all",
  finance_manager: "all",
  bd_manager: "all",
  project_manager: "assigned",
  event_producer: "assigned",
  marketing_manager: "all",
  creative: "assigned",
  hr_admin: "all",
  procurement_officer: "all",
  freelancer: "assigned",
  collaborator: "assigned",
  reviewer: "all",
};

export function AccessPanel({ canManage }: { canManage: boolean }) {
  const data = useQuery(api.controls.accessData);
  const mfa = useQuery(api.securityInternal.status);
  const setAccess = useMutation(api.controls.setUserAccess);
  const resetMfa = useMutation(api.controls.resetUserMfa);
  const createDelegation = useMutation(api.controls.createDelegation);
  const endDelegation = useMutation(api.controls.endDelegation);
  const createGrant = useMutation(api.controls.createTemporaryGrant);
  const endGrant = useMutation(api.controls.endTemporaryGrant);
  const createReview = useMutation(api.controls.createAccessReview);
  const decideReview = useMutation(api.controls.decideAccessReviewItem);
  const completeReview = useMutation(api.controls.completeAccessReview);
  const updateSecurity = useMutation(api.controls.updateSecurityPolicy);
  const beginEnrollment = useAction(api.security.beginEnrollment);
  const confirmEnrollment = useAction(api.security.confirmEnrollment);
  const verifyMfa = useAction(api.security.verify);

  const [busy, setBusy] = useState<string | null>(null);
  const [setup, setSetup] = useState<{
    secret: string;
    otpauth: string;
  } | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [enrollmentCode, setEnrollmentCode] = useState("");
  const [verifyCode, setVerifyCode] = useState("");
  const [selectedRun, setSelectedRun] = useState<string | null>(null);
  const [delegatorId, setDelegatorId] = useState("");
  const [delegateId, setDelegateId] = useState("");
  const [delegationEnd, setDelegationEnd] = useState(() => {
    const value = new Date(Date.now() + 7 * 86_400_000);
    return value.toISOString().slice(0, 10);
  });
  const [delegationReason, setDelegationReason] = useState("");
  const [reviewTitle, setReviewTitle] = useState("Quarterly access review");
  const [reviewDue, setReviewDue] = useState(() => {
    const value = new Date(Date.now() + 14 * 86_400_000);
    return value.toISOString().slice(0, 10);
  });
  const [grant, setGrant] = useState(() => ({
    userId: "",
    scope: "project",
    targetId: "",
    recordType: "projects",
    recordId: "",
    reason: "",
    endsAt: new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10),
  }));
  const projects = useQuery(api.records.list, { entity: "projects" });
  const events = useQuery(api.records.list, { entity: "events" });

  useEffect(() => {
    if (!setup?.otpauth) return;
    void QRCode.toDataURL(setup.otpauth, {
      margin: 1,
      width: 220,
      color: { dark: "#103F2F", light: "#FFFFFF" },
    }).then(setQr);
  }, [setup]);

  if (!data || !mfa) {
    return (
      <p className="text-xs text-muted-foreground">Loading access controls…</p>
    );
  }

  const activeUsers = data.users.filter((user) => !user.disabled);
  const run =
    data.runs.find((item) => item._id === selectedRun) ?? data.runs[0] ?? null;
  const runItems = run
    ? data.items.filter((item) => item.runId === run._id)
    : [];
  const pendingReviews = runItems.filter(
    (item) => item.decision === "pending",
  ).length;

  const scopeChange = async (
    user: (typeof data.users)[number],
    scope: string,
    disabled: boolean,
  ) => {
    setBusy(`user:${user._id}`);
    try {
      await setAccess({
        userId: user._id as never,
        accessScope: scope as "all" | "department" | "assigned" | "own",
        disabled,
      });
      toast.success("Access updated");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not update access",
      );
    } finally {
      setBusy(null);
    }
  };

  const startEnrollment = async () => {
    setBusy("mfa-setup");
    try {
      const result = await beginEnrollment({});
      if (result.alreadyEnrolled) {
        toast.success("An authenticator is already enrolled");
        return;
      }
      if (result.secret && result.otpauth) {
        setSetup({ secret: result.secret, otpauth: result.otpauth });
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not start MFA setup",
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Active users"
          value={activeUsers.length}
          detail={`${data.users.length} total accounts`}
          icon={<Users className="size-4" />}
        />
        <MetricTile
          label="Explicit scopes"
          value={data.users.filter((user) => user.accessScope).length}
          detail="People with an access scope override"
          tone="accent"
          icon={<LockKeyhole className="size-4" />}
        />
        <MetricTile
          label="MFA enrolled"
          value={data.users.filter((user) => user.mfaEnrolled).length}
          detail={
            mfa.requireMfaForPrivileged
              ? "Privileged enforcement active"
              : "Policy not enforced"
          }
          tone={mfa.requireMfaForPrivileged ? "positive" : "warning"}
          icon={<ShieldCheck className="size-4" />}
        />
        <MetricTile
          label="Access review"
          value={pendingReviews}
          detail={
            run
              ? `${run.title} · ${runItems.length} accounts`
              : "No review running"
          }
          tone={pendingReviews ? "warning" : "positive"}
          icon={<UserCheck className="size-4" />}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <Panel
          title="Two-factor authentication"
          description="Protect privileged actions with a time-based authenticator code. Enforcement can be enabled after your own authenticator is enrolled."
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-secondary/20 px-3 py-3">
              <div>
                <p className="text-xs font-semibold">
                  {mfa.enrolled
                    ? "Authenticator enrolled"
                    : "No authenticator enrolled"}
                </p>
                <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                  {mfa.activeSession
                    ? `Verified until ${dateTime(mfa.sessionExpiresAt)}`
                    : "A fresh six-digit code is required for protected changes."}
                </p>
              </div>
              <StatusPill
                value={
                  mfa.activeSession
                    ? "active"
                    : mfa.enrolled
                      ? "pending"
                      : "not_required"
                }
                label={
                  mfa.activeSession
                    ? "Session verified"
                    : mfa.enrolled
                      ? "Verification needed"
                      : "Not enrolled"
                }
              />
            </div>

            {!mfa.enrolled && (
              <div className="space-y-3">
                {!setup ? (
                  <Button
                    size="sm"
                    className="gap-1.5"
                    disabled={!canManage || busy !== null}
                    onClick={() => void startEnrollment()}
                  >
                    <KeyRound className="size-3.5" />{" "}
                    {busy === "mfa-setup"
                      ? "Preparing…"
                      : "Set up authenticator"}
                  </Button>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
                    <div className="rounded-xl border border-border bg-white p-2">
                      {qr ? (
                        <img
                          src={qr}
                          alt="Authenticator QR code"
                          className="size-40"
                        />
                      ) : (
                        <div className="size-40 animate-pulse bg-secondary" />
                      )}
                    </div>
                    <div className="space-y-3">
                      <p className="text-[11.5px] leading-5 text-muted-foreground">
                        Scan the QR code with Google Authenticator, 1Password,
                        Authy or another TOTP app. If you cannot scan it, enter
                        this secret manually.
                      </p>
                      <code className="block overflow-x-auto rounded-lg border border-border bg-secondary/40 px-2 py-2 font-mono text-[11px]">
                        {setup.secret}
                      </code>
                      <div className="flex flex-wrap items-end gap-2">
                        <div className="space-y-1.5">
                          <Label className="text-[11.5px]">
                            Six-digit code
                          </Label>
                          <Input
                            value={enrollmentCode}
                            onChange={(event) =>
                              setEnrollmentCode(event.target.value)
                            }
                            inputMode="numeric"
                            maxLength={6}
                            className="h-9 w-32 font-mono tracking-[0.2em]"
                          />
                        </div>
                        <Button
                          size="sm"
                          disabled={
                            !canManage ||
                            enrollmentCode.length !== 6 ||
                            busy !== null
                          }
                          onClick={async () => {
                            setBusy("mfa-confirm");
                            try {
                              await confirmEnrollment({ code: enrollmentCode });
                              toast.success("Authenticator enrolled");
                              setSetup(null);
                              setEnrollmentCode("");
                            } catch (error) {
                              toast.error(
                                error instanceof Error
                                  ? error.message
                                  : "Could not verify code",
                              );
                            } finally {
                              setBusy(null);
                            }
                          }}
                        >
                          {busy === "mfa-confirm" ? "Verifying…" : "Confirm"}
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {mfa.enrolled && !mfa.activeSession && (
              <div className="flex flex-wrap items-end gap-2">
                <div className="space-y-1.5">
                  <Label className="text-[11.5px]">Authenticator code</Label>
                  <Input
                    value={verifyCode}
                    onChange={(event) => setVerifyCode(event.target.value)}
                    inputMode="numeric"
                    maxLength={6}
                    className="h-9 w-32 font-mono tracking-[0.2em]"
                    placeholder="000000"
                  />
                </div>
                <Button
                  size="sm"
                  disabled={verifyCode.length !== 6 || busy !== null}
                  onClick={async () => {
                    setBusy("mfa-verify");
                    try {
                      await verifyMfa({ code: verifyCode });
                      toast.success("Identity verified for 30 minutes");
                      setVerifyCode("");
                    } catch (error) {
                      toast.error(
                        error instanceof Error
                          ? error.message
                          : "Could not verify code",
                      );
                    } finally {
                      setBusy(null);
                    }
                  }}
                >
                  {busy === "mfa-verify" ? "Verifying…" : "Verify"}
                </Button>
              </div>
            )}

            <div className="flex items-start justify-between gap-3 border-t border-border pt-3">
              <div>
                <p className="text-xs font-semibold">
                  Require MFA for privileged actions
                </p>
                <p className="mt-0.5 text-[11.5px] leading-4 text-muted-foreground">
                  Applies to super administrators, executives, finance managers
                  and HR administrators. Enrol your authenticator before
                  switching this on.
                </p>
              </div>
              <Switch
                checked={mfa.requireMfaForPrivileged}
                disabled={!canManage}
                onCheckedChange={async (checked) => {
                  try {
                    await updateSecurity({ requireMfaForPrivileged: checked });
                    toast.success(
                      checked
                        ? "Privileged MFA enforcement enabled"
                        : "MFA enforcement disabled",
                    );
                  } catch (error) {
                    toast.error(
                      error instanceof Error
                        ? error.message
                        : "Could not update policy",
                    );
                  }
                }}
              />
            </div>
          </div>
        </Panel>

        <Panel
          title="Create approval delegation"
          description="Delegate approval authority without sharing an account. Delegations expire automatically."
        >
          <div className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-[11.5px]">Delegator</Label>
                <select
                  value={delegatorId}
                  onChange={(event) => setDelegatorId(event.target.value)}
                  className="h-9 w-full rounded-lg border border-input bg-card px-2 text-xs"
                >
                  <option value="">Select person…</option>
                  {data.users
                    .filter((user) => !user.disabled)
                    .map((user) => (
                      <option key={user._id} value={user._id}>
                        {user.name}
                      </option>
                    ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px]">Delegate</Label>
                <select
                  value={delegateId}
                  onChange={(event) => setDelegateId(event.target.value)}
                  className="h-9 w-full rounded-lg border border-input bg-card px-2 text-xs"
                >
                  <option value="">Select person…</option>
                  {data.users
                    .filter(
                      (user) => !user.disabled && user._id !== delegatorId,
                    )
                    .map((user) => (
                      <option key={user._id} value={user._id}>
                        {user.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px]">Cover ends</Label>
              <Input
                type="date"
                value={delegationEnd}
                onChange={(event) => setDelegationEnd(event.target.value)}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px]">Reason</Label>
              <Textarea
                value={delegationReason}
                onChange={(event) => setDelegationReason(event.target.value)}
                rows={2}
                className="text-xs"
                placeholder="Annual leave, event travel…"
              />
            </div>
            <Button
              size="sm"
              disabled={
                !canManage || !delegatorId || !delegateId || busy !== null
              }
              onClick={async () => {
                setBusy("delegation");
                try {
                  await createDelegation({
                    delegatorId: delegatorId as never,
                    delegateId: delegateId as never,
                    scope: "approvals",
                    reason: delegationReason || undefined,
                    startsAt: Date.now(),
                    endsAt: new Date(`${delegationEnd}T18:00:00`).getTime(),
                  });
                  toast.success("Delegation created");
                  setDelegatorId("");
                  setDelegateId("");
                  setDelegationReason("");
                } catch (error) {
                  toast.error(
                    error instanceof Error
                      ? error.message
                      : "Could not create delegation",
                  );
                } finally {
                  setBusy(null);
                }
              }}
            >
              Create delegation
            </Button>
          </div>
        </Panel>
      </div>

      <Panel
        title="User access register"
        description="Role controls module access. Scope controls which records a person can see and change."
      >
        <div className="overflow-hidden border border-border bg-card">
          <DataTable
            rows={data.users.map((user) => ({ ...user }))}
            searchKeys={[
              "name",
              "email",
              "role",
              "departmentName",
              "accessScope",
            ]}
            emptyTitle="No users"
            emptyDescription="Team members appear after signing in."
            pageSize={10}
            columns={[
              {
                key: "name",
                header: "Person",
                render: (row) => (
                  <div>
                    <p className="font-medium">{row.name as string}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {(row.email as string) ?? "No email"}
                    </p>
                  </div>
                ),
              },
              {
                key: "role",
                header: "Role",
                render: (row) => <StatusPill value={row.role as string} />,
              },
              {
                key: "departmentName",
                header: "Department",
                hideOnMobile: true,
                render: (row) =>
                  (row.departmentName as string) ?? (
                    <span className="text-muted-foreground">Unassigned</span>
                  ),
              },
              {
                key: "accessScope",
                header: "Record scope",
                render: (row) => (
                  <select
                    value={
                      (row.accessScope as string) ??
                      ROLE_DEFAULT[String(row.role)] ??
                      "assigned"
                    }
                    disabled={!canManage || Boolean(row.disabled)}
                    onChange={(event) =>
                      void scopeChange(
                        row as never,
                        event.target.value,
                        Boolean(row.disabled),
                      )
                    }
                    className="h-7 rounded border border-input bg-transparent px-1 text-[11px]"
                  >
                    <option value="all">Company-wide</option>
                    <option value="department">Department only</option>
                    <option value="assigned">Assigned work</option>
                    <option value="own">Own records</option>
                  </select>
                ),
              },
              {
                key: "mfaEnrolled",
                header: "MFA",
                hideOnMobile: true,
                render: (row) => (
                  <StatusPill
                    value={row.mfaEnrolled ? "active" : "pending"}
                    label={row.mfaEnrolled ? "Enrolled" : "Not enrolled"}
                  />
                ),
              },
              {
                key: "accessReviewedAt",
                header: "Last reviewed",
                hideOnMobile: true,
                render: (row) =>
                  row.accessReviewedAt
                    ? date(row.accessReviewedAt as number)
                    : "Never",
              },
              {
                key: "disabled",
                header: "Account",
                render: (row) => (
                  <div className="flex flex-wrap gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-6 text-[11px]"
                      disabled={!canManage || busy !== null}
                      onClick={() =>
                        void scopeChange(
                          row as never,
                          (row.accessScope as string) ??
                            ROLE_DEFAULT[String(row.role)] ??
                            "assigned",
                          !row.disabled,
                        )
                      }
                    >
                      {row.disabled ? "Enable" : "Disable"}
                    </Button>
                    {row.mfaEnrolled ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-6 text-[11px]"
                        disabled={!canManage || busy !== null}
                        onClick={async () => {
                          try {
                            await resetMfa({ userId: row._id as never });
                            toast.success("Authenticator reset");
                          } catch (err) {
                            toast.error(
                              err instanceof Error
                                ? err.message
                                : "Could not reset the authenticator",
                            );
                          }
                        }}
                      >
                        Reset 2FA
                      </Button>
                    ) : null}
                  </div>
                ),
              },
            ]}
          />
        </div>
      </Panel>

      <Panel
        title="Temporary access grants"
        description="Give a named person time-boxed access to a department, project, event or single record without widening their role."
      >
        <div className="grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div className="space-y-2">
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-[11.5px]">Person</Label>
                <select
                  value={grant.userId}
                  onChange={(event) =>
                    setGrant((current) => ({
                      ...current,
                      userId: event.target.value,
                    }))
                  }
                  className="h-9 w-full rounded-lg border border-input bg-card px-2 text-xs"
                >
                  <option value="">Select person…</option>
                  {data.users
                    .filter((user) => !user.disabled)
                    .map((user) => (
                      <option key={user._id} value={user._id}>
                        {user.name}
                      </option>
                    ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px]">Access to</Label>
                <select
                  value={grant.scope}
                  onChange={(event) =>
                    setGrant((current) => ({
                      ...current,
                      scope: event.target.value,
                      targetId: "",
                    }))
                  }
                  className="h-9 w-full rounded-lg border border-input bg-card px-2 text-xs"
                >
                  <option value="project">A project</option>
                  <option value="event">An event</option>
                  <option value="department">A department</option>
                  <option value="record">A single record</option>
                </select>
              </div>
              {grant.scope !== "record" ? (
                <div className="space-y-1.5 sm:col-span-2">
                  <Label className="text-[11.5px]">
                    {titleCase(grant.scope)}
                  </Label>
                  <select
                    value={grant.targetId}
                    onChange={(event) =>
                      setGrant((current) => ({
                        ...current,
                        targetId: event.target.value,
                      }))
                    }
                    className="h-9 w-full rounded-lg border border-input bg-card px-2 text-xs"
                  >
                    <option value="">Select…</option>
                    {grant.scope === "department" &&
                      data.departments.map((department) => (
                        <option key={department._id} value={department._id}>
                          {department.name}
                        </option>
                      ))}
                    {grant.scope === "project" &&
                      (projects ?? []).map((project) => (
                        <option
                          key={String(project._id)}
                          value={String(project._id)}
                        >
                          {String(project.name)}
                        </option>
                      ))}
                    {grant.scope === "event" &&
                      (events ?? []).map((event) => (
                        <option
                          key={String(event._id)}
                          value={String(event._id)}
                        >
                          {String(event.title)}
                        </option>
                      ))}
                  </select>
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <Label className="text-[11.5px]">Record type</Label>
                    <select
                      value={grant.recordType}
                      onChange={(event) =>
                        setGrant((current) => ({
                          ...current,
                          recordType: event.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-input bg-card px-2 text-xs"
                    >
                      {[
                        "projects",
                        "events",
                        "contracts",
                        "invoices",
                        "documents",
                      ].map((type) => (
                        <option key={type} value={type}>
                          {titleCase(type)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[11.5px]">Record ID</Label>
                    <Input
                      value={grant.recordId}
                      onChange={(event) =>
                        setGrant((current) => ({
                          ...current,
                          recordId: event.target.value,
                        }))
                      }
                      className="h-9 font-mono text-[11px]"
                      placeholder="Paste record ID"
                    />
                  </div>
                </>
              )}
              <div className="space-y-1.5">
                <Label className="text-[11.5px]">Access ends</Label>
                <Input
                  type="date"
                  value={grant.endsAt}
                  onChange={(event) =>
                    setGrant((current) => ({
                      ...current,
                      endsAt: event.target.value,
                    }))
                  }
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px]">Reason</Label>
                <Input
                  value={grant.reason}
                  onChange={(event) =>
                    setGrant((current) => ({
                      ...current,
                      reason: event.target.value,
                    }))
                  }
                  className="h-9 text-xs"
                  placeholder="Event cover, audit support…"
                />
              </div>
            </div>
            <Button
              size="sm"
              disabled={
                !canManage ||
                !grant.userId ||
                !grant.endsAt ||
                busy !== null ||
                (grant.scope === "record" ? !grant.recordId : !grant.targetId)
              }
              onClick={async () => {
                setBusy("grant");
                try {
                  await createGrant({
                    userId: grant.userId as never,
                    scope: grant.scope as
                      | "department"
                      | "project"
                      | "event"
                      | "record",
                    targetId:
                      grant.scope === "record" ? undefined : grant.targetId,
                    recordType:
                      grant.scope === "record" ? grant.recordType : undefined,
                    recordId:
                      grant.scope === "record" ? grant.recordId : undefined,
                    reason: grant.reason || undefined,
                    endsAt: new Date(`${grant.endsAt}T18:00:00`).getTime(),
                  });
                  toast.success("Temporary access granted");
                  setGrant((current) => ({
                    ...current,
                    userId: "",
                    targetId: "",
                    recordId: "",
                    reason: "",
                  }));
                } catch (error) {
                  toast.error(
                    error instanceof Error
                      ? error.message
                      : "Could not grant access",
                  );
                } finally {
                  setBusy(null);
                }
              }}
            >
              <Clock className="mr-1 size-3.5" /> Grant temporary access
            </Button>
          </div>
          <div className="divide-y divide-border border border-border">
            {data.grants.map((item) => (
              <div
                key={item._id}
                className="flex flex-wrap items-center gap-2 px-3 py-2.5 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{item.userName}</p>
                  <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                    {titleCase(item.scope)} access · ends {date(item.endsAt)}
                    {item.reason ? ` · ${item.reason}` : ""}
                  </p>
                </div>
                <StatusPill value={item.status} />
                {item.status === "active" && canManage && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 text-[10.5px]"
                    onClick={async () => {
                      try {
                        await endGrant({ id: item._id });
                        toast.success("Temporary access ended");
                      } catch (error) {
                        toast.error(
                          error instanceof Error
                            ? error.message
                            : "Could not end access",
                        );
                      }
                    }}
                  >
                    End
                  </Button>
                )}
              </div>
            ))}
            {data.grants.length === 0 && (
              <p className="px-3 py-8 text-center text-xs text-muted-foreground">
                No temporary grants. Time-boxed access is preferred over
                changing a person’s permanent scope.
              </p>
            )}
          </div>
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title="Approval delegations"
          description="Active and historical cover arrangements."
          bodyClassName="p-0"
        >
          <div className="divide-y divide-border">
            {data.delegations.map((delegation) => (
              <div
                key={delegation._id}
                className="flex flex-wrap items-center gap-2 px-4 py-3 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {delegation.delegatorName}{" "}
                    <span className="font-normal text-muted-foreground">→</span>{" "}
                    {delegation.delegateName}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {date(delegation.startsAt)} to {date(delegation.endsAt)} ·{" "}
                    {delegation.reason || "No reason recorded"}
                  </p>
                </div>
                <StatusPill value={delegation.status} />
                {delegation.status === "active" && canManage && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 text-[11px]"
                    onClick={async () => {
                      try {
                        await endDelegation({ id: delegation._id as never });
                        toast.success("Delegation ended");
                      } catch (error) {
                        toast.error(
                          error instanceof Error
                            ? error.message
                            : "Could not end delegation",
                        );
                      }
                    }}
                  >
                    End
                  </Button>
                )}
              </div>
            ))}
            {data.delegations.length === 0 && (
              <p className="px-4 py-8 text-center text-xs text-muted-foreground">
                No delegations recorded.
              </p>
            )}
          </div>
        </Panel>

        <Panel
          title="Access review"
          description="Snapshot current access, decide who retains it, and preserve a review record."
        >
          <div className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-[1fr_130px_auto] sm:items-end">
              <div className="space-y-1.5">
                <Label className="text-[11.5px]">Review title</Label>
                <Input
                  value={reviewTitle}
                  onChange={(event) => setReviewTitle(event.target.value)}
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px]">Due</Label>
                <Input
                  type="date"
                  value={reviewDue}
                  onChange={(event) => setReviewDue(event.target.value)}
                  className="h-9 text-xs"
                />
              </div>
              <Button
                size="sm"
                disabled={!canManage || !reviewTitle.trim() || busy !== null}
                onClick={async () => {
                  setBusy("review");
                  try {
                    const id = await createReview({
                      title: reviewTitle,
                      dueAt: new Date(`${reviewDue}T18:00:00`).getTime(),
                    });
                    setSelectedRun(id);
                    toast.success("Access review started");
                  } catch (error) {
                    toast.error(
                      error instanceof Error
                        ? error.message
                        : "Could not start review",
                    );
                  } finally {
                    setBusy(null);
                  }
                }}
              >
                Start review
              </Button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {data.runs.map((item) => (
                <button
                  key={item._id}
                  type="button"
                  onClick={() => setSelectedRun(item._id)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                    run?._id === item._id
                      ? "border-[#155F8D]/30 bg-[#155F8D]/10 text-[#155F8D] dark:text-[#8CCFF2]"
                      : "border-border text-muted-foreground hover:border-foreground/20"
                  }`}
                >
                  {item.title} · {item.status}
                </button>
              ))}
            </div>

            {run ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11.5px] text-muted-foreground">
                    {
                      runItems.filter((item) => item.decision !== "pending")
                        .length
                    }{" "}
                    of {runItems.length} accounts decided · due{" "}
                    {date(run.dueAt)}
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-[11px]"
                    disabled={
                      !canManage ||
                      run.status === "completed" ||
                      runItems.some((item) => item.decision === "pending")
                    }
                    onClick={async () => {
                      try {
                        await completeReview({ runId: run._id as never });
                        toast.success("Access review completed");
                      } catch (error) {
                        toast.error(
                          error instanceof Error
                            ? error.message
                            : "Could not complete review",
                        );
                      }
                    }}
                  >
                    Complete review
                  </Button>
                </div>
                <div className="max-h-[340px] divide-y divide-border overflow-y-auto border border-border">
                  {runItems.map((item) => (
                    <div
                      key={item._id}
                      className="flex flex-wrap items-center gap-2 px-3 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium">{item.userName}</p>
                        <p className="text-[10.5px] text-muted-foreground">
                          {titleCase(item.role)} ·{" "}
                          {item.departmentName ?? "No department"} ·{" "}
                          {item.accessScope}
                        </p>
                      </div>
                      <StatusPill value={item.decision} />
                      {item.decision === "pending" &&
                        canManage &&
                        run.status !== "completed" && (
                          <div className="flex gap-1">
                            <Button
                              size="sm"
                              className="h-6 bg-emerald-700 px-2 text-[10.5px] text-white hover:bg-emerald-800"
                              onClick={async () => {
                                try {
                                  await decideReview({
                                    itemId: item._id as never,
                                    decision: "retain",
                                  });
                                  toast.success("Access retained");
                                } catch (error) {
                                  toast.error(
                                    error instanceof Error
                                      ? error.message
                                      : "Could not record decision",
                                  );
                                }
                              }}
                            >
                              Retain
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-6 px-2 text-[10.5px] text-red-700"
                              onClick={async () => {
                                if (
                                  !window.confirm(
                                    `Revoke access for ${item.userName}? Their account will be disabled.`,
                                  )
                                )
                                  return;
                                try {
                                  await decideReview({
                                    itemId: item._id as never,
                                    decision: "revoke",
                                  });
                                  toast.success("Access revoked");
                                } catch (error) {
                                  toast.error(
                                    error instanceof Error
                                      ? error.message
                                      : "Could not revoke access",
                                  );
                                }
                              }}
                            >
                              Revoke
                            </Button>
                          </div>
                        )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <EmptyState
                title="No access review yet"
                description="Start a review to snapshot every active account and make a retain-or-revoke decision."
              />
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}
