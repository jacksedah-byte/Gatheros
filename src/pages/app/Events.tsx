import {
  DataTable,
  FormDialog,
  MetricTile,
  PageHeader,
  StatusPill,
  SummaryStrip,
  type FormField,
} from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { date, KES, num } from "@/lib/format";
import {
  EVENT_STAGES,
  EVENT_STATUS,
  EVENT_TYPES,
  RISK_LEVELS,
} from "@/lib/options";
import { cn } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import {
  CalendarDays,
  CircleDot,
  Plus,
  RadioTower,
  ShieldAlert,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";

export default function Events() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [createOpen, setCreateOpen] = useState(false);
  const events = useQuery(api.records.list, { entity: "events" });
  const projects = useQuery(api.records.list, { entity: "projects" });
  const properties = useQuery(api.records.list, { entity: "eventProperties" });
  const lookups = useQuery(api.overview.lookups);
  const directory = useQuery(api.admin.directory);
  const access = useQuery(api.admin.myAccess);
  const create = useMutation(api.records.create);
  const canWrite = Boolean(access?.modules.events.write);

  useEffect(() => {
    if (searchParams.get("new") === "1") setCreateOpen(true);
  }, [searchParams]);

  const projectOptions = (projects ?? []).map((p) => ({
    value: p._id as string,
    label: `${p.code} · ${p.name}`,
  }));
  const propertyOptions = (properties ?? []).map((p) => ({
    value: p._id as string,
    label: p.name as string,
  }));
  const venueOptions = (lookups?.venues ?? []).map((v) => ({
    value: v._id,
    label: v.name,
  }));
  const orgOptions = (lookups?.organisations ?? []).map((o) => ({
    value: o._id,
    label: o.name,
  }));
  const peopleOptions = (directory ?? []).map((u) => ({
    value: u._id as string,
    label: u.name,
  }));
  const venueName = (id: unknown) =>
    venueOptions.find((v) => v.value === String(id ?? ""))?.label ??
    "Venue not set";

  const liveNow = (events ?? []).filter((e) => e.status === "live");
  const upcoming = (events ?? []).filter(
    (e) => Number(e.startDate) >= Date.now() && e.status === "planning",
  );
  const highRisk = (events ?? []).filter(
    (e) =>
      e.riskLevel === "high" &&
      !["completed", "closed", "cancelled"].includes(String(e.status)),
  );

  const fields: FormField[] = [
    {
      key: "code",
      label: "Event code",
      required: true,
      defaultValue: `EVT-${String((events?.length ?? 0) + 1).padStart(3, "0")}`,
    },
    { key: "title", label: "Event title", required: true },
    {
      key: "type",
      label: "Event type",
      type: "select",
      required: true,
      options: EVENT_TYPES,
      defaultValue: "conference",
    },
    {
      key: "projectId",
      label: "Linked project",
      type: "select",
      options: projectOptions,
    },
    {
      key: "propertyId",
      label: "Event property",
      type: "select",
      options: propertyOptions,
    },
    {
      key: "organisationId",
      label: "Client / owner",
      type: "select",
      options: orgOptions,
    },
    { key: "startDate", label: "Start date", type: "date", required: true },
    { key: "endDate", label: "End date", type: "date", required: true },
    { key: "venueId", label: "Venue", type: "select", options: venueOptions },
    { key: "expectedAttendance", label: "Expected attendance", type: "number" },
    { key: "budget", label: "Event budget (KES)", type: "number" },
    {
      key: "managerId",
      label: "Project manager",
      type: "select",
      options: peopleOptions,
    },
    {
      key: "producerId",
      label: "Event producer",
      type: "select",
      options: peopleOptions,
    },
    {
      key: "stage",
      label: "Lifecycle stage",
      type: "select",
      required: true,
      options: EVENT_STAGES,
      defaultValue: "initiation",
    },
    {
      key: "status",
      label: "Status",
      type: "select",
      required: true,
      options: EVENT_STATUS,
      defaultValue: "planning",
    },
    {
      key: "riskLevel",
      label: "Risk level",
      type: "select",
      required: true,
      options: RISK_LEVELS,
      defaultValue: "medium",
    },
    { key: "timezone", label: "Time zone", defaultValue: "Africa/Nairobi" },
    { key: "theme", label: "Theme" },
    { key: "audience", label: "Target audience" },
    { key: "description", label: "Event description", type: "textarea" },
    { key: "objectives", label: "Objectives", type: "textarea" },
    { key: "stakeholders", label: "Stakeholders", type: "textarea" },
  ];

  const today = new Date().toDateString();

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Module 05 · Events & Production"
        title="Event operations"
        description="Every event has a stage, planning workspace, programme, run sheet and live command view. Production records stay linked to the project and its budget."
        actions={
          canWrite ? (
            <Button
              size="sm"
              className="gap-1.5"
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="size-3.5" /> New event
            </Button>
          ) : (
            <StatusPill value="restricted" label="Read-only access" />
          )
        }
      />

      {liveNow.length > 0 && (
        <div className="border border-[#1F5F8B]/35 bg-[#1F5F8B]/6 p-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5 rounded bg-[#145C46] px-2 py-1 text-[11.5px] font-semibold tracking-wider text-[#F2F6F3] uppercase">
              <CircleDot className="size-3 animate-pulse" /> Live now
            </span>
            {liveNow.map((event) => (
              <div
                key={event._id as string}
                className="flex flex-wrap items-center gap-2"
              >
                <span className="text-sm font-medium">
                  {event.title as string}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {venueName(event.venueId)}
                </span>
                <Button
                  size="sm"
                  className="h-7 gap-1.5 text-xs"
                  onClick={() => navigate(`/events/${event._id}/live`)}
                >
                  <RadioTower className="size-3.5" /> Open command centre
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Upcoming events"
          value={num(upcoming.length)}
          detail={`${num(events?.length)} events across all lifecycles`}
          icon={<CalendarDays className="size-4" />}
        />
        <MetricTile
          label="Live today"
          value={num(liveNow.length)}
          detail={
            liveNow.length
              ? "Command centre available"
              : "No event currently live"
          }
          tone={liveNow.length ? "danger" : "neutral"}
          icon={<CircleDot className="size-4" />}
        />
        <MetricTile
          label="High-risk events"
          value={num(highRisk.length)}
          detail="Requires safety and risk review before delivery"
          tone={highRisk.length ? "warning" : "positive"}
          icon={<ShieldAlert className="size-4" />}
        />
        <MetricTile
          label="Expected attendance"
          value={num(
            (events ?? [])
              .filter((e) => Number(e.startDate) >= Date.now())
              .reduce((s, e) => s + Number(e.expectedAttendance ?? 0), 0),
          )}
          detail="Across upcoming events"
        />
      </div>

      <div className="border border-border bg-card">
        <DataTable
          rows={events ?? []}
          savedViewKey="events-register"
          csvName="gatheros-events"
          onRowClick={(row) => navigate(`/events/${row._id}`)}
          columns={[
            { key: "code", header: "Code", className: "w-20" },
            {
              key: "title",
              header: "Event",
              render: (row) => (
                <span className="font-medium">{row.title as string}</span>
              ),
            },
            {
              key: "type",
              header: "Type",
              hideOnMobile: true,
              render: (row) => String(row.type ?? "—").replace(/_/g, " "),
            },
            {
              key: "startDate",
              header: "Date",
              render: (row) => (
                <span className="flex items-center gap-1.5 whitespace-nowrap">
                  {date(row.startDate as number)}
                  {new Date(Number(row.startDate)).toDateString() === today && (
                    <span className="rounded bg-[#1F5F8B]/15 px-1 text-[10px] font-semibold uppercase text-[#1F5F8B]">
                      Today
                    </span>
                  )}
                </span>
              ),
            },
            {
              key: "venueId",
              header: "Venue",
              hideOnMobile: true,
              render: (row) => venueName(row.venueId),
            },
            {
              key: "stage",
              header: "Lifecycle",
              hideOnMobile: true,
              render: (row) => (
                <span className="capitalize">
                  {String(row.stage).replace(/_/g, " ")}
                </span>
              ),
            },
            {
              key: "status",
              header: "Status",
              render: (row) => <StatusPill value={row.status as string} />,
            },
            {
              key: "riskLevel",
              header: "Risk",
              render: (row) => <StatusPill value={row.riskLevel as string} />,
            },
          ]}
          toolbar={
            <Button
              variant="destructive"
              size="sm"
              className={cn(
                "h-8 gap-1.5 text-xs",
                liveNow.length === 0 && "hidden",
              )}
              onClick={() => navigate(`/events/${liveNow[0]?._id}/live`)}
            >
              <RadioTower className="size-3.5" /> Event-day mode
            </Button>
          }
          emptyTitle="No events created"
          emptyDescription="Create an event to open its planning workspace, programme, run of show and event-day command centre."
        />
      </div>

      <SummaryStrip
        items={[
          {
            label: "Planning",
            value: num(
              (events ?? []).filter((e) => e.status === "planning").length,
            ),
          },
          {
            label: "Completed",
            value: num(
              (events ?? []).filter((e) => e.status === "completed").length,
            ),
          },
          {
            label: "Closed",
            value: num(
              (events ?? []).filter((e) => e.status === "closed").length,
            ),
          },
          {
            label: "Event properties represented",
            value: num(
              new Set((events ?? []).map((e) => e.propertyId).filter(Boolean))
                .size,
            ),
          },
          {
            label: "Recorded budgets",
            value: KES(
              (events ?? []).reduce((s, e) => s + Number(e.budget ?? 0), 0),
              true,
            ),
          },
        ]}
      />

      {canWrite && (
        <FormDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          title="Create event"
          description="The event starts at the initiation stage. Apply a planning playbook from the workspace to generate the standard tasks and milestones."
          fields={fields}
          wide
          submitLabel="Create event"
          onSubmit={async (values) => {
            const id = await create({
              entity: "events",
              values: {
                ...values,
                endDate: values.endDate ?? values.startDate,
              },
            });
            toast.success("Event created");
            navigate(`/events/${id}`);
          }}
        />
      )}
    </div>
  );
}
