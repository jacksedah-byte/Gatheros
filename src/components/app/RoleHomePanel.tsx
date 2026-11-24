import { Panel, StatusPill } from "@/components/app/primitives";
import { api } from "@/convex/_generated/api";
import { date, dateTime, dueLabel } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowUpRight,
  Bell,
  CalendarDays,
  Check,
  FileSignature,
  ListTodo,
  Megaphone,
} from "lucide-react";
import { Link } from "react-router";
import { useEffect, useRef } from "react";
import { toast } from "sonner";

/** The everyday, role-aware home strip that sits above the executive overview. */
export function RoleHomePanel() {
  const home = useQuery(api.studio.roleHome);
  const complete = useMutation(api.studio.completeOnboardingItem);
  const seedOnboarding = useMutation(api.studio.seedOnboarding);
  const seeded = useRef(false);

  useEffect(() => {
    if (seeded.current || !home) return;
    seeded.current = true;
    // Idempotent: adds any role-specific steps the person does not have yet.
    void seedOnboarding().catch(() => undefined);
  }, [home, seedOnboarding]);

  if (home === undefined) {
    return <div className="h-40 animate-pulse rounded-2xl border border-border bg-card" />;
  }

  const openOnboarding = home.onboarding.filter(
    (item) => item.status !== "done" && item.kind !== "offboarding",
  );

  return (
    <div className="space-y-3">
      {home.announcement && (
        <div className="flex flex-col gap-3 rounded-2xl border border-[#33CC7A]/25 bg-[#172C42] px-4 py-3 text-white sm:flex-row sm:items-center">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#33CC7A]/15 text-[#33CC7A]">
            <Megaphone className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold tracking-[0.12em] text-[#33CC7A] uppercase">Announcement</p>
            <p className="mt-0.5 text-[12px] leading-5 text-white/80">{home.announcement.message}</p>
          </div>
          {home.announcement.link && (
            <Link to={home.announcement.link} className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-white px-3 text-[10.5px] font-semibold text-[#172C42]">
              Open <ArrowUpRight className="size-3" />
            </Link>
          )}
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-4">
        <Panel
          title="Your tasks today"
          description="Assigned to you, due today or overdue."
          bodyClassName="p-0"
          className="lg:col-span-1"
        >
          <div className="divide-y divide-border/70">
            {home.tasks.map((task) => (
              <Link key={task._id} to={task.href} className="flex items-start gap-2.5 px-4 py-3 transition-colors hover:bg-secondary/30">
                <span className={cn("mt-1 size-1.5 shrink-0 rounded-full", task.priority === "high" || task.priority === "critical" ? "bg-red-500" : "bg-[#33CC7A]")} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[11px] font-semibold">{task.title}</span>
                  <span className="mt-0.5 block text-[9.5px] text-muted-foreground">{task.dueDate ? dueLabel(task.dueDate) : "No due date"}</span>
                </span>
              </Link>
            ))}
            {home.tasks.length === 0 && (
              <div className="px-4 py-7 text-center"><Check className="mx-auto size-4 text-[#33CC7A]" /><p className="mt-2 text-[10.5px] text-muted-foreground">No tasks due today.</p></div>
            )}
          </div>
          <Link to="/calendar" className="flex items-center gap-1 border-t border-border px-4 py-2 text-[10px] font-semibold text-muted-foreground hover:text-foreground">Open tasks <ArrowUpRight className="size-3" /></Link>
        </Panel>

        <Panel
          title="Your calendar this week"
          description="Personal and team dates you can see."
          bodyClassName="p-0"
        >
          <div className="divide-y divide-border/70">
            {home.calendar.slice(0, 4).map((entry) => (
              <div key={entry._id} className="flex items-start gap-2.5 px-4 py-3">
                <span className="flex size-7 shrink-0 flex-col items-center justify-center rounded-lg bg-secondary text-[8px] font-bold text-muted-foreground uppercase">
                  <span>{date(entry.start, "MMM")}</span>
                  <span className="text-[10px] text-foreground">{date(entry.start, "d")}</span>
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-semibold">{entry.title}</p>
                  <p className="mt-0.5 text-[9.5px] text-muted-foreground">{entry.allDay ? "All day" : dateTime(entry.start)}</p>
                </div>
              </div>
            ))}
            {home.calendar.length === 0 && <div className="px-4 py-7 text-center"><CalendarDays className="mx-auto size-4 text-muted-foreground/50" /><p className="mt-2 text-[10.5px] text-muted-foreground">Nothing on your calendar this week.</p></div>}
          </div>
          <Link to="/calendar" className="flex items-center gap-1 border-t border-border px-4 py-2 text-[10px] font-semibold text-muted-foreground hover:text-foreground">Open calendar <ArrowUpRight className="size-3" /></Link>
        </Panel>

        <Panel
          title="Documents to sign or read"
          description="Sent to your email address."
          bodyClassName="p-0"
        >
          <div className="divide-y divide-border/70">
            {home.documents.map((doc) => (
              <Link key={doc._id} to={doc.href} className="flex items-center gap-2.5 px-4 py-3 hover:bg-secondary/30">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-[#33CC7A]/10 text-[#1F3954] dark:text-[#33CC7A]"><FileSignature className="size-3.5" /></span>
                <span className="min-w-0 flex-1"><span className="block truncate text-[11px] font-semibold">{doc.title}</span><span className="text-[9.5px] text-muted-foreground">Awaiting your signature</span></span>
              </Link>
            ))}
            {home.documents.length === 0 && <div className="px-4 py-7 text-center"><FileSignature className="mx-auto size-4 text-muted-foreground/50" /><p className="mt-2 text-[10.5px] text-muted-foreground">Nothing waiting for your signature.</p></div>}
          </div>
          <Link to="/knowledge" className="flex items-center gap-1 border-t border-border px-4 py-2 text-[10px] font-semibold text-muted-foreground hover:text-foreground">Open Knowledge Hub <ArrowUpRight className="size-3" /></Link>
        </Panel>

        <Panel
          title="Your first steps"
          description="Complete these when you are ready."
          bodyClassName="p-0"
        >
          <div className="divide-y divide-border/70">
            {openOnboarding.slice(0, 4).map((item) => (
              <div key={item._id} className="flex items-center gap-2.5 px-4 py-3">
                <button
                  type="button"
                  aria-label={`Mark ${item.label} complete`}
                  className="flex size-5 shrink-0 items-center justify-center rounded-full border border-border hover:border-[#33CC7A] hover:bg-[#33CC7A]/10"
                  onClick={async () => {
                    try {
                      await complete({ itemId: item._id as never });
                      toast.success("Step completed");
                    } catch (error) {
                      toast.error(error instanceof Error ? error.message : "Could not update");
                    }
                  }}
                >
                  <Check className="size-2.5 text-[#33CC7A]" />
                </button>
                <Link to={item.href ?? "/dashboard"} className="min-w-0 flex-1 text-[10.5px] font-medium hover:underline">
                  {item.label}
                </Link>
              </div>
            ))}
            {openOnboarding.length === 0 && <div className="px-4 py-7 text-center"><ListTodo className="mx-auto size-4 text-muted-foreground/50" /><p className="mt-2 text-[10.5px] text-muted-foreground">You are all caught up.</p></div>}
          </div>
          <div className="border-t border-border px-4 py-2"><StatusPill value="active" label="Your role" /></div>
        </Panel>
      </div>
      {home.documents.length === 0 && home.tasks.length === 0 && openOnboarding.length === 0 && (
        <p className="flex items-center gap-2 px-1 text-[10px] text-muted-foreground"><Bell className="size-3" /> Your home page updates as work is assigned to you.</p>
      )}
    </div>
  );
}
