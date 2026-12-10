import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { CheckCircle2, CircleHelp, PlayCircle, RotateCcw } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { toursFor, type Tour, type TourStep } from "./tours";

/** Built-in welcome notes; when Studio still has these, no extra "from the team" steps are added. */
const DEFAULT_WELCOME_TITLES = ["Start at home", "Find your work", "Keep the record current", "Use the Knowledge Hub", "Ask for help", "Make it yours"];

export type WelcomeData = { title?: string; body?: string; steps?: Array<{ title: string; body: string }> };

function storageKey(userId: string) {
  return `gatheros:tours:v3:${userId}`;
}

function readDone(userId?: string): string[] {
  if (!userId) return [];
  try {
    return JSON.parse(window.localStorage.getItem(storageKey(userId)) ?? "[]") as string[];
  } catch {
    return [];
  }
}

function writeDone(userId: string, done: string[]) {
  try {
    window.localStorage.setItem(storageKey(userId), JSON.stringify(done));
  } catch {
    // Private browsing: tours simply show as new next time.
  }
}

type TourContextValue = {
  tours: Tour[];
  done: string[];
  start: (id: string) => void;
  resetAll: () => void;
};

const TourContext = createContext<TourContextValue | null>(null);

export function useTours() {
  const value = useContext(TourContext);
  if (!value) throw new Error("useTours must be used inside TourProvider");
  return value;
}

/** Steps pointing at menu items are skipped when that item isn't on screen (the sidebar on a phone, or a collapsed group). */
const OPTIONAL_TARGETS = ['[data-tour="nav"]', '[data-tour="menu"]', '[data-tour="search"]'];
const isOptional = (target?: string) => !!target && (OPTIONAL_TARGETS.includes(target) || target.startsWith('[data-tour="nav-'));

function visibleElement(selector?: string): HTMLElement | null {
  if (!selector) return null;
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  const style = window.getComputedStyle(el);
  if (rect.width === 0 || rect.height === 0 || style.visibility === "hidden" || style.display === "none") return null;
  return el;
}

export function TourProvider({
  userId,
  access,
  welcome,
  children,
}: {
  /** Tours start once this is known; progress is kept per person in this browser. */
  userId?: string;
  access?: Record<string, { read: boolean }>;
  /** Welcome title, introduction and notes from Studio. */
  welcome?: WelcomeData;
  children: ReactNode;
}) {
  const tours = useMemo(() => {
    const list = toursFor(access);
    return list.map((tour) => {
      if (tour.id !== "welcome") return tour;
      const [first, ...rest] = tour.steps;
      const notes = (welcome?.steps ?? []).filter((step) => step.title && !DEFAULT_WELCOME_TITLES.includes(step.title));
      return {
        ...tour,
        steps: [
          { ...first, title: welcome?.title || first.title, body: welcome?.body && welcome.body !== "This short tour shows you where things are. You can skip it and replay it from your profile menu at any time." ? welcome.body : first.body },
          ...rest.slice(0, -1),
          ...notes.map((note) => ({ title: note.title, body: note.body })),
          rest[rest.length - 1],
        ],
      };
    });
  }, [access, welcome]);
  const [doneState, setDoneState] = useState<{ userId?: string; done: string[] }>({ done: [] });
  const done = useMemo(() => (doneState.userId === userId ? doneState.done : readDone(userId)), [doneState, userId]);
  const toursDone = userId && access ? done : undefined;
  const autoStart = Boolean(userId && access);
  const [active, setActive] = useState<{ tour: Tour; index: number } | null>(null);
  const autoStarted = useRef(false);

  const start = useCallback(
    (id: string) => {
      const tour = tours.find((t) => t.id === id);
      if (tour) setActive({ tour, index: 0 });
    },
    [tours],
  );

  const finish = useCallback(
    (tour: Tour) => {
      setActive(null);
      if (!userId) return;
      const next = done.includes(tour.id) ? done : [...done, tour.id];
      writeDone(userId, next);
      setDoneState({ userId, done: next });
    },
    [userId, done],
  );

  const resetAll = useCallback(() => {
    if (!userId) return;
    writeDone(userId, []);
    setDoneState({ userId, done: [] });
  }, [userId]);

  // Start the welcome tour once, shortly after a new person's first page loads.
  const startRef = useRef(start);
  useEffect(() => {
    startRef.current = start;
  }, [start]);
  useEffect(() => {
    if (!autoStart || autoStarted.current || toursDone === undefined) return;
    if (!tours.some((t) => t.id === "welcome") || done.includes("welcome")) return;
    autoStarted.current = true;
    window.setTimeout(() => startRef.current("welcome"), 900);
  }, [autoStart, toursDone, tours, done]);

  const value = useMemo(() => ({ tours, done, start, resetAll }), [tours, done, start, resetAll]);

  return (
    <TourContext.Provider value={value}>
      {children}
      {active && (
        <TourOverlay
          key={`${active.tour.id}-${active.index}`}
          tour={active.tour}
          index={active.index}
          onIndex={(index) => setActive({ tour: active.tour, index })}
          onFinish={() => finish(active.tour)}
          nextTour={active.tour.next ? tours.find((t) => t.id === active.tour.next) : undefined}
          onNextTour={(id) => {
            finish(active.tour);
            window.setTimeout(() => start(id), 200);
          }}
        />
      )}
    </TourContext.Provider>
  );
}

type Rect = { top: number; left: number; width: number; height: number };

function TourOverlay({ tour, index, onIndex, onFinish, nextTour, onNextTour }: { tour: Tour; index: number; onIndex: (index: number) => void; onFinish: () => void; nextTour?: Tour; onNextTour: (id: string) => void }) {
  const step: TourStep = tour.steps[index];
  const navigate = useNavigate();
  const location = useLocation();
  const [rect, setRect] = useState<Rect | null>(null);
  const [ready, setReady] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const directionRef = useRef<1 | -1>(1);
  const last = index === tour.steps.length - 1;

  const go = useCallback(
    (direction: 1 | -1) => {
      directionRef.current = direction;
      const next = index + direction;
      if (next < 0) return;
      if (next >= tour.steps.length) onFinish();
      else onIndex(next);
    },
    [index, tour.steps.length, onFinish, onIndex],
  );

  // Open the step's page, then wait for its target to appear.
  useEffect(() => {
    if (step.route && location.pathname !== step.route) {
      navigate(step.route);
      return;
    }
    let tries = 0;
    let cancelled = false;
    const find = () => {
      if (cancelled) return;
      const el = visibleElement(step.target);
      if (el || !step.target) {
        if (el) {
          const r = el.getBoundingClientRect();
          if (r.top < 70 || r.bottom > window.innerHeight - 40) el.scrollIntoView({ block: "center", behavior: "smooth" });
        }
        window.setTimeout(() => !cancelled && setReady(true), el ? 250 : 0);
        return;
      }
      // Header items are always rendered at once, so a missing one is hidden at this screen size: skip it.
      if (isOptional(step.target)) return go(directionRef.current);
      if (++tries < 15) window.setTimeout(find, 100);
      else setReady(true);
    };
    find();
    return () => {
      cancelled = true;
    };
  }, [step, location.pathname, navigate, go]);

  // Keep the highlight on the element as the page scrolls or resizes.
  useLayoutEffect(() => {
    if (!ready) return;
    const measure = () => {
      const el = visibleElement(step.target);
      if (!el) return setRect(null);
      const r = el.getBoundingClientRect();
      setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
    };
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
      observer.disconnect();
    };
  }, [ready, step.target]);

  useEffect(() => {
    if (ready) cardRef.current?.focus();
  }, [ready]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onFinish();
      else if (event.key === "ArrowRight") go(1);
      else if (event.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, onFinish]);

  if (!ready) return <div className="fixed inset-0 z-[90] bg-[#172C42]/40" aria-hidden="true" />;

  const pad = 6;
  const small = window.innerWidth < 640;
  const cardWidth = Math.min(380, window.innerWidth - 24);
  let cardStyle: React.CSSProperties;
  if (!rect || small) {
    cardStyle = small && rect ? { left: 12, right: 12, bottom: 12 } : { left: "50%", top: "50%", transform: "translate(-50%, -50%)", width: Math.min(460, window.innerWidth - 24) };
  } else {
    const below = rect.top + rect.height + pad + 12;
    const fitsBelow = below + 240 < window.innerHeight;
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - cardWidth - 12));
    cardStyle = fitsBelow ? { top: below, left, width: cardWidth } : { top: Math.max(12, rect.top - pad - 12 - 230), left, width: cardWidth };
  }

  return (
    <div className="fixed inset-0 z-[90]" role="presentation">
      {rect ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-xl border-2 border-[#33CC7A] transition-all duration-200"
          style={{ top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2, boxShadow: "0 0 0 9999px rgba(23, 44, 66, 0.6)" }}
        />
      ) : (
        <div className="fixed inset-0 bg-[#172C42]/60" aria-hidden="true" />
      )}
      <div
        ref={cardRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-step-title"
        className="fixed overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-2xl outline-none before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-[#33CC7A]"
        style={cardStyle}
      >
        <div className="flex items-center justify-between gap-3">
          <p className="eyebrow text-[#1A8F52] text-[10px] font-bold uppercase tracking-[0.14em]">{tour.title} · {index + 1} of {tour.steps.length}</p>
          <button type="button" onClick={onFinish} className="cursor-pointer text-[0.68rem] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
            Skip tour
          </button>
        </div>
        <h2 id="tour-step-title" className="mt-2 font-display text-lg font-bold leading-snug text-foreground">{step.title}</h2>
        <p className="mt-2 text-[0.8rem] leading-6 text-muted-foreground">{step.body}</p>
        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="flex gap-1" aria-hidden="true">
            {tour.steps.map((_, i) => (
              <span key={i} className={`h-1.5 ${i === index ? "w-4 bg-[#33CC7A]" : "w-1.5 bg-border"}`} />
            ))}
          </div>
          <div className="flex gap-2">
            {last && nextTour && (
              <Button type="button" variant="outline" size="sm" className="cursor-pointer rounded-lg" onClick={() => onNextTour(nextTour.id)}>
                Next: {nextTour.title}
              </Button>
            )}
            {index > 0 && !(last && nextTour) && (
              <Button type="button" variant="outline" size="sm" className="cursor-pointer rounded-lg" onClick={() => go(-1)}>
                Back
              </Button>
            )}
            <Button type="button" size="sm" className="cursor-pointer rounded-lg bg-[#172C42] text-[11px] font-semibold text-white hover:bg-[#1F3954]" onClick={() => go(1)}>
              {last ? "Finish" : "Next"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** The Help menu in the header: every tour, which ones are done, and a way to start any of them. */
export function HelpMenu() {
  const { tours, done, start, resetAll } = useTours();
  const [open, setOpen] = useState(false);
  if (!tours.length) return null;
  const finished = tours.filter((t) => done.includes(t.id)).length;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon-sm" className="relative cursor-pointer rounded-xl" aria-label="Help and guided tours" title="Guided tours" data-tour="help">
          <CircleHelp className="size-4" />
          {finished === 0 && <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-[#33CC7A] ring-2 ring-background" />}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(360px,calc(100vw-2rem))] border-border bg-card p-0">
        <div className="border-b border-border px-4 py-3">
          <p className="font-display text-sm font-semibold text-foreground">Help &amp; guided tours</p>
          <p className="text-[0.68rem] text-muted-foreground">{finished} of {tours.length} tours done. Each takes a minute or two.</p>
        </div>
        <ul className="max-h-[60vh] overflow-y-auto py-1">
          {tours.map((tour) => {
            const isDone = done.includes(tour.id);
            return (
              <li key={tour.id}>
                <button
                  type="button"
                  className="flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left hover:bg-muted"
                  onClick={() => {
                    setOpen(false);
                    start(tour.id);
                  }}
                >
                  {isDone ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#33CC7A]" /> : <PlayCircle className="mt-0.5 size-4 shrink-0 text-foreground" />}
                  <span>
                    <span className="block font-display text-[0.78rem] font-semibold text-foreground">{tour.title}</span>
                    <span className="block text-[0.68rem] leading-5 text-muted-foreground">{tour.summary} · {tour.minutes} min</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="flex items-center justify-between border-t border-border px-4 py-2.5">
          <a href="mailto:admin@thegatheringandco.online" className="text-[0.68rem] text-foreground hover:text-[#33CC7A]">Still stuck? Email admin@</a>
          <button type="button" onClick={resetAll} className="flex cursor-pointer items-center gap-1 text-[0.68rem] text-muted-foreground hover:text-foreground">
            <RotateCcw className="size-3" /> Reset
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
