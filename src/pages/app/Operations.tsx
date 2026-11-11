import {
  MetricTile,
  PageHeader,
  Panel,
  StatusPill,
  SummaryStrip,
} from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/convex/_generated/api";
import { dateTime, downloadCsv, num, titleCase } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useAction, useMutation, useQuery } from "convex/react";
import {
  AlertTriangle,
  ArrowUpRight,
  Archive,
  CheckCircle2,
  CircleAlert,
  CloudDownload,
  DatabaseBackup,
  Download,
  Gauge,
  HardDrive,
  History,
  Inbox,
  KeyRound,
  Mail,
  MessageSquare,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { toast } from "sonner";

type OperationsTab =
  | "readiness"
  | "delivery"
  | "backups"
  | "errors"
  | "reconciliation";

export default function Operations() {
  const [tab, setTab] = useState<OperationsTab>("readiness");
  const [busy, setBusy] = useState<string | null>(null);
  const [snapshotLabel, setSnapshotLabel] = useState("");

  const overview = useQuery(api.operations.overview);
  const retention = useQuery(api.operations.retentionPreview);
  const reconciliation = useQuery(api.operations.reconciliation);
  const accounting = useQuery(api.operations.accountingPack, {});
  const providers = useQuery(api.operations.providerStatus);

  const createSnapshot = useAction(api.operationsNode.createSnapshot);
  const verifySnapshot = useAction(api.operationsNode.verifySnapshot);
  const sendPending = useAction(api.communicationsNode.sendPending);

  const savePolicy = useMutation(api.operations.savePolicy);
  const runRetention = useMutation(api.operations.runRetention);
  const resolveError = useMutation(api.operations.resolveError);
  const retryMessage = useMutation(api.communications.retryMessage);
  const deleteSnapshot = useMutation(api.operations.deleteSnapshot);

  if (!overview) {
    return (
      <p className="text-xs text-muted-foreground">
        Checking production readiness…
      </p>
    );
  }

  const readyCount = overview.checks.filter(
    (check) => check.status === "ready",
  ).length;
  const blockedCount = overview.checks.filter(
    (check) => check.status === "blocked",
  ).length;
  const lastBackup = overview.backups[0] ?? null;
  const openErrors = overview.errors.length;
  const retentionTotal = retention?.counts.total ?? 0;
  const reconciliationIssues = reconciliation?.issues ?? [];

  const snapshotNow = async () => {
    setBusy("snapshot");
    try {
      const result = await createSnapshot({
        label: snapshotLabel.trim() || undefined,
      });
      setSnapshotLabel("");
      toast.success(
        `Snapshot created · ${result.tableCounts.reduce((sum, table) => sum + table.count, 0).toLocaleString()} records`,
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not create the snapshot",
      );
    } finally {
      setBusy(null);
    }
  };

  const runQueue = async () => {
    setBusy("queue");
    try {
      const result = await sendPending({ limit: 20 });
      toast.success(
        `Queue run · ${result.sent} sent · ${result.failed} failed · ${result.notConfigured} waiting for configuration`,
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not run the delivery queue",
      );
    } finally {
      setBusy(null);
    }
  };

  const saveOperationsPolicy = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy("policy");
    try {
      await savePolicy({
        retentionDays: Number(form.get("retentionDays") ?? 90),
        errorRetentionDays: Number(form.get("errorRetentionDays") ?? 30),
        backupReminderDays: Number(form.get("backupReminderDays") ?? 7),
        portalLinkDays: Number(form.get("portalLinkDays") ?? 30),
        portalViewLimit: Number(form.get("portalViewLimit") ?? 120),
        portalReplyLimit: Number(form.get("portalReplyLimit") ?? 12),
        portalWindowMinutes: Number(form.get("portalWindowMinutes") ?? 10),
      });
      toast.success("Operations policy saved");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not save the policy",
      );
    } finally {
      setBusy(null);
    }
  };

  const runCleanup = async () => {
    if (
      !window.confirm(
        `Remove up to ${retentionTotal.toLocaleString()} operational records past the retention window? Audit history is never deleted.`,
      )
    ) {
      return;
    }
    setBusy("retention");
    try {
      const result = await runRetention();
      toast.success(
        `Retention cleanup · ${result.total} operational records removed`,
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not run retention cleanup",
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Phase four · production layer"
        title="Operations console"
        description="Readiness, delivery health, logical backups, retention, runtime errors and payment reconciliation in one place."
        actions={
          <>
            <StatusPill
              value={overview.readiness}
              label={
                overview.readiness === "ready"
                  ? "Ready"
                  : overview.readiness === "blocked"
                    ? "Blocked"
                    : "Needs attention"
              }
            />
            <Link
              to="/controls"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-[11.5px] font-semibold transition-colors hover:bg-secondary/50"
            >
              Control centre <ArrowUpRight className="size-3" />
            </Link>
          </>
        }
      />

      <div className="panel-shadow relative overflow-hidden rounded-2xl border border-[#155F8D]/20 bg-[linear-gradient(115deg,#071B15_0%,#0D3B2E_52%,#154C6C_100%)] p-5 text-white">
        <div className="pointer-events-none absolute -top-28 right-12 size-72 rounded-full bg-[#8CCFF2]/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/4 size-64 rounded-full bg-[#8CE6C3]/10 blur-3xl" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[10.5px] font-semibold tracking-[0.16em] text-[#8CCFF2] uppercase">
              {blockedCount > 0 ? "Go-live blocked" : "Go-live readiness"}
            </p>
            <h2 className="font-display mt-2 max-w-2xl text-2xl leading-tight font-semibold tracking-[-0.035em] sm:text-3xl">
              {overview.readiness === "ready"
                ? "The operational layer is ready for a supervised pilot."
                : overview.readiness === "blocked"
                  ? "Resolve the blocked checks before the pilot."
                  : "The core is ready; a few operational checks need attention."}
            </h2>
            <p className="mt-2 max-w-2xl text-[12px] leading-5 text-white/60">
              {readyCount} of {overview.checks.length} checks are ready.
              Credentials, backups and retention are operational controls — this
              console records the evidence instead of assuming it.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              { label: "Ready", value: readyCount, tone: "text-[#B8F1D9]" },
              {
                label: "Attention",
                value: overview.checks.filter(
                  (check) => check.status === "attention",
                ).length,
                tone: "text-[#F5D7A1]",
              },
              { label: "Blocked", value: blockedCount, tone: "text-[#F5B7B0]" },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-white/10 bg-white/[0.045] px-3 py-2.5"
              >
                <p
                  className={cn(
                    "font-display text-xl font-semibold tabular-nums",
                    item.tone,
                  )}
                >
                  {item.value}
                </p>
                <p className="text-[9px] uppercase tracking-[0.1em] text-white/40">
                  {item.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Delivery queue"
          value={num(overview.queue.queued + overview.queue.sending)}
          detail={`${overview.queue.failed} failed · ${overview.queue.notConfigured} unconfigured`}
          tone={
            overview.queue.failed || overview.queue.notConfigured
              ? "warning"
              : "positive"
          }
          icon={<Inbox className="size-4" />}
        />
        <MetricTile
          label="Last snapshot"
          value={lastBackup ? dateTime(lastBackup.createdAt) : "None"}
          detail={
            lastBackup
              ? `${lastBackup.sizeLabel} · ${lastBackup.status}`
              : "Create and verify a logical snapshot"
          }
          tone={
            lastBackup?.status === "verified"
              ? "positive"
              : lastBackup
                ? "warning"
                : "danger"
          }
          icon={<DatabaseBackup className="size-4" />}
        />
        <MetricTile
          label="Open runtime errors"
          value={num(openErrors)}
          detail={`${overview.checks.find((check) => check.key === "errors")?.detail ?? "No open errors"}`}
          tone={
            blockedCount > 0 ? "danger" : openErrors ? "warning" : "positive"
          }
          icon={<CircleAlert className="size-4" />}
        />
        <MetricTile
          label="Reconciliation issues"
          value={
            reconciliation?.restricted
              ? "Restricted"
              : num(reconciliation?.totals.issues ?? 0)
          }
          detail={
            reconciliation?.restricted
              ? "Finance access required"
              : "Invoice and receipt consistency checks"
          }
          tone={
            (reconciliation?.totals.issues ?? 0) > 0 ? "warning" : "positive"
          }
          icon={<ShieldCheck className="size-4" />}
        />
      </div>

      <Tabs
        value={tab}
        onValueChange={(value) => setTab(value as OperationsTab)}
      >
        <TabsList className="h-auto w-full justify-start overflow-x-auto rounded-xl border border-border/70 bg-card p-1">
          <TabsTrigger
            value="readiness"
            className="h-9 gap-1.5 rounded-lg px-3 text-[11.5px]"
          >
            <Gauge className="size-3.5" /> Readiness
          </TabsTrigger>
          <TabsTrigger
            value="delivery"
            className="h-9 gap-1.5 rounded-lg px-3 text-[11.5px]"
          >
            <Mail className="size-3.5" /> Delivery queue
          </TabsTrigger>
          <TabsTrigger
            value="backups"
            className="h-9 gap-1.5 rounded-lg px-3 text-[11.5px]"
          >
            <DatabaseBackup className="size-3.5" /> Backups &amp; retention
          </TabsTrigger>
          <TabsTrigger
            value="errors"
            className="h-9 gap-1.5 rounded-lg px-3 text-[11.5px]"
          >
            <ShieldAlert className="size-3.5" /> Runtime errors
          </TabsTrigger>
          <TabsTrigger
            value="reconciliation"
            className="h-9 gap-1.5 rounded-lg px-3 text-[11.5px]"
          >
            <Archive className="size-3.5" /> Reconciliation
          </TabsTrigger>
        </TabsList>

        <TabsContent value="readiness" className="mt-4 space-y-4">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)]">
            <Panel
              title="Go-live checks"
              description="Each check is derived from live configuration or records, not a manual tick."
              bodyClassName="p-0"
            >
              <div className="divide-y divide-border">
                {overview.checks.map((check) => {
                  const Icon =
                    check.status === "ready"
                      ? CheckCircle2
                      : check.status === "blocked"
                        ? XCircle
                        : AlertTriangle;
                  return (
                    <div
                      key={check.key}
                      className="flex items-start gap-3 px-3 py-3"
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border",
                          check.status === "ready"
                            ? "border-emerald-600/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                            : check.status === "blocked"
                              ? "border-red-600/20 bg-red-500/10 text-red-700 dark:text-red-300"
                              : "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300",
                        )}
                      >
                        <Icon className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-[12px] font-semibold">
                            {check.label}
                          </p>
                          <StatusPill value={check.status} />
                        </div>
                        <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">
                          {check.detail}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Panel>

            <div className="space-y-4">
              <Panel
                title="Provider configuration"
                description="Only presence is shown; secret values are never read into the browser."
              >
                <div className="space-y-2">
                  {[
                    {
                      label: "Email · Resend",
                      ready: providers?.email,
                      env: "RESEND_API_KEY · COMM_FROM_EMAIL",
                      icon: Mail,
                    },
                    {
                      label: "SMS · Twilio",
                      ready: providers?.sms,
                      env: "TWILIO_ACCOUNT_SID · TWILIO_AUTH_TOKEN · TWILIO_FROM_NUMBER",
                      icon: MessageSquare,
                    },
                    {
                      label: "WhatsApp · Twilio",
                      ready: providers?.whatsapp,
                      env: "WHATSAPP_FROM_NUMBER",
                      icon: MessageSquare,
                    },
                  ].map((provider) => (
                    <div
                      key={provider.label}
                      className="flex items-start gap-2.5 rounded-xl border border-border px-3 py-2.5"
                    >
                      <span className="mt-0.5 flex size-7 items-center justify-center rounded-lg bg-secondary/50 text-[#155F8D] dark:text-[#8CCFF2]">
                        <provider.icon className="size-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="text-[11px] font-semibold">
                            {provider.label}
                          </p>
                          <StatusPill
                            value={provider.ready ? "ready" : "not_configured"}
                            label={provider.ready ? "Configured" : "Missing"}
                          />
                        </div>
                        <p className="mt-0.5 font-mono text-[9.5px] leading-4 text-muted-foreground break-words">
                          {provider.env}
                        </p>
                      </div>
                    </div>
                  ))}
                  <p className="flex items-start gap-1.5 pt-1 text-[10px] leading-4 text-muted-foreground">
                    <KeyRound className="mt-0.5 size-3 shrink-0" /> Add or
                    rotate these in the project's Keys tab. Portal links and
                    in-app notifications continue to work without providers.
                  </p>
                </div>
              </Panel>

              <Panel
                title="Launch sequence"
                description="The shortest safe path from configured to operating."
              >
                <div className="space-y-3 text-[11px] leading-5">
                  {[
                    {
                      step: "01",
                      label: "Configure live providers",
                      detail: "Email first; SMS and WhatsApp when needed.",
                    },
                    {
                      step: "02",
                      label: "Create and verify a snapshot",
                      detail: "Then confirm the platform backup schedule.",
                    },
                    {
                      step: "03",
                      label: "Save the retention policy",
                      detail: "Review the window with finance and governance.",
                    },
                    {
                      step: "04",
                      label: "Run one supervised pilot",
                      detail:
                        "One project and one event, with a named on-call owner.",
                    },
                    {
                      step: "05",
                      label: "Review errors and reconciliation",
                      detail: "Clear blockers before expanding access.",
                    },
                  ].map((item) => (
                    <div key={item.step} className="flex gap-2.5">
                      <span className="font-mono text-[10px] font-semibold text-[#155F8D] dark:text-[#8CCFF2]">
                        {item.step}
                      </span>
                      <div>
                        <p className="font-semibold">{item.label}</p>
                        <p className="text-[10.5px] text-muted-foreground">
                          {item.detail}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </Panel>
            </div>
          </div>

          <Panel
            title="Operational boundaries"
            description="What Phase Four protects and what remains a platform or provider responsibility."
          >
            <div className="grid gap-2 text-[11px] leading-5 text-muted-foreground sm:grid-cols-2 lg:grid-cols-3">
              <p>
                Audit history is append-only and is never deleted by retention
                cleanup.
              </p>
              <p>
                Logical snapshots are application-level exports, not a
                replacement for Convex platform backups.
              </p>
              <p>
                Provider delivery is only as reliable as the configured account
                and sender identity.
              </p>
              <p>
                Reconciliation checks internal consistency; it is not a bank
                feed or statutory reconciliation.
              </p>
              <p>
                Rate limits protect public portal links from accidental or
                abusive repeat requests.
              </p>
              <p>
                Role-based access, MFA policy and approval rules remain enforced
                by the trust layer.
              </p>
            </div>
          </Panel>
        </TabsContent>

        <TabsContent value="delivery" className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <MetricTile
              label="Queued"
              value={num(overview.queue.queued)}
              detail="Waiting for the next queue run"
              tone={overview.queue.queued ? "warning" : "positive"}
              icon={<Inbox className="size-4" />}
            />
            <MetricTile
              label="Sending"
              value={num(overview.queue.sending)}
              detail="Claimed by an in-flight action"
              tone={overview.queue.sending ? "accent" : "neutral"}
              icon={<RefreshCw className="size-4" />}
            />
            <MetricTile
              label="Failed"
              value={num(overview.queue.failed)}
              detail="Provider rejected or the request failed"
              tone={overview.queue.failed ? "danger" : "positive"}
              icon={<XCircle className="size-4" />}
            />
            <MetricTile
              label="Unconfigured"
              value={num(overview.queue.notConfigured)}
              detail="Waiting for provider credentials"
              tone={overview.queue.notConfigured ? "warning" : "positive"}
              icon={<KeyRound className="size-4" />}
            />
          </div>

          <Panel
            title="Outbox"
            description="The most recent 30 messages. The queue runs every five minutes; a manual run is available for controlled testing."
            actions={
              <Button
                size="sm"
                className="gap-1.5"
                disabled={busy !== null}
                onClick={() => void runQueue()}
              >
                <Play className="size-3.5" />{" "}
                {busy === "queue" ? "Running…" : "Send queued now"}
              </Button>
            }
            bodyClassName="p-0"
          >
            <div className="divide-y divide-border">
              {overview.recentOutbox.map((message) => (
                <div
                  key={message._id}
                  className="flex flex-wrap items-start gap-2 px-3 py-2.5"
                >
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary/50 text-muted-foreground">
                    {message.channel === "email" ? (
                      <Mail className="size-3.5" />
                    ) : (
                      <MessageSquare className="size-3.5" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-[11.5px] font-semibold">
                        {message.subject || titleCase(message.channel)}
                      </p>
                      <StatusPill value={message.status} />
                      {message.attempts > 0 && (
                        <span className="text-[9.5px] text-muted-foreground">
                          {message.attempts} attempt
                          {message.attempts === 1 ? "" : "s"}
                        </span>
                      )}
                    </div>
                    <p className="truncate text-[10.5px] text-muted-foreground">
                      {message.to ?? "No recipient"} ·{" "}
                      {dateTime(message.createdAt)}
                    </p>
                    {message.error && (
                      <p className="mt-0.5 text-[10px] leading-4 text-red-700 dark:text-red-300">
                        {message.error}
                      </p>
                    )}
                  </div>
                  {message.status !== "sent" && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 gap-1 text-[10.5px]"
                      disabled={busy !== null}
                      onClick={async () => {
                        setBusy(`retry:${message._id}`);
                        try {
                          await retryMessage({ id: message._id });
                          toast.success("Message returned to the queue");
                        } catch (error) {
                          toast.error(
                            error instanceof Error
                              ? error.message
                              : "Could not retry the message",
                          );
                        } finally {
                          setBusy(null);
                        }
                      }}
                    >
                      <RotateCcw className="size-3" /> Retry
                    </Button>
                  )}
                </div>
              ))}
              {overview.recentOutbox.length === 0 && (
                <p className="px-3 py-8 text-center text-[11.5px] text-muted-foreground">
                  The outbox is empty.
                </p>
              )}
            </div>
          </Panel>
        </TabsContent>

        <TabsContent value="backups" className="mt-4 space-y-4">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
            <Panel
              title="Logical snapshots"
              description="Server-generated JSON snapshots of the business collections, stored in Convex file storage. Authentication credentials and session secrets are excluded."
            >
              <div className="space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    value={snapshotLabel}
                    onChange={(event) => setSnapshotLabel(event.target.value)}
                    placeholder="Optional label, e.g. pre-pilot baseline"
                    className="h-9 text-xs"
                  />
                  <Button
                    size="sm"
                    className="gap-1.5"
                    disabled={busy !== null}
                    onClick={() => void snapshotNow()}
                  >
                    <DatabaseBackup className="size-3.5" />{" "}
                    {busy === "snapshot" ? "Creating…" : "Create snapshot"}
                  </Button>
                </div>
                <p className="text-[10px] leading-4 text-muted-foreground">
                  Up to 1,000 rows per collection are included per snapshot;
                  truncated collections are named explicitly. Convex platform
                  backups remain the authoritative disaster-recovery layer.
                </p>
                <div className="divide-y divide-border rounded-xl border border-border">
                  {overview.backups.map((backup) => (
                    <div key={backup._id} className="px-3 py-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="min-w-0 flex-1 truncate text-[11.5px] font-semibold">
                          {backup.label}
                        </p>
                        <StatusPill value={backup.status} />
                        <span className="text-[9.5px] text-muted-foreground">
                          {backup.sizeLabel}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">
                        {dateTime(backup.createdAt)} ·{" "}
                        {backup.tableCounts
                          .reduce((sum, table) => sum + table.count, 0)
                          .toLocaleString()}{" "}
                        records
                        {backup.truncatedTables.length > 0
                          ? ` · ${backup.truncatedTables.length} truncated collection${backup.truncatedTables.length === 1 ? "" : "s"}`
                          : ""}
                      </p>
                      {backup.error && (
                        <p className="mt-0.5 text-[10px] leading-4 text-red-700 dark:text-red-300">
                          {backup.error}
                        </p>
                      )}
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {backup.url && (
                          <a
                            href={backup.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-border px-2 text-[10.5px] font-medium hover:bg-secondary/50"
                          >
                            <Download className="size-3" /> Download
                          </a>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 gap-1 text-[10.5px]"
                          disabled={busy !== null}
                          onClick={async () => {
                            setBusy(`verify:${backup._id}`);
                            try {
                              const result = await verifySnapshot({
                                id: backup._id,
                              });
                              if (result.ok)
                                toast.success(
                                  "Snapshot verified · stored file matches metadata",
                                );
                              else
                                toast.error(
                                  `Snapshot mismatch · ${result.mismatches[0] ?? "unknown mismatch"}`,
                                );
                            } catch (error) {
                              toast.error(
                                error instanceof Error
                                  ? error.message
                                  : "Could not verify the snapshot",
                              );
                            } finally {
                              setBusy(null);
                            }
                          }}
                        >
                          <HardDrive className="size-3" /> Verify
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-red-700 hover:bg-red-50 dark:text-red-300"
                          disabled={busy !== null}
                          onClick={async () => {
                            if (
                              !window.confirm(
                                `Delete the snapshot "${backup.label}"? This removes the stored file.`,
                              )
                            )
                              return;
                            setBusy(`delete:${backup._id}`);
                            try {
                              await deleteSnapshot({ id: backup._id });
                              toast.success("Snapshot deleted");
                            } catch (error) {
                              toast.error(
                                error instanceof Error
                                  ? error.message
                                  : "Could not delete the snapshot",
                              );
                            } finally {
                              setBusy(null);
                            }
                          }}
                        >
                          <Trash2 className="size-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                  {overview.backups.length === 0 && (
                    <p className="px-3 py-8 text-center text-[11.5px] text-muted-foreground">
                      No logical snapshots yet. Create the first one before the
                      pilot.
                    </p>
                  )}
                </div>
              </div>
            </Panel>

            <div className="space-y-4">
              <Panel
                title="Retention policy"
                description="Operational records only. Audit history, signed documents and record versions are never deleted here."
              >
                <form
                  className="space-y-3"
                  onSubmit={(event) => void saveOperationsPolicy(event)}
                >
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label className="text-[11px]">
                        Operational retention (days)
                      </Label>
                      <Input
                        name="retentionDays"
                        type="number"
                        min={7}
                        max={3650}
                        defaultValue={overview.policy.retentionDays}
                        className="h-9 text-xs"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-[11px]">
                        Error retention (days)
                      </Label>
                      <Input
                        name="errorRetentionDays"
                        type="number"
                        min={7}
                        max={365}
                        defaultValue={overview.policy.errorRetentionDays}
                        className="h-9 text-xs"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-[11px]">
                        Backup reminder (days)
                      </Label>
                      <Input
                        name="backupReminderDays"
                        type="number"
                        min={1}
                        max={90}
                        defaultValue={overview.policy.backupReminderDays}
                        className="h-9 text-xs"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-[11px]">
                        Default portal life (days)
                      </Label>
                      <Input
                        name="portalLinkDays"
                        type="number"
                        min={1}
                        max={365}
                        defaultValue={overview.policy.portalLinkDays}
                        className="h-9 text-xs"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-[11px]">
                        Portal views / window
                      </Label>
                      <Input
                        name="portalViewLimit"
                        type="number"
                        min={10}
                        max={1000}
                        defaultValue={overview.policy.portalViewLimit}
                        className="h-9 text-xs"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-[11px]">
                        Portal replies / window
                      </Label>
                      <Input
                        name="portalReplyLimit"
                        type="number"
                        min={2}
                        max={100}
                        defaultValue={overview.policy.portalReplyLimit}
                        className="h-9 text-xs"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-[11px]">
                        Rate window (minutes)
                      </Label>
                      <Input
                        name="portalWindowMinutes"
                        type="number"
                        min={1}
                        max={60}
                        defaultValue={overview.policy.portalWindowMinutes}
                        className="h-9 text-xs"
                      />
                    </div>
                  </div>
                  <Button type="submit" size="sm" disabled={busy !== null}>
                    {busy === "policy" ? "Saving…" : "Save operations policy"}
                  </Button>
                </form>
              </Panel>

              <Panel
                title="Retention preview"
                description="Counts are sampled from the current tables; the cleanup removes a bounded batch each run."
              >
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  {[
                    {
                      label: "Sent outbox",
                      value: retention?.counts.outbox ?? 0,
                    },
                    {
                      label: "Portal access logs",
                      value: retention?.counts.portalAccess ?? 0,
                    },
                    {
                      label: "Resolved errors",
                      value: retention?.counts.errors ?? 0,
                    },
                    {
                      label: "Automation runs",
                      value: retention?.counts.automations ?? 0,
                    },
                    {
                      label: "Rate-limit windows",
                      value: retention?.counts.rateLimits ?? 0,
                    },
                    {
                      label: "Delivery logs",
                      value: retention?.counts.commLogs ?? 0,
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-lg border border-border px-2 py-1.5"
                    >
                      <p className="text-[9.5px] text-muted-foreground">
                        {item.label}
                      </p>
                      <p className="font-display text-base font-semibold tabular-nums">
                        {num(item.value)}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                  <p className="text-[10px] text-muted-foreground">
                    {num(retentionTotal)} records currently past the window.
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1.5 text-red-700 dark:text-red-300"
                    disabled={busy !== null || retentionTotal === 0}
                    onClick={() => void runCleanup()}
                  >
                    <Trash2 className="size-3.5" />{" "}
                    {busy === "retention" ? "Cleaning…" : "Run cleanup"}
                  </Button>
                </div>
              </Panel>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="errors" className="mt-4 space-y-4">
          <Panel
            title="Runtime errors"
            description="Captured from the signed-in app, render boundary and unhandled rejections. Resolve or ignore after investigation."
            bodyClassName="p-0"
          >
            <div className="divide-y divide-border">
              {overview.errors.map((error) => (
                <div key={error._id} className="px-3 py-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusPill value={error.severity} />
                    <span className="rounded-full border border-border px-1.5 py-0.5 text-[9px] uppercase tracking-wide text-muted-foreground">
                      {error.source}
                    </span>
                    <span className="text-[9.5px] text-muted-foreground">
                      {dateTime(error.createdAt)}
                    </span>
                    <span className="ml-auto text-[9.5px] text-muted-foreground">
                      {error.href ?? "No route"}
                    </span>
                  </div>
                  <p className="mt-1 text-[11.5px] font-medium leading-5">
                    {error.message}
                  </p>
                  {error.stack && (
                    <details className="mt-1">
                      <summary className="cursor-pointer text-[10px] text-muted-foreground">
                        Stack trace
                      </summary>
                      <pre className="mt-1 max-h-40 overflow-auto rounded-lg border border-border bg-secondary/20 p-2 text-[9px] leading-4 text-muted-foreground">
                        {error.stack}
                      </pre>
                    </details>
                  )}
                  <div className="mt-1.5 flex gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 gap-1 text-[10.5px]"
                      disabled={busy !== null}
                      onClick={async () => {
                        setBusy(`error:${error._id}`);
                        try {
                          await resolveError({
                            id: error._id,
                            status: "resolved",
                          });
                          toast.success("Error marked resolved");
                        } catch (err) {
                          toast.error(
                            err instanceof Error
                              ? err.message
                              : "Could not update the error",
                          );
                        } finally {
                          setBusy(null);
                        }
                      }}
                    >
                      <CheckCircle2 className="size-3" /> Resolve
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 text-[10.5px]"
                      disabled={busy !== null}
                      onClick={async () => {
                        setBusy(`ignore:${error._id}`);
                        try {
                          await resolveError({
                            id: error._id,
                            status: "ignored",
                          });
                          toast.success("Error ignored");
                        } catch (err) {
                          toast.error(
                            err instanceof Error
                              ? err.message
                              : "Could not update the error",
                          );
                        } finally {
                          setBusy(null);
                        }
                      }}
                    >
                      Ignore
                    </Button>
                  </div>
                </div>
              ))}
              {overview.errors.length === 0 && (
                <p className="px-3 py-8 text-center text-[11.5px] text-muted-foreground">
                  No open runtime errors. The error boundary is armed.
                </p>
              )}
            </div>
          </Panel>
          <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <ShieldCheck className="size-3" /> Error reports are rate-limited
            per user and do not include record contents. Stack traces are
            visible to administrators only.
          </p>
        </TabsContent>

        <TabsContent value="reconciliation" className="mt-4 space-y-4">
          {reconciliation?.restricted ? (
            <Panel>
              <div className="flex flex-col items-center py-10 text-center">
                <span className="flex size-11 items-center justify-center rounded-full border border-border bg-secondary/40 text-muted-foreground">
                  <ShieldAlert className="size-5" />
                </span>
                <p className="font-display mt-3 text-base font-semibold">
                  Finance access required
                </p>
                <p className="mt-1 max-w-md text-[11.5px] leading-5 text-muted-foreground">
                  Reconciliation reads invoice and payment values. Your role
                  does not include finance read access.
                </p>
              </div>
            </Panel>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <MetricTile
                  label="Invoices checked"
                  value={num(reconciliation?.totals.invoices ?? 0)}
                  detail="Current invoice register"
                  icon={<Archive className="size-4" />}
                />
                <MetricTile
                  label="Payments checked"
                  value={num(reconciliation?.totals.payments ?? 0)}
                  detail="Confirmed and recorded receipts"
                  icon={<Inbox className="size-4" />}
                />
                <MetricTile
                  label="Confirmed value"
                  value={`KES ${(reconciliation?.totals.confirmedValue ?? 0).toLocaleString("en-KE")}`}
                  detail="Sum of confirmed inbound payments"
                  icon={<CloudDownload className="size-4" />}
                />
                <MetricTile
                  label="Open issues"
                  value={num(reconciliationIssues.length)}
                  detail="Balance, status and reference exceptions"
                  tone={reconciliationIssues.length ? "warning" : "positive"}
                  icon={<ShieldCheck className="size-4" />}
                />
              </div>

              <Panel
                title="Reconciliation exceptions"
                description="Internal consistency checks across invoice balances, payment records, references and dates. This is not a bank feed."
                actions={
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5"
                      disabled={!reconciliationIssues.length}
                      onClick={() => {
                        downloadCsv(
                          "gatheros-reconciliation",
                          reconciliationIssues.map((issue) => ({
                            severity: issue.severity,
                            type: issue.type,
                            title: issue.title,
                            detail: issue.detail,
                            record: issue.href,
                          })),
                        );
                        toast.success("Reconciliation CSV exported");
                      }}
                    >
                      <Download className="size-3.5" /> Exceptions
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5"
                      disabled={!accounting?.rows.length}
                      onClick={() => {
                        if (!accounting) return;
                        downloadCsv(
                          "gatheros-accounting-pack",
                          accounting.rows.map((row) => ({
                            record_type: row.recordType,
                            reference: row.reference,
                            date: new Date(row.date).toISOString().slice(0, 10),
                            description: row.description,
                            debit: row.debit,
                            credit: row.credit,
                            currency: row.currency,
                            status: row.status,
                          })),
                        );
                        toast.success("Accounting pack exported");
                      }}
                    >
                      <CloudDownload className="size-3.5" /> Accounting pack
                    </Button>
                  </div>
                }
                bodyClassName="p-0"
              >
                <div className="divide-y divide-border">
                  {reconciliationIssues.map((issue) => (
                    <Link
                      key={issue.id}
                      to={issue.href}
                      className="group flex items-start gap-3 px-3 py-3 transition-colors hover:bg-secondary/25"
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border",
                          issue.severity === "high"
                            ? "border-red-600/20 bg-red-500/10 text-red-700 dark:text-red-300"
                            : issue.severity === "medium"
                              ? "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                              : "border-[#155F8D]/20 bg-[#155F8D]/10 text-[#155F8D] dark:text-[#8CCFF2]",
                        )}
                      >
                        <CircleAlert className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-[11.5px] font-semibold">
                            {issue.title}
                          </p>
                          <StatusPill value={issue.severity} />
                          <span className="rounded-full border border-border px-1.5 py-0.5 text-[9px] uppercase tracking-wide text-muted-foreground">
                            {issue.type}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[10.5px] leading-4 text-muted-foreground">
                          {issue.detail}
                        </p>
                      </div>
                      <ArrowUpRight className="mt-2 size-3.5 shrink-0 text-muted-foreground/35 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                    </Link>
                  ))}
                  {reconciliationIssues.length === 0 && (
                    <div className="px-3 py-10 text-center">
                      <ShieldCheck className="mx-auto size-6 text-emerald-600" />
                      <p className="mt-2 text-[11.5px] font-semibold">
                        No reconciliation exceptions found.
                      </p>
                      <p className="mt-1 text-[10.5px] text-muted-foreground">
                        Invoice balances, confirmed payments and references are
                        internally consistent.
                      </p>
                    </div>
                  )}
                </div>
              </Panel>

              <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <History className="size-3" /> Run this check after recording
                payments and before closing a reporting period. The accounting
                pack exports current-year invoices, confirmed payments and
                approved expenses as a CSV handoff for the accounting platform.
              </p>
            </>
          )}
        </TabsContent>
      </Tabs>

      <SummaryStrip
        items={[
          {
            label: "Ready checks",
            value: `${readyCount}/${overview.checks.length}`,
            tone:
              readyCount === overview.checks.length ? "positive" : "warning",
          },
          { label: "Queue queued", value: num(overview.queue.queued) },
          { label: "Snapshots", value: num(overview.backups.length) },
          {
            label: "Open errors",
            value: num(openErrors),
            tone: openErrors ? "warning" : "positive",
          },
          {
            label: "Reconciliation",
            value: num(reconciliationIssues.length),
            tone: reconciliationIssues.length ? "warning" : "positive",
          },
        ]}
      />
    </div>
  );
}
