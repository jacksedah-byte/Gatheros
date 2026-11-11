import {
  FormDialog,
  PageHeader,
  Panel,
  SummaryStrip,
  type FormField,
} from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { date, num } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  ExternalLink,
  Plus,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";

const TYPE_STYLES: Record<string, string> = {
  Event: "bg-[#1F5F8B] text-white",
  "Task deadline": "bg-[#2F7D5F] text-[#F4FBF7]",
  Milestone: "bg-[#145C46] text-white",
  Meeting: "bg-sky-700 text-white",
  "Invoice due": "bg-red-700 text-white",
  Contract: "bg-amber-600 text-[#231a0b]",
  Compliance: "bg-emerald-700 text-white",
  Licence: "bg-teal-700 text-white",
};

function startOfDay(ts: number) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export default function Calendar() {
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  });
  const [selectedDay, setSelectedDay] = useState(() => startOfDay(Date.now()));
  const [meetingOpen, setMeetingOpen] = useState(false);
  const access = useQuery(api.admin.myAccess);
  const lookups = useQuery(api.overview.lookups);
  const projects = useQuery(api.records.list, { entity: "projects" });
  const events = useQuery(api.records.list, { entity: "events" });
  const create = useMutation(api.records.create);
  const canWrite = Boolean(access?.modules.calendar.write);

  const meetingFields: FormField[] = [
    { key: "title", label: "Meeting title", required: true, full: true },
    {
      key: "date",
      label: "Date & time",
      type: "datetime-local",
      required: true,
    },
    {
      key: "projectId",
      label: "Project",
      type: "select",
      options: (projects ?? []).map((p) => ({
        value: p._id as string,
        label: `${p.code} · ${p.name}`,
      })),
    },
    {
      key: "eventId",
      label: "Event",
      type: "select",
      options: (events ?? []).map((e) => ({
        value: e._id as string,
        label: e.title as string,
      })),
    },
    {
      key: "organisationId",
      label: "Organisation",
      type: "select",
      options: (lookups?.organisations ?? []).map((o) => ({
        value: o._id,
        label: o.name,
      })),
    },
    { key: "attendees", label: "Attendees (comma separated)", type: "tags" },
    { key: "agenda", label: "Agenda", type: "textarea" },
    { key: "minutes", label: "Minutes", type: "textarea" },
    { key: "decisions", label: "Decisions", type: "textarea" },
  ];

  const monthStart = cursor;
  const monthDate = new Date(cursor);
  const monthEnd = new Date(
    monthDate.getFullYear(),
    monthDate.getMonth() + 1,
    0,
    23,
    59,
    59,
  ).getTime();
  const gridStart =
    startOfDay(monthStart) -
    ((new Date(monthStart).getDay() + 6) % 7) * 86400000;
  const gridEnd = gridStart + 42 * 86400000;
  const items = useQuery(api.overview.calendar, {
    from: gridStart,
    to: gridEnd,
  });

  const days = useMemo(
    () =>
      Array.from({ length: 42 }, (_, index) => gridStart + index * 86400000),
    [gridStart],
  );
  const byDay = useMemo(() => {
    const map = new Map<number, any[]>();
    for (const item of items ?? []) {
      const key = startOfDay(item.date);
      map.set(key, [...(map.get(key) ?? []), item]);
    }
    return map;
  }, [items]);

  const selectedItems = byDay.get(selectedDay) ?? [];
  const monthItems = (items ?? []).filter(
    (item) => item.date >= monthStart && item.date <= monthEnd,
  );
  const typeCounts = monthItems.reduce<Record<string, number>>(
    (acc, item) => ({ ...acc, [item.type]: (acc[item.type] ?? 0) + 1 }),
    {},
  );

  const shiftMonth = (delta: number) => {
    const next = new Date(cursor);
    next.setMonth(next.getMonth() + delta);
    setCursor(new Date(next.getFullYear(), next.getMonth(), 1).getTime());
  };

  const today = startOfDay(Date.now());

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Module 22 · Calendar & Scheduling"
        title="Operating calendar"
        description="Events, project deadlines, milestones, invoice dates, contract expiries and licence renewals in one schedule. Every item opens its source record."
        actions={
          <div className="flex items-center gap-1">
            {canWrite && (
              <Button
                size="sm"
                className="mr-1 gap-1.5"
                onClick={() => setMeetingOpen(true)}
              >
                <Plus className="size-3.5" /> New meeting
              </Button>
            )}
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const d = new Date();
                setCursor(new Date(d.getFullYear(), d.getMonth(), 1).getTime());
                setSelectedDay(startOfDay(d.getTime()));
              }}
            >
              Today
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-12">
        <Panel
          className="lg:col-span-8"
          title={new Date(cursor).toLocaleDateString("en-KE", {
            month: "long",
            year: "numeric",
          })}
          description={`${monthItems.length} scheduled items this month`}
          bodyClassName="p-0"
        >
          <div className="grid grid-cols-7 border-b border-border bg-muted/30 text-center text-[11px] uppercase tracking-wide text-muted-foreground">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
              <div key={day} className="py-1.5">
                {day}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {days.map((day) => {
              const dayItems = byDay.get(day) ?? [];
              const inMonth = day >= monthStart && day <= monthEnd;
              const isToday = day === today;
              const isSelected = day === selectedDay;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDay(day)}
                  className={cn(
                    "min-h-20 border-r border-b border-border p-1 text-left align-top transition-colors last:border-r-0",
                    !inMonth && "bg-muted/20 text-muted-foreground",
                    isSelected &&
                      "bg-[#1F5F8B]/6 ring-1 ring-inset ring-[#1F5F8B]/40",
                  )}
                >
                  <span
                    className={cn(
                      "inline-flex size-5 items-center justify-center text-[11.5px] tabular-nums",
                      isToday &&
                        "rounded-full bg-[#145C46] font-semibold text-white dark:bg-[#2F7D5F] dark:text-[#082018]",
                    )}
                  >
                    {new Date(day).getDate()}
                  </span>
                  <div className="mt-0.5 space-y-0.5">
                    {dayItems.slice(0, 2).map((item) => (
                      <span
                        key={`${item.type}-${item.id}`}
                        className={cn(
                          "block truncate rounded px-1 py-0.5 text-[11.5px] leading-3",
                          TYPE_STYLES[item.type] ?? "bg-muted text-foreground",
                        )}
                      >
                        {item.title}
                      </span>
                    ))}
                    {dayItems.length > 2 && (
                      <span className="block px-1 text-[11.5px] text-muted-foreground">
                        +{dayItems.length - 2} more
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </Panel>

        <div className="space-y-4 lg:col-span-4">
          <Panel
            title={date(selectedDay, "EEEE d MMMM")}
            description={
              selectedItems.length
                ? `${selectedItems.length} scheduled item${selectedItems.length === 1 ? "" : "s"}`
                : "Nothing scheduled"
            }
            bodyClassName="p-0"
          >
            <div className="divide-y divide-border">
              {selectedItems.map((item) => (
                <Link
                  key={`${item.type}-${item.id}`}
                  to={item.href}
                  className="block px-3 py-2.5 hover:bg-muted/40"
                >
                  <div className="flex items-start gap-2">
                    <span
                      className={cn(
                        "mt-1 size-2 shrink-0 rounded-full",
                        (TYPE_STYLES[item.type] ?? "bg-muted").split(" ")[0],
                      )}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-medium">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {item.type}
                        {item.meta ? ` · ${item.meta}` : ""}
                      </p>
                    </div>
                    <ExternalLink className="ml-auto mt-0.5 size-3 shrink-0 text-muted-foreground" />
                  </div>
                </Link>
              ))}
              {selectedItems.length === 0 && (
                <p className="px-3 py-8 text-center text-[11.5px] text-muted-foreground">
                  Select another day, or create a task, event or meeting from
                  its module.
                </p>
              )}
            </div>
          </Panel>

          <Panel
            title="This month"
            description="Items by source."
            bodyClassName="p-0"
          >
            <div className="divide-y divide-border">
              {Object.entries(typeCounts)
                .sort((a, b) => b[1] - a[1])
                .map(([type, count]) => (
                  <div
                    key={type}
                    className="flex items-center gap-2 px-3 py-1.5 text-[11.5px]"
                  >
                    <span
                      className={cn(
                        "size-2 rounded-full",
                        (TYPE_STYLES[type] ?? "bg-muted").split(" ")[0],
                      )}
                    />
                    <span className="flex-1">{type}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {count}
                    </span>
                  </div>
                ))}
              {Object.keys(typeCounts).length === 0 && (
                <p className="px-3 py-6 text-center text-[11.5px] text-muted-foreground">
                  No scheduled items.
                </p>
              )}
            </div>
          </Panel>

          <Panel title="Calendar sources">
            <p className="flex items-start gap-2 text-[11.5px] leading-4 text-muted-foreground">
              <CalendarDays className="mt-0.5 size-3.5 shrink-0" />
              The calendar reads live from events, tasks, milestones, meetings,
              invoices, contracts, compliance items and property licences. Items
              your role cannot read are excluded server-side.
            </p>
          </Panel>
        </div>
      </div>

      <FormDialog
        open={meetingOpen}
        onOpenChange={setMeetingOpen}
        title="Schedule meeting"
        description="Meetings appear on the operating calendar and link back to their project, event or organisation."
        fields={meetingFields}
        submitLabel="Schedule meeting"
        onSubmit={async (values) => {
          await create({ entity: "meetings", values });
          toast.success("Meeting scheduled");
        }}
      />

      <SummaryStrip
        items={[
          { label: "Events this month", value: num(typeCounts.Event ?? 0) },
          {
            label: "Tasks due",
            value: num(typeCounts["Task deadline"] ?? 0),
            tone: "warning",
          },
          { label: "Meetings", value: num(typeCounts.Meeting ?? 0) },
          { label: "Invoices due", value: num(typeCounts["Invoice due"] ?? 0) },
          { label: "Compliance items", value: num(typeCounts.Compliance ?? 0) },
        ]}
      />
    </div>
  );
}
