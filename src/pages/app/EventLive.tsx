import { FormDialog, StatusPill, type FormField } from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/convex/_generated/api";
import { date, dateTime, num, titleCase } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Megaphone,
  RadioTower,
  ScanLine,
  ShieldAlert,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { toast } from "sonner";

const toMinutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

export default function EventLive() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [now, setNow] = useState(Date.now());
  const [search, setSearch] = useState("");
  const [incidentOpen, setIncidentOpen] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const event = useQuery(api.records.get, id ? { entity: "events", id } : "skip");
  const runSheet = useQuery(api.records.list, id ? { entity: "runSheetEntries", filters: [{ field: "eventId", value: id }] } : "skip");
  const access = useQuery(api.admin.myAccess);
  const guestsAllowed = Boolean(access?.modules.guests.read);
  const talentAllowed = Boolean(access?.modules.talent.read);
  const riskAllowed = Boolean(access?.modules.risk.read);
  const procurementAllowed = Boolean(access?.modules.procurement.read);
  const canWrite = Boolean(access?.modules.events.write);
  const canCheckIn = Boolean(access?.modules.guests.write);
  const canRecordIncident = Boolean(access?.modules.risk.write);
  const registrations = useQuery(api.records.list, id && guestsAllowed ? { entity: "registrations", filters: [{ field: "eventId", value: id }] } : "skip");
  const tasks = useQuery(api.records.list, id ? { entity: "tasks", filters: [{ field: "eventId", value: id }] } : "skip");
  const eventSpeakers = useQuery(api.records.list, id && talentAllowed ? { entity: "eventSpeakers", filters: [{ field: "eventId", value: id }] } : "skip");
  const speakers = useQuery(api.records.list, talentAllowed ? { entity: "speakers" } : "skip");
  const incidents = useQuery(api.records.list, id && riskAllowed ? { entity: "incidents", filters: [{ field: "eventId", value: id }] } : "skip");
  const purchaseOrders = useQuery(api.records.list, id && procurementAllowed ? { entity: "purchaseOrders", filters: [{ field: "eventId", value: id }] } : "skip");
  const directory = useQuery(api.admin.directory);
  const lookups = useQuery(api.overview.lookups);
  const activity = useQuery(api.records.activity, id ? { recordType: "events", recordId: id } : "skip");
  const update = useMutation(api.records.update);
  const checkIn = useMutation(api.workflows.checkIn);
  const create = useMutation(api.records.create);
  const addComment = useMutation(api.records.addComment);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const runs = useMemo(
    () => (runSheet ?? []).slice().sort((a, b) => Number(a.sequence) - Number(b.sequence)),
    [runSheet],
  );
  const nowMinutes = new Date(now).getHours() * 60 + new Date(now).getMinutes();
  const flagged = runs.find((r) => r.status === "in_progress");
  const timed = runs.find((r) => toMinutes(String(r.startTime)) <= nowMinutes && toMinutes(String(r.endTime)) > nowMinutes);
  const current = flagged ?? timed;
  const next = runs.find((r) => toMinutes(String(r.startTime)) > nowMinutes && ["scheduled", "delayed"].includes(String(r.status)));
  const nextStart = next ? new Date(now) : null;
  if (nextStart && next) {
    const [h, m] = String(next.startTime).split(":").map(Number);
    nextStart.setHours(h || 0, m || 0, 0, 0);
  }
  const diff = nextStart ? Math.max(nextStart.getTime() - now, 0) : 0;
  const countdown = `${String(Math.floor(diff / 3_600_000)).padStart(2, "0")}:${String(Math.floor((diff % 3_600_000) / 60_000)).padStart(2, "0")}:${String(Math.floor((diff % 60_000) / 1000)).padStart(2, "0")}`;

  const peopleName = (userId: unknown) => (directory ?? []).find((u) => u._id === userId)?.name ?? "Unassigned";
  const speakerName = (speakerId: unknown) => (speakers ?? []).find((s) => s._id === speakerId)?.name ?? "Speaker";
  const venueName = (lookups?.venues ?? []).find((v) => v._id === event?.venueId)?.name ?? "Venue not set";

  const confirmed = (eventSpeakers ?? []).filter((s) => s.status === "confirmed").length;
  const checkedIn = (registrations ?? []).filter((r) => r.checkInAt).length;
  const registered = (registrations ?? []).filter((r) => ["registered", "approved", "checked_in"].includes(String(r.status))).length;
  const deliveredPos = (purchaseOrders ?? []).filter((p) => ["delivered", "paid"].includes(String(p.status))).length;
  const technicalDone = runs.filter((r) => ["done"].includes(String(r.status))).length;
  const liveTasks = (tasks ?? []).filter((t) => ["in_progress", "blocked", "review"].includes(String(t.status)));
  const guestSearch = search.trim().toLowerCase();
  const guestList = (registrations ?? [])
    .filter((r) => !guestSearch || String(r.guestName).toLowerCase().includes(guestSearch) || String(r.organisation ?? "").toLowerCase().includes(guestSearch))
    .slice(0, 8);

  const incidentFields: FormField[] = [
    { key: "occurredAt", label: "Time of incident", type: "date", required: true },
    { key: "type", label: "Incident type", type: "select", required: true, options: ["Medical", "Security", "Technical failure", "Crowd management", "Fire safety", "Other"].map((v) => ({ value: v, label: v })) },
    { key: "severity", label: "Severity", type: "select", required: true, options: ["low", "medium", "high", "critical"].map((v) => ({ value: v, label: titleCase(v) })) },
    { key: "location", label: "Location" },
    { key: "description", label: "Description", type: "textarea", required: true },
    { key: "immediateResponse", label: "Immediate response", type: "textarea" },
    { key: "personsInvolved", label: "Persons involved (restricted)", type: "textarea" },
    { key: "correctiveActions", label: "Corrective actions", type: "textarea" },
    { key: "status", label: "Status", type: "select", options: ["open", "closed"].map((v) => ({ value: v, label: titleCase(v) })), defaultValue: "open" },
  ];

  if (!event) {
    return <div className="py-20 text-center text-xs text-muted-foreground">Loading event-day records…</div>;
  }

  return (
    <div className="-mx-4 -my-5 min-h-[calc(100vh-3.5rem)] bg-[#081713] px-4 py-5 text-[#F2F6F3] md:-mx-6 md:-my-6 md:px-6 md:py-6 lg:-mx-7 lg:px-7">
      <div className="mx-auto max-w-[1500px] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#21443A] pb-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(`/events/${id}`)}
              className="flex items-center gap-1 text-[11px] text-[#A9C4B9] hover:text-[#F2F6F3]"
            >
              <ArrowLeft className="size-3.5" /> Workspace
            </button>
            <span className="h-4 w-px bg-[#2B5347]" />
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded bg-[#2F7D5F] px-1.5 py-0.5 text-[11px] font-bold tracking-wider text-[#F4FBF7] uppercase">Event day</span>
                <span className="text-[11.5px] uppercase tracking-wider text-[#A9C4B9]">{venueName}</span>
              </div>
              <h1 className="font-display mt-1 text-xl font-semibold md:text-2xl">{event.title as string}</h1>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="font-mono text-2xl font-semibold tabular-nums">{new Date(now).toLocaleTimeString("en-KE", { hour12: false })}</p>
              <p className="text-[11px] uppercase tracking-wider text-[#A9C4B9]">{date(event.startDate)} · Africa/Nairobi</p>
            </div>
            <span className={cn("flex items-center gap-1.5 rounded border px-2 py-1 text-[11.5px] font-semibold uppercase tracking-wider", event.status === "live" ? "border-[#2F7D5F]/50 bg-[#2F7D5F]/10 text-[#A8D8C4]" : "border-[#2B5347] text-[#A9C4B9]")}>
              <RadioTower className="size-3" /> {titleCase(event.status as string)}
            </span>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <div className="border border-[#21443A] bg-[#0F231E] p-4 md:col-span-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#A9C4B9]">Current activity</p>
            {current ? (
              <>
                <p className="font-display mt-1 text-xl font-semibold leading-tight">{current.activity as string}</p>
                <div className="mt-3 grid gap-3 text-[11px] sm:grid-cols-3">
                  <div><p className="text-[11px] uppercase text-[#A9C4B9]">Time</p><p className="font-mono text-sm">{current.startTime as string}–{current.endTime as string}</p></div>
                  <div><p className="text-[11px] uppercase text-[#A9C4B9]">Owner</p><p>{current.owner as string ?? "Not assigned"}</p></div>
                  <div><p className="text-[11px] uppercase text-[#A9C4B9]">Location</p><p>{current.location as string ?? "—"}</p></div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <StatusPill value={current.status as string} className="border-[#356052] bg-transparent text-[#F2F6F3]" />
                  {["done", "delayed", "in_progress"].map((status) => (
                    <button
                      key={status}
                      type="button"
                      disabled={!canWrite}
                      onClick={async () => {
                        try {
                          await update({ entity: "runSheetEntries", id: current._id, values: { status, version: Number(current.version) + 1 } });
                          toast.success(`Marked ${status.replace("_", " ")}`);
                        } catch (err) {
                          toast.error(err instanceof Error ? err.message : "Could not update status");
                        }
                      }}
                      className="rounded border border-[#2E594B] px-2 py-0.5 text-[11.5px] text-[#D2E5DD] hover:border-[#2F7D5F] hover:text-[#F2F6F3]"
                    >
                      Mark {titleCase(status)}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <p className="font-display mt-2 text-lg text-[#A9C4B9]">No activity is currently in progress.</p>
            )}
          </div>
          <div className="border border-[#21443A] bg-[#12382C] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#A9C4B9]">Up next</p>
            {next ? (
              <>
                <p className="mt-1 text-sm font-medium">{next.activity as string}</p>
                <p className="text-[11px] text-[#A9C4B9]">{next.startTime as string} · {next.owner as string ?? "Owner not set"}</p>
                <p className="font-display mt-3 text-3xl font-semibold tabular-nums text-[#A8D8C4]">{countdown}</p>
                <p className="text-[11px] uppercase tracking-wider text-[#A9C4B9]">Countdown to start</p>
              </>
            ) : (
              <p className="mt-2 text-sm text-[#A9C4B9]">No further scheduled activities.</p>
            )}
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Speaker readiness", value: talentAllowed ? `${confirmed}/${(eventSpeakers ?? []).length}` : "Restricted", icon: Users, detail: "Confirmed speakers" },
            { label: "Supplier readiness", value: procurementAllowed ? `${deliveredPos}/${(purchaseOrders ?? []).length}` : "Restricted", icon: CheckCircle2, detail: "Purchase orders delivered" },
            { label: "Technical readiness", value: `${technicalDone}/${runs.length}`, icon: Clock, detail: "Run sheet items complete" },
            { label: "Registration", value: guestsAllowed ? `${checkedIn}/${registered}` : "Restricted", icon: ScanLine, detail: "Checked in / registered" },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="border border-[#21443A] bg-[#0F231E] p-3">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] uppercase tracking-[0.12em] text-[#A9C4B9]">{item.label}</p>
                  <Icon className="size-3.5 text-[#2F7D5F]" />
                </div>
                <p className="font-display mt-1 text-xl font-semibold tabular-nums">{item.value}</p>
                <p className="text-[11px] text-[#7FA396]">{item.detail}</p>
              </div>
            );
          })}
        </div>

        <div className="grid gap-3 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <div className="border border-[#21443A] bg-[#0F231E]">
              <div className="flex items-center justify-between border-b border-[#21443A] px-3 py-2">
                <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[#D2E5DD]">Live run of show</p>
                <span className="text-[11px] text-[#7FA396]">{runs.length} entries · v{runs.length ? Math.max(...runs.map((r) => Number(r.version ?? 1))) : 0}</span>
              </div>
              <div className="max-h-[340px] divide-y divide-[#1B3B31] overflow-y-auto">
                {runs.map((row) => {
                  const active = current?._id === row._id;
                  const isNext = next?._id === row._id;
                  return (
                    <div key={row._id as string} className={cn("flex items-center gap-2 px-3 py-2 text-[11px]", active && "bg-[#2F7D5F]/10", isNext && "bg-[#1F5F8B]/15")}>
                      <span className="w-10 font-mono text-[11.5px] text-[#A9C4B9]">{row.startTime as string}</span>
                      <span className="min-w-0 flex-1 truncate">{row.activity as string}</span>
                      <span className="hidden text-[11px] text-[#7FA396] sm:inline">{row.owner as string ?? "—"}</span>
                      <span className={cn("rounded px-1 text-[10px] uppercase tracking-wide", row.status === "done" ? "bg-[#2F7D5F]/20 text-[#8FCFB4]" : row.status === "in_progress" ? "bg-[#2F7D5F]/20 text-[#A8D8C4]" : row.status === "delayed" ? "bg-red-900/30 text-red-300" : "text-[#7FA396]")}>
                        {titleCase(row.status as string)}
                      </span>
                    </div>
                  );
                })}
                {runs.length === 0 && <p className="px-3 py-8 text-center text-[11px] text-[#7FA396]">No run of show entries.</p>}
              </div>
            </div>

            <div className="border border-[#21443A] bg-[#0F231E]">
              <div className="flex items-center justify-between border-b border-[#21443A] px-3 py-2">
                <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[#D2E5DD]">Live tasks</p>
                <span className="text-[11px] text-[#7FA396]">{liveTasks.length} active</span>
              </div>
              <div className="divide-y divide-[#1B3B31]">
                {liveTasks.slice(0, 6).map((task) => (
                  <div key={task._id as string} className="flex items-center gap-2 px-3 py-2 text-[11px]">
                    <span className={cn("size-1.5 rounded-full", task.status === "blocked" ? "bg-red-500" : "bg-[#2F7D5F]")} />
                    <span className="min-w-0 flex-1 truncate">{task.title as string}</span>
                    <span className="text-[11px] text-[#7FA396]">{peopleName(task.assigneeId)}</span>
                    <span className="text-[10px] uppercase text-[#A9C4B9]">{titleCase(task.status as string)}</span>
                  </div>
                ))}
                {liveTasks.length === 0 && <p className="px-3 py-6 text-[11px] text-[#7FA396]">No live tasks flagged.</p>}
              </div>
            </div>

            {guestsAllowed && (
              <div className="border border-[#21443A] bg-[#0F231E]">
                <div className="flex items-center justify-between border-b border-[#21443A] px-3 py-2">
                  <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[#D2E5DD]">Guest check-in</p>
                  <span className="text-[11px] text-[#7FA396]">{checkedIn} checked in</span>
                </div>
                <div className="p-2">
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search guest by name or organisation…"
                    className="h-8 border-[#2B5347] bg-[#081713] text-[11px] text-[#F2F6F3] placeholder:text-[#6F9184]"
                  />
                  <div className="mt-1.5 divide-y divide-[#1B3B31]">
                    {guestList.map((guest) => (
                      <div key={guest._id as string} className="flex items-center gap-2 py-1.5 text-[11px]">
                        <span className="min-w-0 flex-1 truncate">{guest.guestName as string}</span>
                        <span className="hidden text-[11px] text-[#7FA396] sm:inline">{guest.ticketCategory as string ?? "—"}</span>
                        {guest.checkInAt ? (
                          <span className="flex items-center gap-1 text-[11px] text-[#8FCFB4]"><CheckCircle2 className="size-3" /> {new Date(Number(guest.checkInAt)).toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit" })}</span>
                        ) : canCheckIn ? (
                          <Button
                            size="sm"
                            className="h-6 bg-[#2F7D5F] text-[11.5px] text-[#F4FBF7] hover:bg-[#3A8F6D]"
                            onClick={async () => {
                              try {
                                await checkIn({ registrationId: guest._id });
                                toast.success(`${guest.guestName} checked in`);
                              } catch (err) {
                                toast.error(err instanceof Error ? err.message : "Check-in failed");
                              }
                            }}
                          >
                            Check in
                          </Button>
                        ) : (
                          <span className="text-[11px] text-[#7FA396]">Not checked in</span>
                        )}
                      </div>
                    ))}
                    {guestList.length === 0 && <p className="py-3 text-center text-[11.5px] text-[#7FA396]">No matching guests.</p>}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-3 lg:col-span-5">
            <div className="border border-[#21443A] bg-[#0F231E] p-3">
              <div className="flex items-center justify-between">
                <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[#D2E5DD]">Incident log</p>
                {riskAllowed && canRecordIncident && (
                  <button type="button" onClick={() => setIncidentOpen(true)} className="text-[11.5px] text-[#A8D8C4] hover:underline">
                    Record incident
                  </button>
                )}
              </div>
              <div className="mt-2 divide-y divide-[#1B3B31]">
                {riskAllowed ? (
                  (incidents ?? []).slice(0, 4).map((incident) => (
                    <div key={incident._id as string} className="py-2">
                      <div className="flex items-center gap-2">
                        <ShieldAlert className="size-3 text-[#C47F5C]" />
                        <p className="text-[11px] font-medium">{incident.type as string}</p>
                        <span className="ml-auto text-[11px] uppercase text-[#A9C4B9]">{incident.severity as string}</span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[11.5px] text-[#9BB9AD]">{incident.description as string}</p>
                      <p className="text-[11px] text-[#6F9184]">{dateTime(incident.occurredAt as number)} · {titleCase(incident.status as string)}</p>
                    </div>
                  ))
                ) : (
                  <p className="py-3 text-[11.5px] text-[#7FA396]">Incident records are restricted for your role.</p>
                )}
                {riskAllowed && (incidents ?? []).length === 0 && <p className="py-3 text-[11.5px] text-[#7FA396]">No incidents recorded.</p>}
              </div>
            </div>

            <div className="border border-[#21443A] bg-[#0F231E] p-3">
              <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[#D2E5DD]">Emergency & escalation</p>
              <div className="mt-2 space-y-1.5 text-[11px]">
                <div className="flex justify-between border-b border-[#1B3B31] pb-1"><span className="text-[#A9C4B9]">Event producer</span><span>{peopleName(event.producerId)}</span></div>
                <div className="flex justify-between border-b border-[#1B3B31] pb-1"><span className="text-[#A9C4B9]">Operations lead</span><span>{peopleName(event.managerId)}</span></div>
                <div className="flex justify-between border-b border-[#1B3B31] pb-1"><span className="text-[#A9C4B9]">Venue</span><span>{venueName}</span></div>
                <p className="pt-1 text-[11px] leading-4 text-[#7FA396]">
                  Venue emergency contacts, site plan and medical arrangements are held on the venue record and event risk assessment. Confirm them in the pre-event briefing.
                </p>
              </div>
            </div>

            <div className="border border-[#21443A] bg-[#0F231E] p-3">
              <div className="flex items-center gap-1.5">
                <Megaphone className="size-3.5 text-[#2F7D5F]" />
                <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[#D2E5DD]">Team announcements</p>
              </div>
              {canWrite ? (
              <form
                className="mt-2 flex gap-1.5"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!announcement.trim()) return;
                  try {
                    await addComment({ recordType: "events", recordId: id!, body: `[Event-day announcement] ${announcement.trim()}` });
                    setAnnouncement("");
                    toast.success("Announcement logged");
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "Could not post announcement");
                  }
                }}
              >
                <Input
                  value={announcement}
                  onChange={(e) => setAnnouncement(e.target.value)}
                  placeholder="Post a production announcement…"
                  className="h-8 border-[#2B5347] bg-[#081713] text-[11px] text-[#F2F6F3] placeholder:text-[#6F9184]"
                />
                <Button type="submit" size="sm" className="h-8 bg-[#145C46] text-[11.5px] text-[#F2F6F3] hover:bg-[#1A7257]">Post</Button>
              </form>
              ) : (
                <p className="mt-2 text-[11.5px] text-[#7FA396]">Your role can view announcements but not post them.</p>
              )}
              <div className="mt-2 space-y-1">
                {(activity?.comments ?? []).filter((c) => c.body.startsWith("[Event-day announcement]")).slice(-3).reverse().map((comment) => (
                  <p key={comment._id} className="border-l border-[#2F7D5F]/50 pl-2 text-[11.5px] leading-4 text-[#D2E5DD]">
                    {comment.body.replace("[Event-day announcement] ", "")}
                    <span className="block text-[10px] text-[#6F9184]">{comment.authorName} · {new Date(comment.createdAt).toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit" })}</span>
                  </p>
                ))}
                {(activity?.comments ?? []).filter((c) => c.body.startsWith("[Event-day announcement]")).length === 0 && (
                  <p className="text-[11.5px] text-[#7FA396]">No announcements posted.</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 border border-[#2F7D5F]/30 bg-[#2F7D5F]/5 p-2.5 text-[11px] leading-4 text-[#A8D8C4]">
              <AlertTriangle className="size-3.5 shrink-0" />
              Event-day mode reads live records. Changes are attributed and audited. Use manual check-in if scanning is unavailable — duplicate check-ins are blocked.
            </div>
          </div>
        </div>
      </div>

      <FormDialog
        open={incidentOpen}
        onOpenChange={setIncidentOpen}
        title="Record incident"
        description="Incident records are sensitive and restricted to authorised roles. Record only verified information."
        fields={incidentFields}
        onSubmit={async (values) => {
          await create({ entity: "incidents", values: { ...values, eventId: id, occurredAt: values.occurredAt ?? Date.now() } });
          toast.success("Incident recorded");
        }}
      />
    </div>
  );
}
