import { PageHeader } from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { ALL_GUIDES, START_HERE, type GuideStep, type TeamGuide } from "@/lib/guides";
import { cn } from "@/lib/utils";
import { useQuery } from "convex/react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Compass,
  ExternalLink,
  RotateCcw,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

const STORAGE_KEY = "gatheros:guide-progress";

function loadDone(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

/** Five short steps for everyone, then one guide per team. Each step opens its page. */
export default function Guides() {
  const navigate = useNavigate();
  const access = useQuery(api.admin.myAccess);
  const modules = (access?.modules ?? {}) as Record<
    string,
    { read: boolean; write: boolean }
  >;
  const canApprove = Boolean(access?.canApprove);
  const [activeId, setActiveId] = useState(START_HERE.id);
  const [done, setDone] = useState<Record<string, boolean>>(loadDone);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(done));
  }, [done]);

  /** A person only sees a step that their role can act on. */
  const allowed = (module?: string) => {
    if (!module) return true;
    if (!access) return true;
    if (module === "approvals") return canApprove || Boolean(modules.admin?.read);
    return Boolean(modules[module]?.read);
  };

  const visibleSteps = (guide: TeamGuide) =>
    guide.steps.filter((step) => allowed(step.module));

  const guide = useMemo(
    () => ALL_GUIDES.find((item) => item.id === activeId) ?? START_HERE,
    [activeId],
  );

  const key = (guideId: string, index: number) => `${guideId}:${index}`;
  const steps = visibleSteps(guide);
  const completed = steps.filter((step) => done[key(guide.id, guide.steps.indexOf(step))]).length;
  const percent = steps.length ? Math.round((completed / steps.length) * 100) : 0;

  const toggle = (step: GuideStep, index: number) => {
    const id = key(guide.id, index);
    setDone((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const reset = () => {
    setDone((prev) => {
      const next = { ...prev };
      for (const item of Object.keys(next)) {
        if (item.startsWith(`${guide.id}:`)) delete next[item];
      }
      return next;
    });
    toast.success("Progress cleared for this guide");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Step guides"
        description="Short guides for every team. Each step says what to do and opens the page that does it. Tick a step when your team has done it; the ticks stay on this device."
      />

      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <aside className="space-y-1">
          <p className="px-1 pb-2 text-[10.5px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
            Guides
          </p>
          {ALL_GUIDES.map((item) => {
            const itemSteps = visibleSteps(item);
            const itemDone = itemSteps.filter((step) =>
              done[key(item.id, item.steps.indexOf(step))],
            ).length;
            const active = item.id === guide.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveId(item.id)}
                className={cn(
                  "flex w-full cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-left transition-colors",
                  active
                    ? "border-primary/25 bg-primary/[0.07] text-foreground"
                    : "border-transparent text-muted-foreground hover:bg-secondary/50 hover:text-foreground",
                )}
              >
                {item.id === START_HERE.id ? (
                  <Compass className="size-3.5 shrink-0" />
                ) : (
                  <span className="w-8 shrink-0 font-mono text-[9.5px] tracking-wide">
                    {item.code}
                  </span>
                )}
                <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium">
                  {item.team}
                </span>
                <span className="shrink-0 text-[10.5px] tabular-nums text-muted-foreground">
                  {itemDone}/{itemSteps.length}
                </span>
              </button>
            );
          })}
        </aside>

        <section className="min-w-0">
          <div className="rounded-2xl border border-border/80 bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10.5px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                  {guide.team}
                </p>
                <p className="mt-1 max-w-2xl text-[13px] leading-6 text-muted-foreground">
                  {guide.summary}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11.5px] font-semibold tabular-nums text-muted-foreground">
                  {completed} of {steps.length} done
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 gap-1 text-[11px]"
                  onClick={reset}
                >
                  <RotateCcw className="size-3" /> Reset
                </Button>
              </div>
            </div>
            <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-300"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>

          <ol className="mt-3 space-y-2">
            {steps.map((step) => {
              const index = guide.steps.indexOf(step);
              const isDone = Boolean(done[key(guide.id, index)]);
              return (
                <li
                  key={step.title}
                  className={cn(
                    "rounded-2xl border bg-card p-4 transition-colors",
                    isDone ? "border-primary/25 bg-primary/[0.04]" : "border-border/80",
                  )}
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => toggle(step, index)}
                      aria-label={isDone ? "Mark step as not done" : "Mark step as done"}
                      className={cn(
                        "mt-0.5 flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full border text-[11px] font-semibold transition-colors",
                        isDone
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-secondary/60 text-muted-foreground hover:border-primary/40",
                      )}
                    >
                      {isDone ? <Check className="size-3.5" /> : index + 1}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          "text-[13.5px] font-semibold",
                          isDone && "text-muted-foreground line-through",
                        )}
                      >
                        {step.title}
                      </p>
                      <p className="mt-1 text-[12px] leading-5 text-muted-foreground">
                        {step.detail}
                      </p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        {step.to && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 gap-1 rounded-lg text-[11px]"
                            onClick={() => navigate(step.to!)}
                          >
                            {step.action ?? "Open the page"}
                            <ArrowRight className="size-3" />
                          </Button>
                        )}
                        {step.elsewhere && (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-border/80 bg-secondary/40 px-2 py-1 text-[10.5px] font-medium text-muted-foreground">
                            <ExternalLink className="size-3" /> Done in the {step.elsewhere}
                          </span>
                        )}
                        {!step.to && !step.elsewhere && step.action && (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-border/80 bg-secondary/40 px-2 py-1 text-[10.5px] font-medium text-muted-foreground">
                            <CheckCircle2 className="size-3" /> {step.action}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>

          {steps.length === 0 && (
            <p className="mt-4 rounded-2xl border border-border/80 bg-card p-5 text-[12.5px] text-muted-foreground">
              This guide has no steps for your role. Ask an administrator if you need more
              access.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
