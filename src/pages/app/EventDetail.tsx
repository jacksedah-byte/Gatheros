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
import { date, dateTime, KES, num, titleCase } from "@/lib/format";
import {
  EVENT_STAGES,
  EVENT_STATUS,
  EVENT_TYPES,
  PRIORITY,
  RISK_LEVELS,
  TASK_STATUS,
  opt,
} from "@/lib/options";
import { cn } from "@/lib/utils";
import { escapeHtml, printHtml } from "@/lib/print";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  Pencil,
  Plus,
  Printer,
  RadioTower,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { toast } from "sonner";

const minutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};
const duration = (start: string, end: string) => {
  const diff = minutes(end) - minutes(start);
  return diff > 0 ? `${diff} min` : "—";
};

export default function EventDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const event = useQuery(
    api.records.get,
    id ? { entity: "events", id } : "skip",
  );
  const access = useQuery(api.admin.myAccess);
  const lookups = useQuery(api.overview.lookups);
  const directory = useQuery(api.admin.directory);
  const sessions = useQuery(
    api.records.list,
    id
      ? { entity: "sessions", filters: [{ field: "eventId", value: id }] }
      : "skip",
  );
  const runSheet = useQuery(
    api.records.list,
    id
      ? {
          entity: "runSheetEntries",
          filters: [{ field: "eventId", value: id }],
        }
      : "skip",
  );
  const tasks = useQuery(
    api.records.list,
    id
      ? { entity: "tasks", filters: [{ field: "eventId", value: id }] }
      : "skip",
  );
  const milestones = useQuery(
    api.records.list,
    id
      ? { entity: "milestones", filters: [{ field: "eventId", value: id }] }
      : "skip",
  );
  const eventSpeakers = useQuery(
    api.records.list,
    id
      ? { entity: "eventSpeakers", filters: [{ field: "eventId", value: id }] }
      : "skip",
  );
  const talentAllowed = Boolean(access?.modules.talent.read);
  const guestsAllowed = Boolean(access?.modules.guests.read);
  const financeAllowed = Boolean(access?.modules.finance.read);
  const riskAllowed = Boolean(access?.modules.risk.read);
  const sponsorsAllowed = Boolean(access?.modules.sponsors.read);
  const procurementAllowed = Boolean(access?.modules.procurement.read);
  const mneAllowed = Boolean(access?.modules.mne.read);
  const canWrite = Boolean(access?.modules.events.write);
  const riskCanWrite = Boolean(access?.modules.risk.write);
  const speakers = useQuery(
    api.records.list,
    talentAllowed ? { entity: "speakers" } : "skip",
  );
  const registrations = useQuery(
    api.records.list,
    id && guestsAllowed
      ? { entity: "registrations", filters: [{ field: "eventId", value: id }] }
      : "skip",
  );
  const sponsorships = useQuery(
    api.records.list,
    id && sponsorsAllowed
      ? { entity: "sponsorships", filters: [{ field: "eventId", value: id }] }
      : "skip",
  );
  const sponsors = useQuery(
    api.records.list,
    sponsorsAllowed ? { entity: "sponsors" } : "skip",
  );
  const budgets = useQuery(
    api.records.list,
    id && financeAllowed
      ? { entity: "budgets", filters: [{ field: "eventId", value: id }] }
      : "skip",
  );
  const allBudgetLines = useQuery(
    api.records.list,
    financeAllowed ? { entity: "budgetLines" } : "skip",
  );
  const invoices = useQuery(
    api.records.list,
    id && financeAllowed
      ? { entity: "invoices", filters: [{ field: "eventId", value: id }] }
      : "skip",
  );
  const expenses = useQuery(
    api.records.list,
    id && financeAllowed
      ? { entity: "expenses", filters: [{ field: "eventId", value: id }] }
      : "skip",
  );
  const purchaseOrders = useQuery(
    api.records.list,
    id && procurementAllowed
      ? { entity: "purchaseOrders", filters: [{ field: "eventId", value: id }] }
      : "skip",
  );
  const suppliers = useQuery(
    api.records.list,
    procurementAllowed ? { entity: "suppliers" } : "skip",
  );
  const risks = useQuery(
    api.records.list,
    id && riskAllowed
      ? { entity: "risks", filters: [{ field: "eventId", value: id }] }
      : "skip",
  );
  const incidents = useQuery(
    api.records.list,
    id && riskAllowed
      ? { entity: "incidents", filters: [{ field: "eventId", value: id }] }
      : "skip",
  );
  const evaluations = useQuery(
    api.records.list,
    id && mneAllowed
      ? { entity: "evaluations", filters: [{ field: "eventId", value: id }] }
      : "skip",
  );
  const project = useQuery(
    api.records.get,
    event?.projectId ? { entity: "projects", id: event.projectId } : "skip",
  );

  const update = useMutation(api.records.update);
  const create = useMutation(api.records.create);
  const advance = useMutation(api.workflows.advanceEventStage);
  const applyPlaybook = useMutation(api.workflows.applyEventPlaybook);
  const setDeliverable = useMutation(api.workflows.setDeliverableStatus);

  const [editOpen, setEditOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [milestoneOpen, setMilestoneOpen] = useState(false);
  const [sessionOpen, setSessionOpen] = useState(false);
  const [runSheetOpen, setRunSheetOpen] = useState(false);
  const [speakerOpen, setSpeakerOpen] = useState(false);
  const [riskOpen, setRiskOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const peopleOptions = (directory ?? []).map((u) => ({
    value: u._id as string,
    label: u.name,
  }));
  const speakerOptions = (speakers ?? []).map((s) => ({
    value: s._id as string,
    label: s.name as string,
  }));
  const venueOptions = (lookups?.venues ?? []).map((v) => ({
    value: v._id,
    label: v.name,
  }));
  const orgOptions = (lookups?.organisations ?? []).map((o) => ({
    value: o._id,
    label: o.name,
  }));
  const sponsorName = (sponsorId: unknown) =>
    (sponsors ?? []).find((s) => s._id === sponsorId)?.name ?? "Sponsor";
  const supplierName = (supplierId: unknown) =>
    (suppliers ?? []).find((s) => s._id === supplierId)?.name ?? "Supplier";
  const speakerName = (speakerId: unknown) =>
    (speakers ?? []).find((s) => s._id === speakerId)?.name ?? "Speaker";
  const venueName =
    venueOptions.find((v) => v.value === String(event?.venueId ?? ""))?.label ??
    "Venue not set";
  const projectName = project ? (project as Record<string, any>).name : null;

  if (event === undefined) {
    return (
      <div className="py-20 text-center text-xs text-muted-foreground">
        Loading event workspace…
      </div>
    );
  }
  if (event === null) {
    return (
      <div className="border border-border bg-card p-8 text-center">
        <p className="text-sm font-medium">
          Event not found or no longer accessible.
        </p>
        <Button
          className="mt-3"
          variant="outline"
          onClick={() => navigate("/events")}
        >
          Back to events
        </Button>
      </div>
    );
  }

  const e = event as Record<string, any>;
  const budgetLines = (allBudgetLines ?? []).filter((line) =>
    (budgets ?? []).some((b) => b._id === line.budgetId),
  );
  const budgetTotal =
    (budgets ?? []).reduce((s, b) => s + Number(b.total ?? 0), 0) ||
    Number(e.budget ?? 0);
  const actual = budgetLines.reduce((s, l) => s + Number(l.actual ?? 0), 0);
  const committed = budgetLines.reduce(
    (s, l) => s + Number(l.committed ?? 0),
    0,
  );
  const confirmedSpeakers = (eventSpeakers ?? []).filter(
    (es) => es.status === "confirmed",
  ).length;
  const confirmedRegistrations = (registrations ?? []).filter((r) =>
    ["registered", "approved", "checked_in"].includes(String(r.status)),
  ).length;
  const checkedIn = (registrations ?? []).filter((r) => r.checkInAt).length;
  const runs = (runSheet ?? [])
    .slice()
    .sort((a, b) => Number(a.sequence) - Number(b.sequence));
  const stageIndex = EVENT_STAGES.findIndex((s) => s.value === e.stage);
  const outstandingDeliverables = (sponsorships ?? []).flatMap((s) =>
    (s.deliverables ?? []).filter((d: any) => d.status !== "delivered"),
  );

  const eventFields: FormField[] = [
    { key: "title", label: "Event title", required: true },
    { key: "code", label: "Event code" },
    { key: "type", label: "Event type", type: "select", options: EVENT_TYPES },
    { key: "status", label: "Status", type: "select", options: EVENT_STATUS },
    {
      key: "stage",
      label: "Lifecycle stage",
      type: "select",
      options: EVENT_STAGES,
    },
    {
      key: "riskLevel",
      label: "Risk level",
      type: "select",
      options: RISK_LEVELS,
    },
    { key: "startDate", label: "Start date", type: "date" },
    { key: "endDate", label: "End date", type: "date" },
    { key: "venueId", label: "Venue", type: "select", options: venueOptions },
    {
      key: "organisationId",
      label: "Client / owner",
      type: "select",
      options: orgOptions,
    },
    { key: "expectedAttendance", label: "Expected attendance", type: "number" },
    { key: "budget", label: "Budget (KES)", type: "number" },
    {
      key: "producerId",
      label: "Event producer",
      type: "select",
      options: peopleOptions,
    },
    { key: "theme", label: "Theme" },
    { key: "audience", label: "Target audience" },
    { key: "description", label: "Description", type: "textarea" },
    { key: "objectives", label: "Objectives", type: "textarea" },
    { key: "stakeholders", label: "Stakeholders", type: "textarea" },
    { key: "branding", label: "Branding notes", type: "textarea" },
    {
      key: "remindersEnabled",
      label: "Send event reminders",
      type: "checkbox",
      defaultValue: true,
      help: "Emails registrants and assigned crew through the existing outbox.",
    },
    {
      key: "reminderOffsets",
      label: "Reminder hours before event",
      placeholder: "168, 24, 2",
      help: "Comma-separated hours: 7 days, 1 day and 2 hours by default.",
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
    { key: "description", label: "Description", type: "textarea" },
  ];
  const milestoneFields: FormField[] = [
    { key: "title", label: "Milestone", required: true },
    { key: "dueDate", label: "Due date", type: "date", required: true },
    {
      key: "status",
      label: "Status",
      type: "select",
      options: opt(["pending", "at_risk", "complete"]),
      defaultValue: "pending",
    },
  ];
  const sessionFields: FormField[] = [
    { key: "title", label: "Session title", required: true, full: true },
    {
      key: "format",
      label: "Format",
      type: "select",
      options: opt([
        "keynote",
        "panel",
        "workshop",
        "plenary",
        "break",
        "networking",
        "performance",
      ]),
    },
    { key: "track", label: "Track" },
    { key: "day", label: "Event day", type: "number", defaultValue: 1 },
    {
      key: "startTime",
      label: "Start time",
      required: true,
      placeholder: "09:00",
    },
    { key: "endTime", label: "End time", required: true, placeholder: "10:00" },
    { key: "room", label: "Room / stage" },
    {
      key: "status",
      label: "Status",
      type: "select",
      options: opt(["draft", "confirmed", "delivered"]),
      defaultValue: "draft",
    },
    {
      key: "speakerIds",
      label: "Speakers",
      type: "select",
      options: speakerOptions,
    },
    { key: "description", label: "Description", type: "textarea" },
    {
      key: "technicalRequirements",
      label: "Technical requirements",
      type: "textarea",
    },
  ];
  const runFields: FormField[] = [
    { key: "activity", label: "Activity", required: true, full: true },
    {
      key: "startTime",
      label: "Start time",
      required: true,
      placeholder: "18:00",
    },
    { key: "endTime", label: "End time", required: true, placeholder: "18:30" },
    { key: "owner", label: "Responsible person" },
    { key: "location", label: "Stage / location" },
    {
      key: "status",
      label: "Status",
      type: "select",
      options: opt([
        "scheduled",
        "in_progress",
        "done",
        "delayed",
        "cancelled",
      ]),
      defaultValue: "scheduled",
    },
    { key: "technicalCue", label: "Technical cue", full: true },
    { key: "lightingCue", label: "Lighting cue" },
    { key: "soundCue", label: "Sound cue" },
    { key: "visualCue", label: "Visual cue" },
    { key: "notes", label: "Production notes", type: "textarea" },
  ];
  const speakerFields: FormField[] = [
    {
      key: "speakerId",
      label: "Speaker",
      type: "select",
      required: true,
      options: speakerOptions,
    },
    {
      key: "role",
      label: "Role",
      type: "select",
      required: true,
      options: opt(["speaker", "moderator", "panelist", "performer"]),
      defaultValue: "speaker",
    },
    {
      key: "status",
      label: "Status",
      type: "select",
      required: true,
      options: opt(["identified", "invited", "confirmed", "declined"]),
      defaultValue: "invited",
    },
    { key: "fee", label: "Fee (KES)", type: "number" },
    { key: "presentationStatus", label: "Presentation status" },
    { key: "notes", label: "Notes", type: "textarea" },
  ];
  const riskFields: FormField[] = [
    {
      key: "ref",
      label: "Risk reference",
      required: true,
      placeholder: "RSK-008",
    },
    { key: "title", label: "Risk title", required: true },
    {
      key: "category",
      label: "Category",
      type: "select",
      options: opt([
        "Safety",
        "Programme",
        "Operational",
        "Commercial",
        "Legal / IP",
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
    { key: "ownerId", label: "Owner", type: "select", options: peopleOptions },
    { key: "mitigation", label: "Mitigation", type: "textarea" },
  ];

  const moveRunSheet = async (entry: any, direction: -1 | 1) => {
    const index = runs.findIndex((r) => r._id === entry._id);
    const neighbour = runs[index + direction];
    if (!neighbour) return;
    try {
      await update({
        entity: "runSheetEntries",
        id: entry._id,
        values: {
          sequence: neighbour.sequence,
          version: Number(entry.version) + 1,
        },
      });
      await update({
        entity: "runSheetEntries",
        id: neighbour._id,
        values: {
          sequence: entry.sequence,
          version: Number(neighbour.version) + 1,
        },
      });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not reorder run of show",
      );
    }
  };

  const printRunSheet = () => {
    printHtml(
      `Run of show · ${e.title}`,
      `<div class="grid">
        <div><div class="label">Event</div>${escapeHtml(e.title)} (${escapeHtml(e.code)})</div>
        <div><div class="label">Venue</div>${escapeHtml(venueName)}</div>
        <div><div class="label">Date</div>${escapeHtml(date(e.startDate))}</div>
        <div><div class="label">Run sheet version</div>${runs.length ? escapeHtml(String(Math.max(...runs.map((r) => Number(r.version ?? 1))))) : "No entries"}</div>
      </div>
      <h2>Run of show</h2>
      <table><thead><tr><th>#</th><th>Time</th><th>Activity</th><th>Owner</th><th>Location</th><th>Technical / cue</th><th>Status</th></tr></thead><tbody>
      ${runs.map((row) => `<tr><td>${escapeHtml(row.sequence)}</td><td>${escapeHtml(row.startTime)}–${escapeHtml(row.endTime)}<br/><span class="small muted">${duration(String(row.startTime), String(row.endTime))}</span></td><td>${escapeHtml(row.activity)}</td><td>${escapeHtml(row.owner ?? "—")}</td><td>${escapeHtml(row.location ?? "—")}</td><td>${escapeHtml(row.technicalCue ?? "—")}${row.lightingCue ? `<br/><span class="small muted">LX: ${escapeHtml(row.lightingCue)}</span>` : ""}${row.soundCue ? `<br/><span class="small muted">SND: ${escapeHtml(row.soundCue)}</span>` : ""}</td><td>${escapeHtml(row.status)}</td></tr>`).join("")}
      </tbody></table>
      <div class="notice">Operational document compiled from the GatherOS run-of-show record. Confirm the printed version matches the current approved version before use. Escalate all delays to the event producer.</div>`,
    );
  };

  const printClosureReport = () => {
    const deliveredSessions = (sessions ?? []).filter(
      (s) => s.status === "delivered" || s.status === "confirmed",
    );
    printHtml(
      `Event closure report (draft) · ${e.title}`,
      `<div class="grid">
        <div><div class="label">Event</div>${escapeHtml(e.title)} (${escapeHtml(e.code)})</div>
        <div><div class="label">Client / owner</div>${escapeHtml(e.organisationId ? (lookups?.organisations.find((o) => o._id === e.organisationId)?.name ?? "—") : "The Gathering & Co.")}</div>
        <div><div class="label">Date</div>${escapeHtml(date(e.startDate))}${e.endDate !== e.startDate ? ` – ${escapeHtml(date(e.endDate))}` : ""}</div>
        <div><div class="label">Venue</div>${escapeHtml(venueName)}</div>
        <div><div class="label">Objectives</div>${escapeHtml(e.objectives ?? "Not recorded")}</div>
        <div><div class="label">Audience</div>${escapeHtml(e.audience ?? "Not recorded")}</div>
      </div>
      <h2>Delivery and attendance</h2>
      <table><tbody>
        <tr><th>Expected attendance</th><td>${escapeHtml(e.expectedAttendance ?? "—")}</td><th>Registered</th><td>${confirmedRegistrations}</td></tr>
        <tr><th>Checked in</th><td>${checkedIn}</td><th>Programme sessions</th><td>${deliveredSessions.length} of ${(sessions ?? []).length} recorded</td></tr>
        <tr><th>Speakers confirmed</th><td>${confirmedSpeakers} of ${(eventSpeakers ?? []).length}</td><th>Run of show entries</th><td>${runs.length}</td></tr>
      </tbody></table>
      <h2>Programme delivered</h2>
      ${(sessions ?? []).length ? `<table><thead><tr><th>Session</th><th>Format</th><th>Time</th><th>Status</th></tr></thead><tbody>${(sessions ?? []).map((s) => `<tr><td>${escapeHtml(s.title)}</td><td>${escapeHtml(s.format ?? "—")}</td><td>${escapeHtml(s.startTime)}–${escapeHtml(s.endTime)}</td><td>${escapeHtml(s.status)}</td></tr>`).join("")}</tbody></table>` : `<p class="muted">No programme sessions recorded.</p>`}
      <h2>Financial performance</h2>
      ${financeAllowed ? `<table><tbody><tr><th>Approved budget</th><td>${escapeHtml(KES(budgetTotal))}</td><th>Actual recorded</th><td>${escapeHtml(KES(actual))}</td></tr><tr><th>Committed</th><td>${escapeHtml(KES(committed))}</td><th>Variance</th><td>${escapeHtml(KES(budgetTotal - actual))}</td></tr></tbody></table>` : `<p class="muted">Financial records are restricted for the report generator role.</p>`}
      <h2>Sponsors and partners</h2>
      ${(sponsorships ?? []).length ? `<table><thead><tr><th>Sponsor</th><th>Commitment</th><th>Cash received</th><th>Deliverables</th></tr></thead><tbody>${(sponsorships ?? []).map((s) => `<tr><td>${escapeHtml(sponsorName(s.sponsorId))}</td><td>${escapeHtml(s.contributionType)} · ${escapeHtml(KES(Number(s.amount)))}</td><td>${escapeHtml(KES(Number(s.paidAmount)))}</td><td>${(s.deliverables ?? []).filter((d: any) => d.status === "delivered").length} of ${(s.deliverables ?? []).length} delivered</td></tr>`).join("")}</tbody></table>` : `<p class="muted">No sponsorships recorded.</p>`}
      <h2>Risks and incidents</h2>
      <p>${(risks ?? []).length} risks recorded; ${(incidents ?? []).length} incidents recorded. ${(incidents ?? []).map((i) => escapeHtml(i.type)).join(", ")}</p>
      <h2>Evaluation</h2>
      ${(evaluations ?? []).length ? `<p>${(evaluations ?? []).map((ev) => `${escapeHtml(ev.title)} — ${ev.responses ?? 0} responses${ev.averageScore ? `, average ${ev.averageScore}` : ""}`).join("<br/>")}</p>` : `<p class="muted">No evaluation data recorded. Attendance alone is not presented as evidence of impact.</p>`}
      <div class="notice">This is a draft closure report compiled automatically from current GatherOS records. Outcomes, lessons learned and recommendations require review and sign-off by the event producer and executive lead before submission.</div>`,
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
        <button
          type="button"
          onClick={() => navigate("/events")}
          className="inline-flex items-center gap-1 hover:text-foreground"
        >
          <ArrowLeft className="size-3" /> Events
        </button>
        <span>/</span>
        <span className="font-mono">{e.code as string}</span>
      </div>

      <div className="flex flex-col gap-4 border-b border-border pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="label-eyebrow text-accent">
            {titleCase(e.type as string)} · {venueName}
          </p>
          <h1 className="font-display mt-1 text-[26px] leading-tight font-semibold md:text-[30px]">
            {e.title as string}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
            <StatusPill value={e.status as string} />
            <StatusPill value={e.stage as string} />
            <StatusPill
              value={`risk ${e.riskLevel}`}
              label={`${titleCase(e.riskLevel as string)} risk`}
            />
            <span>
              {date(e.startDate)}
              {e.endDate !== e.startDate ? ` – ${date(e.endDate)}` : ""}
            </span>
            {projectName && <span>· Project {projectName as string}</span>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {canWrite && (
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => setEditOpen(true)}
            >
              <Pencil className="size-3.5" /> Edit
            </Button>
          )}
          {canWrite && (
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const next = await advance({ eventId: id as never });
                  toast.success(`Lifecycle advanced to ${titleCase(next)}`);
                } catch (err) {
                  toast.error(
                    err instanceof Error
                      ? err.message
                      : "Could not advance stage",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              Advance stage <ArrowRight className="size-3.5" />
            </Button>
          )}
          <Button
            size="sm"
            className="gap-1.5"
            onClick={() => navigate(`/events/${id}/live`)}
          >
            <RadioTower className="size-3.5" /> Command centre
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Programme sessions"
          value={num((sessions ?? []).length)}
          detail={`${(sessions ?? []).filter((s) => s.status === "confirmed" || s.status === "delivered").length} confirmed or delivered`}
        />
        <MetricTile
          label="Confirmed speakers"
          value={`${confirmedSpeakers}/${(eventSpeakers ?? []).length}`}
          detail={`${(eventSpeakers ?? []).filter((s) => s.status === "invited").length} still invited`}
          tone={
            confirmedSpeakers < (eventSpeakers ?? []).length
              ? "warning"
              : "positive"
          }
        />
        <MetricTile
          label="Registration"
          value={`${checkedIn}/${confirmedRegistrations}`}
          detail={`${num(e.expectedAttendance)} expected · ${checkedIn} checked in`}
        />
        <MetricTile
          label="Budget"
          value={KES(budgetTotal, true)}
          detail={
            financeAllowed
              ? `${KES(actual, true)} actual · ${KES(committed, true)} committed`
              : "Restricted for your role"
          }
          tone={
            financeAllowed && budgetTotal > 0 && actual > budgetTotal
              ? "danger"
              : "neutral"
          }
        />
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="h-8 flex-wrap">
          <TabsTrigger value="overview" className="text-xs">
            Overview
          </TabsTrigger>
          <TabsTrigger value="plan" className="text-xs">
            Plan
          </TabsTrigger>
          <TabsTrigger value="programme" className="text-xs">
            Programme
          </TabsTrigger>
          <TabsTrigger value="runsheet" className="text-xs">
            Run of show
          </TabsTrigger>
          <TabsTrigger value="speakers" className="text-xs">
            Speakers
          </TabsTrigger>
          <TabsTrigger value="guests" className="text-xs">
            Guests
          </TabsTrigger>
          <TabsTrigger value="commercial" className="text-xs">
            Commercial
          </TabsTrigger>
          <TabsTrigger value="risks" className="text-xs">
            Risk
          </TabsTrigger>
          <TabsTrigger value="report" className="text-xs">
            Closure report
          </TabsTrigger>
          <TabsTrigger value="activity" className="text-xs">
            Activity
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-3 space-y-4">
          <Panel
            title="Event lifecycle"
            description="Configurable stage sequence. Moving the stage is audited; it does not automatically approve budgets or contracts."
          >
            <div className="scrollbar-thin flex gap-1 overflow-x-auto pb-1">
              {EVENT_STAGES.map((stage, index) => (
                <button
                  key={stage.value}
                  type="button"
                  disabled={!canWrite}
                  onClick={async () => {
                    try {
                      await advance({
                        eventId: id as never,
                        stage: stage.value,
                      });
                      toast.success(`Lifecycle set to ${stage.label}`);
                    } catch (err) {
                      toast.error(
                        err instanceof Error
                          ? err.message
                          : "Could not set stage",
                      );
                    }
                  }}
                  className={cn(
                    "shrink-0 rounded border px-2 py-1 text-[11.5px] whitespace-nowrap",
                    index === stageIndex
                      ? "border-[#145C46] bg-[#145C46] text-[#F2F6F3]"
                      : index < stageIndex
                        ? "border-[#1F5F8B]/30 bg-[#1F5F8B]/8 text-[#174B6E] dark:text-[#A8CDEA]"
                        : "border-border text-muted-foreground hover:border-foreground/30",
                  )}
                >
                  {index + 1}. {stage.label}
                </button>
              ))}
            </div>
          </Panel>

          <div className="grid gap-4 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <Panel title="Event brief">
                <div className="grid gap-4 sm:grid-cols-2">
                  <KeyValue label="Theme" value={(e.theme as string) ?? "—"} />
                  <KeyValue
                    label="Audience"
                    value={(e.audience as string) ?? "—"}
                  />
                  <KeyValue
                    label="Objectives"
                    value={
                      <span className="leading-6">
                        {(e.objectives as string) ?? "Not recorded"}
                      </span>
                    }
                  />
                  <KeyValue
                    label="Stakeholders"
                    value={
                      <span className="leading-6">
                        {(e.stakeholders as string) ?? "Not recorded"}
                      </span>
                    }
                  />
                </div>
                <div className="mt-3 border-t border-border pt-3">
                  <KeyValue
                    label="Description"
                    value={
                      <span className="leading-6">
                        {(e.description as string) ??
                          "No description recorded."}
                      </span>
                    }
                  />
                </div>
              </Panel>

              <Panel
                title="Planning checklist"
                description="Apply a reusable checklist by event category. This generates standard tasks, milestones and an initial run of show."
                actions={
                  canWrite ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5"
                      onClick={async () => {
                        try {
                          await applyPlaybook({ eventId: id as never });
                          toast.success("Planning playbook applied");
                        } catch (err) {
                          toast.error(
                            err instanceof Error
                              ? err.message
                              : "Could not apply playbook",
                          );
                        }
                      }}
                    >
                      <Sparkles className="size-3.5" /> Apply playbook
                    </Button>
                  ) : undefined
                }
              >
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <p className="label-eyebrow mb-1 text-muted-foreground">
                      Open tasks
                    </p>
                    <p className="font-display text-xl font-semibold">
                      {(tasks ?? []).filter((t) => t.status !== "done").length}
                    </p>
                    <p className="text-[11.5px] text-muted-foreground">
                      {
                        (tasks ?? []).filter(
                          (t) =>
                            t.dueDate &&
                            Number(t.dueDate) < Date.now() &&
                            t.status !== "done",
                        ).length
                      }{" "}
                      overdue
                    </p>
                  </div>
                  <div>
                    <p className="label-eyebrow mb-1 text-muted-foreground">
                      Milestones
                    </p>
                    <p className="font-display text-xl font-semibold">
                      {
                        (milestones ?? []).filter(
                          (m) =>
                            !["complete", "completed"].includes(
                              String(m.status),
                            ),
                        ).length
                      }
                    </p>
                    <p className="text-[11.5px] text-muted-foreground">
                      remaining of {(milestones ?? []).length}
                    </p>
                  </div>
                </div>
              </Panel>

              <Panel title="Activity">
                <ActivityFeed recordType="events" recordId={id!} />
              </Panel>
            </div>

            <div className="space-y-4 lg:col-span-5">
              <Panel title="Readiness snapshot">
                <div className="space-y-2.5">
                  {[
                    {
                      label: "Speakers confirmed",
                      value: `${confirmedSpeakers}/${(eventSpeakers ?? []).length}`,
                      flagged: confirmedSpeakers < (eventSpeakers ?? []).length,
                    },
                    {
                      label: "Run of show entries",
                      value: String(runs.length),
                      flagged: runs.length === 0,
                    },
                    {
                      label: "Registration confirmed",
                      value: guestsAllowed
                        ? `${confirmedRegistrations}`
                        : "Restricted",
                      flagged: guestsAllowed && confirmedRegistrations === 0,
                    },
                    {
                      label: "Sponsor deliverables outstanding",
                      value: sponsorsAllowed
                        ? String(outstandingDeliverables.length)
                        : "Restricted",
                      flagged:
                        sponsorsAllowed && outstandingDeliverables.length > 0,
                    },
                    {
                      label: "Open risks",
                      value: riskAllowed
                        ? String(
                            (risks ?? []).filter((r) => r.status !== "closed")
                              .length,
                          )
                        : "Restricted",
                      flagged:
                        riskAllowed &&
                        (risks ?? []).some((r) => Number(r.score) >= 12),
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center justify-between border-b border-border pb-1.5 text-[11px] last:border-0"
                    >
                      <span className="text-muted-foreground">
                        {item.label}
                      </span>
                      <span
                        className={cn(
                          "font-medium tabular-nums",
                          item.flagged
                            ? "text-amber-700 dark:text-amber-400"
                            : "",
                        )}
                      >
                        {item.value}
                      </span>
                    </div>
                  ))}
                </div>
              </Panel>

              <Panel title="Connected delivery">
                <div className="space-y-1.5 text-[11px]">
                  {projectName && (
                    <button
                      type="button"
                      onClick={() => navigate(`/projects/${e.projectId}`)}
                      className="flex w-full justify-between hover:text-[#1F5F8B]"
                    >
                      <span>Project</span>
                      <span className="truncate text-muted-foreground">
                        {projectName as string} →
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => navigate("/properties")}
                    className="flex w-full justify-between hover:text-[#1F5F8B]"
                  >
                    <span>Event property</span>
                    <span className="text-muted-foreground">
                      {e.propertyId
                        ? "View property →"
                        : "Not a property event"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/guests?event=${id}`)}
                    className="flex w-full justify-between hover:text-[#1F5F8B]"
                  >
                    <span>Registration & check-in</span>
                    <span className="text-muted-foreground">
                      {guestsAllowed
                        ? `${registrations?.length ?? 0} guests →`
                        : "Restricted"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate("/suppliers")}
                    className="flex w-full justify-between hover:text-[#1F5F8B]"
                  >
                    <span>Venue and suppliers</span>
                    <span className="text-muted-foreground">{venueName} →</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate("/finance")}
                    className="flex w-full justify-between hover:text-[#1F5F8B]"
                  >
                    <span>Event financials</span>
                    <span className="text-muted-foreground">
                      {financeAllowed ? "Open →" : "Restricted"}
                    </span>
                  </button>
                </div>
              </Panel>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="plan" className="mt-3 space-y-4">
          <Panel
            title="Event tasks"
            actions={
              canWrite ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setTaskOpen(true)}
                >
                  <Plus className="mr-1 size-3.5" /> Task
                </Button>
              ) : undefined
            }
            bodyClassName="p-0"
          >
            <div className="divide-y divide-border">
              {(tasks ?? []).map((task) => (
                <div
                  key={task._id as string}
                  className="flex items-center gap-2.5 px-4 py-2.5"
                >
                  <button
                    type="button"
                    aria-label="Toggle task"
                    disabled={!canWrite}
                    onClick={async () => {
                      try {
                        await update({
                          entity: "tasks",
                          id: task._id,
                          values: {
                            status: task.status === "done" ? "todo" : "done",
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
                      <CheckCircle2 className="size-4 text-emerald-600" />
                    ) : (
                      <Circle className="size-4 text-muted-foreground/50" />
                    )}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        "text-xs font-medium",
                        task.status === "done" &&
                          "line-through text-muted-foreground",
                      )}
                    >
                      {task.title as string}
                    </p>
                    <p className="text-[11.5px] text-muted-foreground">
                      {task.dueDate
                        ? date(task.dueDate as number)
                        : "No due date"}{" "}
                      · {titleCase(task.priority as string)}
                    </p>
                  </div>
                  <StatusPill value={task.status as string} />
                </div>
              ))}
              {(tasks ?? []).length === 0 && (
                <div className="px-4 py-10 text-center">
                  <p className="text-xs text-muted-foreground">
                    No tasks yet. Apply the planning playbook from the overview
                    tab.
                  </p>
                </div>
              )}
            </div>
          </Panel>

          <Panel
            title="Event milestones"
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
              {(milestones ?? []).map((milestone) => (
                <div
                  key={milestone._id as string}
                  className="flex items-center gap-3 px-4 py-2.5"
                >
                  <CheckCircle2
                    className={cn(
                      "size-4",
                      ["complete", "completed"].includes(
                        String(milestone.status),
                      )
                        ? "text-emerald-600"
                        : "text-muted-foreground/40",
                    )}
                  />
                  <p className="min-w-0 flex-1 text-xs">
                    {milestone.title as string}
                  </p>
                  <span className="text-[11.5px] text-muted-foreground">
                    {date(milestone.dueDate as number)}
                  </span>
                  <StatusPill value={milestone.status as string} />
                </div>
              ))}
              {(milestones ?? []).length === 0 && (
                <p className="px-4 py-8 text-center text-xs text-muted-foreground">
                  No milestones recorded.
                </p>
              )}
            </div>
          </Panel>
        </TabsContent>

        <TabsContent value="programme" className="mt-3">
          <Panel
            title="Programme"
            description="Sessions can span multiple days and rooms. Programme export uses the current records."
            actions={
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() =>
                    printHtml(
                      `Programme · ${e.title}`,
                      `<div class="grid"><div><div class="label">Event</div>${escapeHtml(e.title)}</div><div><div class="label">Dates</div>${escapeHtml(date(e.startDate))}${e.endDate !== e.startDate ? ` – ${escapeHtml(date(e.endDate))}` : ""}</div></div>
                      <h2>Programme</h2>
                      <table><thead><tr><th>Day</th><th>Time</th><th>Session</th><th>Format</th><th>Room</th><th>Speakers</th><th>Status</th></tr></thead><tbody>
                      ${(sessions ?? []).map((s) => `<tr><td>${escapeHtml(s.day ?? 1)}</td><td>${escapeHtml(s.startTime)}–${escapeHtml(s.endTime)}</td><td>${escapeHtml(s.title)}</td><td>${escapeHtml(s.format ?? "—")}</td><td>${escapeHtml(s.room ?? "—")}</td><td>${escapeHtml(String(s.moderatorId ?? ""))}</td><td>${escapeHtml(s.status)}</td></tr>`).join("")}
                      </tbody></table>
                      <div class="notice">Draft programme generated from GatherOS. Speaker names and times must be confirmed before public release.</div>`,
                    )
                  }
                >
                  <Printer className="size-3.5" /> Export PDF
                </Button>
                {canWrite && (
                  <Button size="sm" onClick={() => setSessionOpen(true)}>
                    <Plus className="mr-1 size-3.5" /> Session
                  </Button>
                )}
              </div>
            }
            bodyClassName="p-0"
          >
            <div className="divide-y divide-border">
              {(sessions ?? [])
                .sort(
                  (a, b) =>
                    Number(a.day ?? 1) - Number(b.day ?? 1) ||
                    String(a.startTime).localeCompare(String(b.startTime)),
                )
                .map((session) => (
                  <div
                    key={session._id as string}
                    className="flex flex-wrap items-center gap-2 px-4 py-2.5"
                  >
                    <span className="w-10 text-[11.5px] text-muted-foreground">
                      Day {session.day ?? 1}
                    </span>
                    <span className="w-24 font-mono text-[11.5px]">
                      {session.startTime as string}–{session.endTime as string}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium">
                        {session.title as string}
                      </p>
                      <p className="text-[11.5px] text-muted-foreground">
                        {titleCase(session.format as string)} ·{" "}
                        {(session.room as string) ?? "Room not set"}
                      </p>
                    </div>
                    <StatusPill value={session.status as string} />
                  </div>
                ))}
              {(sessions ?? []).length === 0 && (
                <p className="px-4 py-8 text-center text-xs text-muted-foreground">
                  No sessions recorded. Add the first programme session.
                </p>
              )}
            </div>
          </Panel>
        </TabsContent>

        <TabsContent value="runsheet" className="mt-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium">
                Run of show · version{" "}
                {runs.length
                  ? Math.max(...runs.map((r) => Number(r.version ?? 1)))
                  : 0}
              </p>
              <p className="text-[11.5px] text-muted-foreground">
                Reordering and status changes increment the entry version and
                are recorded in the event activity.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={printRunSheet}
              >
                <Printer className="size-3.5" /> Print run sheet
              </Button>
              {canWrite && (
                <Button
                  size="sm"
                  className="gap-1.5"
                  onClick={() => setRunSheetOpen(true)}
                >
                  <Plus className="size-3.5" /> Entry
                </Button>
              )}
            </div>
          </div>
          <div className="overflow-x-auto border border-border bg-card">
            <table className="w-full min-w-[900px] text-[11px]">
              <thead className="border-b border-border bg-muted/40 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-2 py-2">#</th>
                  <th className="px-2 py-2">Time</th>
                  <th className="px-2 py-2">Duration</th>
                  <th className="px-2 py-2">Activity</th>
                  <th className="px-2 py-2">Owner</th>
                  <th className="px-2 py-2">Location</th>
                  <th className="px-2 py-2">Technical / cues</th>
                  <th className="px-2 py-2">Status</th>
                  <th className="px-2 py-2">Order</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {runs.map((row, index) => (
                  <tr
                    key={row._id as string}
                    className={cn(
                      row.status === "in_progress" && "bg-[#1F5F8B]/6",
                    )}
                  >
                    <td className="px-2 py-2 tabular-nums">
                      {row.sequence as number}
                    </td>
                    <td className="px-2 py-2 whitespace-nowrap font-mono text-[11.5px]">
                      {row.startTime as string}–{row.endTime as string}
                    </td>
                    <td className="px-2 py-2 whitespace-nowrap text-muted-foreground">
                      {duration(String(row.startTime), String(row.endTime))}
                    </td>
                    <td className="px-2 py-2">
                      <p className="font-medium">{row.activity as string}</p>
                      {row.notes && (
                        <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                          {row.notes as string}
                        </p>
                      )}
                    </td>
                    <td className="px-2 py-2 text-muted-foreground">
                      {(row.owner as string) ?? "—"}
                    </td>
                    <td className="px-2 py-2 text-muted-foreground">
                      {(row.location as string) ?? "—"}
                    </td>
                    <td className="px-2 py-2 text-[11.5px] text-muted-foreground">
                      {(row.technicalCue as string) ?? "—"}
                      {row.lightingCue && (
                        <span className="block">
                          LX: {row.lightingCue as string}
                        </span>
                      )}
                      {row.soundCue && (
                        <span className="block">
                          SND: {row.soundCue as string}
                        </span>
                      )}
                      {row.visualCue && (
                        <span className="block">
                          VIS: {row.visualCue as string}
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-2">
                      <select
                        value={row.status as string}
                        onChange={async (event) => {
                          try {
                            await update({
                              entity: "runSheetEntries",
                              id: row._id,
                              values: {
                                status: event.target.value,
                                version: Number(row.version) + 1,
                              },
                            });
                          } catch (err) {
                            toast.error(
                              err instanceof Error
                                ? err.message
                                : "Could not update run sheet",
                            );
                          }
                        }}
                        className="h-6 rounded border border-border bg-transparent px-1 text-[11px] disabled:opacity-60"
                        aria-label="Run sheet status"
                        disabled={!canWrite}
                      >
                        {[
                          "scheduled",
                          "in_progress",
                          "done",
                          "delayed",
                          "cancelled",
                        ].map((s) => (
                          <option key={s} value={s}>
                            {titleCase(s)}
                          </option>
                        ))}
                      </select>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">
                        v{row.version as number}
                      </p>
                    </td>
                    <td className="px-2 py-2">
                      <div className="flex gap-0.5">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="size-5"
                          disabled={!canWrite || index === 0}
                          onClick={() => moveRunSheet(row, -1)}
                          aria-label="Move up"
                        >
                          ↑
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="size-5"
                          disabled={!canWrite || index === runs.length - 1}
                          onClick={() => moveRunSheet(row, 1)}
                          aria-label="Move down"
                        >
                          ↓
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {runs.length === 0 && (
                  <tr>
                    <td
                      colSpan={9}
                      className="px-3 py-8 text-center text-muted-foreground"
                    >
                      No run of show entries. Apply the planning playbook or add
                      the first entry.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="speakers" className="mt-3">
          {!talentAllowed ? (
            <Panel title="Speaker records restricted">
              <p className="text-xs text-muted-foreground">
                Your role can access event operations but not the talent
                database. Access is enforced server-side.
              </p>
            </Panel>
          ) : (
            <Panel
              title="Event speakers and talent"
              actions={
                canWrite ? (
                  <Button size="sm" onClick={() => setSpeakerOpen(true)}>
                    <Plus className="mr-1 size-3.5" /> Link speaker
                  </Button>
                ) : undefined
              }
              bodyClassName="p-0"
            >
              <div className="divide-y divide-border">
                {(eventSpeakers ?? []).map((link) => (
                  <div
                    key={link._id as string}
                    className="flex flex-wrap items-center gap-2 px-4 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium">
                        {speakerName(link.speakerId)}
                      </p>
                      <p className="text-[11.5px] text-muted-foreground">
                        {titleCase(link.role as string)} · fee{" "}
                        {KES(link.fee as number)} · presentation{" "}
                        {(link.presentationStatus as string) ?? "not submitted"}
                      </p>
                    </div>
                    <StatusPill value={link.status as string} />
                    <select
                      value={link.status as string}
                      onChange={async (event) => {
                        try {
                          await update({
                            entity: "eventSpeakers",
                            id: link._id,
                            values: { status: event.target.value },
                          });
                        } catch (err) {
                          toast.error(
                            err instanceof Error
                              ? err.message
                              : "Could not update speaker",
                          );
                        }
                      }}
                      className="h-6 rounded border border-border bg-transparent px-1 text-[11px] disabled:opacity-60"
                      aria-label="Speaker status"
                      disabled={!canWrite}
                    >
                      {["identified", "invited", "confirmed", "declined"].map(
                        (s) => (
                          <option key={s} value={s}>
                            {titleCase(s)}
                          </option>
                        ),
                      )}
                    </select>
                  </div>
                ))}
                {(eventSpeakers ?? []).length === 0 && (
                  <p className="px-4 py-8 text-center text-xs text-muted-foreground">
                    No speakers linked to this event.
                  </p>
                )}
              </div>
            </Panel>
          )}
        </TabsContent>

        <TabsContent value="guests" className="mt-3">
          {!guestsAllowed ? (
            <Panel title="Guest records restricted">
              <p className="text-xs text-muted-foreground">
                Your role cannot view registration or guest details. Access is
                enforced server-side.
              </p>
            </Panel>
          ) : (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <MetricTile
                  label="Registered"
                  value={num(registrations?.length)}
                />
                <MetricTile
                  label="Checked in"
                  value={num(checkedIn)}
                  tone={checkedIn > 0 ? "positive" : "neutral"}
                />
                <MetricTile
                  label="Expected"
                  value={num(e.expectedAttendance)}
                />
                <MetricTile
                  label="Payment pending"
                  value={num(
                    (registrations ?? []).filter(
                      (r) => r.paymentStatus === "pending",
                    ).length,
                  )}
                  tone="warning"
                />
              </div>
              <Panel
                title="Guest register"
                actions={
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => navigate(`/guests?event=${id}`)}
                  >
                    Open registration module
                  </Button>
                }
                bodyClassName="p-0"
              >
                <div className="max-h-[360px] divide-y divide-border overflow-y-auto">
                  {(registrations ?? []).slice(0, 30).map((registration) => (
                    <div
                      key={registration._id as string}
                      className="flex items-center gap-2 px-4 py-2 text-[11px]"
                    >
                      <span className="min-w-0 flex-1 truncate">
                        {registration.guestName as string}
                      </span>
                      <span className="hidden text-[11.5px] text-muted-foreground sm:inline">
                        {(registration.organisation as string) ?? "—"}
                      </span>
                      <StatusPill value={registration.status as string} />
                      {registration.checkInAt && (
                        <span className="text-[11px] text-muted-foreground">
                          {dateTime(registration.checkInAt as number)}
                        </span>
                      )}
                    </div>
                  ))}
                  {(registrations ?? []).length === 0 && (
                    <p className="px-4 py-8 text-center text-xs text-muted-foreground">
                      No registrations recorded.
                    </p>
                  )}
                </div>
              </Panel>
            </div>
          )}
        </TabsContent>

        <TabsContent value="commercial" className="mt-3 space-y-4">
          {!financeAllowed && !sponsorsAllowed ? (
            <Panel title="Commercial records restricted">
              <p className="text-xs text-muted-foreground">
                Finance and sponsor records are not available to your role.
              </p>
            </Panel>
          ) : (
            <>
              {financeAllowed && (
                <Panel
                  title="Event budget"
                  description="Approved budget lines, committed cost and actual expenditure."
                  bodyClassName="p-0"
                >
                  <div className="grid grid-cols-3 divide-x divide-border border-b border-border">
                    <div className="p-3">
                      <p className="text-[11px] uppercase text-muted-foreground">
                        Approved
                      </p>
                      <p className="font-display text-lg font-semibold">
                        {KES(budgetTotal, true)}
                      </p>
                    </div>
                    <div className="p-3">
                      <p className="text-[11px] uppercase text-muted-foreground">
                        Committed
                      </p>
                      <p className="font-display text-lg font-semibold">
                        {KES(committed, true)}
                      </p>
                    </div>
                    <div className="p-3">
                      <p className="text-[11px] uppercase text-muted-foreground">
                        Actual
                      </p>
                      <p className="font-display text-lg font-semibold">
                        {KES(actual, true)}
                      </p>
                    </div>
                  </div>
                  <div className="divide-y divide-border">
                    {budgetLines.map((line) => (
                      <div
                        key={line._id as string}
                        className="flex items-center gap-3 px-4 py-2 text-[11px]"
                      >
                        <span className="min-w-0 flex-1 truncate">
                          {line.category as string}
                        </span>
                        <span className="tabular-nums text-muted-foreground">
                          {KES(Number(line.actual), true)} /{" "}
                          {KES(Number(line.planned), true)}
                        </span>
                      </div>
                    ))}
                    {budgetLines.length === 0 && (
                      <p className="px-4 py-6 text-center text-xs text-muted-foreground">
                        No budget lines recorded for this event.
                      </p>
                    )}
                  </div>
                </Panel>
              )}
              {sponsorsAllowed && (
                <Panel title="Sponsorships & fulfilment" bodyClassName="p-0">
                  <div className="divide-y divide-border">
                    {(sponsorships ?? []).map((sponsorship) => (
                      <div
                        key={sponsorship._id as string}
                        className="px-4 py-3"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-xs font-medium">
                            {sponsorName(sponsorship.sponsorId)}
                          </p>
                          <span className="text-[11.5px] text-muted-foreground">
                            {titleCase(sponsorship.contributionType as string)}{" "}
                            · {KES(sponsorship.amount as number)} ·{" "}
                            {KES(sponsorship.paidAmount as number)} received
                          </span>
                          <StatusPill value={sponsorship.status as string} />
                        </div>
                        <div className="mt-2 grid gap-1 sm:grid-cols-2">
                          {(sponsorship.deliverables ?? []).map(
                            (deliverable: any, index: number) => (
                              <div
                                key={`${deliverable.benefit}-${index}`}
                                className="flex items-center justify-between gap-2 border border-border px-2 py-1 text-[11.5px]"
                              >
                                <span className="truncate">
                                  {deliverable.benefit}
                                </span>
                                <select
                                  value={deliverable.status}
                                  onChange={async (event) => {
                                    try {
                                      await setDeliverable({
                                        sponsorshipId: sponsorship._id,
                                        index,
                                        status: event.target.value as
                                          | "promised"
                                          | "in_progress"
                                          | "delivered",
                                      });
                                    } catch (err) {
                                      toast.error(
                                        err instanceof Error
                                          ? err.message
                                          : "Could not update deliverable",
                                      );
                                    }
                                  }}
                                  className="h-5 rounded border border-border bg-transparent px-1 text-[11px]"
                                  aria-label={`Fulfilment status for ${deliverable.benefit}`}
                                >
                                  {["promised", "in_progress", "delivered"].map(
                                    (s) => (
                                      <option key={s} value={s}>
                                        {titleCase(s)}
                                      </option>
                                    ),
                                  )}
                                </select>
                              </div>
                            ),
                          )}
                        </div>
                      </div>
                    ))}
                    {(sponsorships ?? []).length === 0 && (
                      <p className="px-4 py-6 text-center text-xs text-muted-foreground">
                        No sponsorships linked to this event.
                      </p>
                    )}
                  </div>
                </Panel>
              )}
              {financeAllowed && (
                <div className="grid gap-4 lg:grid-cols-2">
                  <Panel title="Invoices" bodyClassName="p-0">
                    {(invoices ?? []).map((invoice) => (
                      <div
                        key={invoice._id as string}
                        className="flex items-center gap-2 border-b border-border px-3 py-2 text-[11px] last:border-0"
                      >
                        <span className="font-mono text-[11.5px]">
                          {invoice.number as string}
                        </span>
                        <span className="ml-auto tabular-nums">
                          {KES(Number(invoice.total), true)}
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
                    {(expenses ?? []).map((expense) => (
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
                      </div>
                    ))}
                    {(expenses ?? []).length === 0 && (
                      <p className="px-3 py-6 text-center text-[11.5px] text-muted-foreground">
                        No expenses linked.
                      </p>
                    )}
                  </Panel>
                </div>
              )}
              {procurementAllowed && (
                <Panel title="Suppliers & purchase orders" bodyClassName="p-0">
                  {(purchaseOrders ?? []).map((po) => (
                    <div
                      key={po._id as string}
                      className="flex items-center gap-2 border-b border-border px-3 py-2 text-[11px] last:border-0"
                    >
                      <span className="font-mono text-[11.5px]">
                        {po.ref as string}
                      </span>
                      <span>{supplierName(po.supplierId)}</span>
                      <span className="ml-auto tabular-nums">
                        {KES(Number(po.total), true)}
                      </span>
                      <StatusPill value={po.status as string} />
                    </div>
                  ))}
                  {(purchaseOrders ?? []).length === 0 && (
                    <p className="px-3 py-6 text-center text-[11.5px] text-muted-foreground">
                      No purchase orders linked to this event.
                    </p>
                  )}
                </Panel>
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="risks" className="mt-3 space-y-4">
          {!riskAllowed ? (
            <Panel title="Risk records restricted">
              <p className="text-xs text-muted-foreground">
                Your role cannot access the risk register or incident records.
              </p>
            </Panel>
          ) : (
            <>
              <Panel
                title="Event risk register"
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
                      className="flex items-start gap-2 px-4 py-2.5"
                    >
                      <ShieldAlert
                        className={cn(
                          "mt-0.5 size-4",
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
                        <p className="text-[11.5px] text-muted-foreground">
                          {(risk.mitigation as string) ??
                            "No mitigation recorded."}
                        </p>
                      </div>
                      <span className="font-display text-base font-semibold tabular-nums">
                        {risk.score as number}
                      </span>
                      <StatusPill value={risk.status as string} />
                    </div>
                  ))}
                  {(risks ?? []).length === 0 && (
                    <p className="px-4 py-8 text-center text-xs text-muted-foreground">
                      No risks recorded for this event.
                    </p>
                  )}
                </div>
              </Panel>
              <Panel title="Incident log" bodyClassName="p-0">
                {(incidents ?? []).map((incident) => (
                  <div
                    key={incident._id as string}
                    className="border-b border-border px-4 py-2.5 last:border-0"
                  >
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-medium">
                        {incident.type as string}
                      </p>
                      <StatusPill value={incident.severity as string} />
                      <span className="ml-auto text-[11.5px] text-muted-foreground">
                        {dateTime(incident.occurredAt as number)}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {incident.description as string}
                    </p>
                  </div>
                ))}
                {(incidents ?? []).length === 0 && (
                  <p className="px-4 py-6 text-center text-xs text-muted-foreground">
                    No incidents recorded.
                  </p>
                )}
              </Panel>
            </>
          )}
        </TabsContent>

        <TabsContent value="report" className="mt-3">
          <Panel
            title="Event closure report"
            description="Compiled from verified event, programme, attendance, financial, sponsorship and risk records. Outcomes and lessons require human sign-off."
            actions={
              <Button
                size="sm"
                className="gap-1.5"
                onClick={printClosureReport}
              >
                <Printer className="size-3.5" /> Print / export PDF
              </Button>
            }
          >
            <div className="space-y-4 text-xs leading-6">
              <div className="grid gap-4 border-b border-border pb-4 sm:grid-cols-3">
                <KeyValue label="Event" value={e.title as string} />
                <KeyValue label="Date" value={date(e.startDate)} />
                <KeyValue label="Venue" value={venueName} />
                <KeyValue
                  label="Expected attendance"
                  value={num(e.expectedAttendance)}
                />
                <KeyValue
                  label="Registered"
                  value={
                    guestsAllowed ? num(registrations?.length) : "Restricted"
                  }
                />
                <KeyValue
                  label="Checked in"
                  value={guestsAllowed ? num(checkedIn) : "Restricted"}
                />
              </div>
              <div>
                <h3 className="label-eyebrow text-muted-foreground">
                  Programme delivered
                </h3>
                <p>
                  {(sessions ?? []).length} sessions recorded,{" "}
                  {
                    (sessions ?? []).filter((s) => s.status === "delivered")
                      .length
                  }{" "}
                  marked delivered.
                </p>
              </div>
              <div>
                <h3 className="label-eyebrow text-muted-foreground">
                  Financial performance
                </h3>
                <p>
                  {financeAllowed
                    ? `Approved budget ${KES(budgetTotal)}; committed ${KES(committed)}; actual recorded ${KES(actual)}; variance ${KES(budgetTotal - actual)}.`
                    : "Financial records are restricted for your role."}
                </p>
              </div>
              <div>
                <h3 className="label-eyebrow text-muted-foreground">
                  Sponsors and partners
                </h3>
                <p>
                  {sponsorsAllowed
                    ? `${(sponsorships ?? []).length} commitments; ${outstandingDeliverables.length} deliverables outstanding.`
                    : "Sponsorship records are restricted."}
                </p>
              </div>
              <div>
                <h3 className="label-eyebrow text-muted-foreground">
                  Risks and incidents
                </h3>
                <p>
                  {riskAllowed
                    ? `${(risks ?? []).length} risks; ${(incidents ?? []).length} incidents recorded.`
                    : "Risk records are restricted."}
                </p>
              </div>
              <div>
                <h3 className="label-eyebrow text-muted-foreground">
                  Evaluation
                </h3>
                <p>
                  {mneAllowed
                    ? (evaluations ?? []).length
                      ? (evaluations ?? [])
                          .map(
                            (evaluation) =>
                              `${evaluation.title as string}: ${evaluation.responses ?? 0} responses${evaluation.averageScore ? `, average ${evaluation.averageScore}` : ""}`,
                          )
                          .join(" · ")
                      : "No evaluation recorded. Attendance is not presented as evidence of impact."
                    : "Evaluation records are restricted."}
                </p>
              </div>
              <div className="border border-[#2F7D5F]/40 bg-[#2F7D5F]/8 px-3 py-2 text-[11.5px] leading-5 text-[#1F5F46] dark:text-[#A8D8C4]">
                Draft report. Outcomes, lessons learned and recommendations are
                not inferred — add them through the evaluation and reporting
                workflow before submitting to a client or partner.
              </div>
            </div>
          </Panel>
        </TabsContent>

        <TabsContent value="activity" className="mt-3">
          <Panel title="Event activity & announcements">
            <ActivityFeed recordType="events" recordId={id!} />
          </Panel>
        </TabsContent>
      </Tabs>

      <FormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        title="Edit event"
        fields={eventFields}
        initialValues={e}
        wide
        onSubmit={async (values) => {
          await update({
            entity: "events",
            id: id!,
            values: { ...values, updatedAt: Date.now() },
          });
          toast.success("Event updated");
        }}
      />
      <FormDialog
        open={taskOpen}
        onOpenChange={setTaskOpen}
        title="Add event task"
        fields={taskFields}
        onSubmit={async (values) => {
          await create({
            entity: "tasks",
            values: { ...values, eventId: id, projectId: e.projectId },
          });
          toast.success("Task added");
        }}
      />
      <FormDialog
        open={milestoneOpen}
        onOpenChange={setMilestoneOpen}
        title="Add event milestone"
        fields={milestoneFields}
        onSubmit={async (values) => {
          await create({
            entity: "milestones",
            values: {
              ...values,
              eventId: id,
              projectId: e.projectId,
              dueDate: values.dueDate ?? Date.now(),
            },
          });
          toast.success("Milestone added");
        }}
      />
      <FormDialog
        open={sessionOpen}
        onOpenChange={setSessionOpen}
        title="Add programme session"
        fields={sessionFields}
        onSubmit={async (values) => {
          await create({
            entity: "sessions",
            values: {
              ...values,
              eventId: id,
              speakerIds: values.speakerIds ? [values.speakerIds] : [],
            },
          });
          toast.success("Session added");
        }}
      />
      <FormDialog
        open={runSheetOpen}
        onOpenChange={setRunSheetOpen}
        title="Add run of show entry"
        fields={runFields}
        wide
        onSubmit={async (values) => {
          await create({
            entity: "runSheetEntries",
            values: {
              ...values,
              eventId: id,
              sequence: runs.length + 1,
              version: 1,
            },
          });
          toast.success("Run sheet entry added");
        }}
      />
      <FormDialog
        open={speakerOpen}
        onOpenChange={setSpeakerOpen}
        title="Link speaker to event"
        fields={speakerFields}
        onSubmit={async (values) => {
          await create({
            entity: "eventSpeakers",
            values: { ...values, eventId: id },
          });
          toast.success("Speaker linked");
        }}
      />
      <FormDialog
        open={riskOpen}
        onOpenChange={setRiskOpen}
        title="Add event risk"
        fields={riskFields}
        onSubmit={async (values) => {
          await create({ entity: "risks", values: { ...values, eventId: id } });
          toast.success("Risk recorded");
        }}
      />
    </div>
  );
}
