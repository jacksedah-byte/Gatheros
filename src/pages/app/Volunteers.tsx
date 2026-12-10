import { MetricTile, PageHeader, Panel, StatusPill } from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { FormDialog, type FormField } from "@/components/app/primitives";
import { api } from "@/convex/_generated/api";
import { date, dateTime, num } from "@/lib/format";
import { useMutation, useQuery } from "convex/react";
import {
  Check,
  Clock,
  HandHeart,
  LogIn,
  LogOut,
  Plus,
  Send,
  Users,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export default function Volunteers() {
  const [eventId, setEventId] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const data = useQuery(
    api.volunteers.overview,
    eventId ? { eventId: eventId as never } : {},
  );
  const createShift = useMutation(api.volunteers.createShift);
  const signUp = useMutation(api.volunteers.signUp);
  const checkIn = useMutation(api.volunteers.checkIn);
  const checkOut = useMutation(api.volunteers.checkOut);
  const sendThanks = useMutation(api.volunteers.sendThanks);

  if (data === undefined) {
    return <div className="h-96 animate-pulse rounded-2xl border border-border bg-card" />;
  }

  const selectedEvent = data.events.find((event) => event._id === eventId);
  const eventOptions = data.events.map((event) => ({
    value: event._id,
    label: `${event.title} · ${date(event.startDate)}`,
  }));
  const shiftFields: FormField[] = [
    {
      key: "eventId",
      label: "Event",
      type: "select",
      required: true,
      options: eventOptions,
      defaultValue: eventId || data.events[0]?._id,
    },
    { key: "title", label: "Shift name", required: true, full: true, placeholder: "Doors and guest welcome" },
    { key: "start", label: "Starts", type: "datetime-local", required: true },
    { key: "end", label: "Ends", type: "datetime-local", required: true },
    { key: "location", label: "Meeting point" },
    { key: "capacity", label: "Capacity", type: "number", defaultValue: 12 },
    { key: "notes", label: "Notes", type: "textarea" },
  ];
  const totalSignups = data.shifts.reduce(
    (total, shift) => total + data.signups.filter((row) => row.shiftId === shift._id).length,
    0,
  );
  const checkedIn = data.signups.filter((row) => row.checkedInAt).length;
  const completed = data.signups.filter((row) => row.status === "completed").length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Volunteer & crew"
        description="Shifts, sign-ups, event-day check-in and out, logged hours and thank-you notes. Volunteers see their own shifts; managers see the whole event."
        actions={
          <>
            <select
              value={eventId}
              onChange={(event) => setEventId(event.target.value)}
              className="h-9 max-w-72 rounded-lg border border-input bg-card px-2 text-[11px]"
              aria-label="Filter by event"
            >
              <option value="">All events</option>
              {eventOptions.map((event) => <option key={event.value} value={event.value}>{event.label}</option>)}
            </select>
            {data.canManage && (
              <Button size="sm" className="gap-1.5" onClick={() => setCreateOpen(true)}>
                <Plus className="size-3.5" /> Add shift
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile label="Open shifts" value={num(data.shifts.filter((shift) => shift.status === "open").length)} detail={selectedEvent ? selectedEvent.title : "Across all events"} icon={<HandHeart className="size-4" />} />
        <MetricTile label="Sign-ups" value={num(totalSignups)} detail={`${data.mySignups.length} yours`} icon={<Users className="size-4" />} />
        <MetricTile label="On shift now" value={num(checkedIn - completed)} detail={`${completed} completed`} tone={checkedIn > completed ? "positive" : "neutral"} icon={<Clock className="size-4" />} />
        <MetricTile label="Hours logged" value={`${data.hours.toFixed(1)}`} detail="Recorded from check-in and check-out" icon={<Check className="size-4" />} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {data.shifts.map((shift) => {
          const rows = data.signups.filter((row) => row.shiftId === shift._id);
          const mine = rows.find((row) => row.userId === data.me.id && row.status !== "cancelled");
          const event = data.events.find((entry) => entry._id === shift.eventId);
          return (
            <Panel
              key={shift._id}
              title={shift.title}
              description={`${event?.title ?? "Event"} · ${dateTime(shift.start)} to ${dateTime(shift.end)}`}
              actions={<StatusPill value={shift.status} />}
              bodyClassName="p-0"
            >
              <div className="flex flex-wrap gap-2 border-b border-border/70 bg-secondary/25 px-4 py-2.5 text-[10px] text-muted-foreground">
                <span>{shift.location ?? "Meeting point not set"}</span>
                <span>·</span>
                <span>{rows.filter((row) => row.status !== "cancelled").length}{shift.capacity ? ` / ${shift.capacity}` : ""} signed up</span>
              </div>
              <div className="divide-y divide-border/70">
                {rows.map((row) => (
                  <div key={row._id} className="flex flex-wrap items-center gap-2 px-4 py-2.5">
                    <span className="flex size-7 items-center justify-center rounded-full bg-secondary text-[9px] font-semibold">
                      {row.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("")}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11px] font-semibold">{row.name}{row.userId === data.me.id ? " (you)" : ""}</p>
                      <p className="text-[9.5px] text-muted-foreground">
                        {row.checkedInAt ? `In ${dateTime(row.checkedInAt)}` : "Not checked in"}
                        {row.checkedOutAt ? ` · Out ${dateTime(row.checkedOutAt)}` : ""}
                        {row.hours ? ` · ${row.hours.toFixed(2)} h` : ""}
                      </p>
                    </div>
                    {data.canManage || row.userId === data.me.id ? (
                      <>
                        {!row.checkedInAt && <Button size="sm" variant="outline" className="h-6 gap-1 px-2 text-[9.5px]" onClick={async () => { try { await checkIn({ signupId: row._id as never }); toast.success("Checked in"); } catch (error) { toast.error(error instanceof Error ? error.message : "Check-in failed"); } }}><LogIn className="size-3" /> In</Button>}
                        {row.checkedInAt && !row.checkedOutAt && <Button size="sm" variant="outline" className="h-6 gap-1 px-2 text-[9.5px]" onClick={async () => { try { await checkOut({ signupId: row._id as never }); toast.success("Hours logged"); } catch (error) { toast.error(error instanceof Error ? error.message : "Check-out failed"); } }}><LogOut className="size-3" /> Out</Button>}
                      </>
                    ) : null}
                    {row.certificateSentAt && <StatusPill value="done" label="Thanked" />}
                  </div>
                ))}
                {rows.length === 0 && <p className="px-4 py-6 text-center text-[10.5px] text-muted-foreground">No one has joined this shift yet.</p>}
              </div>
              <div className="flex flex-wrap gap-2 border-t border-border px-4 py-3">
                {!mine && shift.status === "open" && (
                  <Button size="sm" className="h-7 gap-1 text-[10px]" onClick={async () => { try { await signUp({ shiftId: shift._id as never }); toast.success("You are on the crew"); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not join"); } }}>
                    <Plus className="size-3" /> Join shift
                  </Button>
                )}
                {mine && <StatusPill value={mine.status} label={mine.status === "completed" ? "Shift complete" : "You are on this crew"} />}
                {data.canManage && shift.status !== "cancelled" && (
                  <Button size="sm" variant="outline" className="ml-auto h-7 gap-1 text-[10px]" onClick={async () => { try { const result = await sendThanks({ eventId: shift.eventId as never }); toast.success(`Thank-you notes queued for ${result.sent}`); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not send thanks"); } }}>
                    <Send className="size-3" /> Send thanks
                  </Button>
                )}
              </div>
            </Panel>
          );
        })}
        {data.shifts.length === 0 && (
          <Panel className="lg:col-span-2"><p className="py-16 text-center text-[11px] text-muted-foreground">No shifts yet. An event manager can add the first shift.</p></Panel>
        )}
      </div>

      <FormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Add a volunteer shift"
        description="Shifts create a concrete sign-up and event-day check-in record."
        fields={shiftFields}
        wide
        submitLabel="Create shift"
        onSubmit={async (values) => {
          await createShift({
            eventId: values.eventId as never,
            title: String(values.title),
            start: Number(values.start),
            end: Number(values.end),
            location: values.location ? String(values.location) : undefined,
            capacity: values.capacity ? Number(values.capacity) : undefined,
            notes: values.notes ? String(values.notes) : undefined,
          });
          toast.success("Shift created");
        }}
      />
    </div>
  );
}
