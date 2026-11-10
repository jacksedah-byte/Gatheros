import { BrandMark } from "@/components/BrandMark";
import { useBranding } from "@/hooks/use-branding";
import { cn } from "@/lib/utils";
import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Banknote,
  Bot,
  CalendarDays,
  Check,
  ChevronRight,
  CircleDot,
  Command,
  FolderKanban,
  Globe2,
  Handshake,
  LayoutGrid,
  Lock,
  Menu,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
  X,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router";

const ENTER = "/auth?returnTo=/dashboard";

const NAV = [
  { label: "Platform", href: "#platform" },
  { label: "Capabilities", href: "#capabilities" },
  { label: "Modules", href: "#modules" },
  { label: "Governance", href: "#governance" },
];

const GROUPS = [
  {
    index: "01",
    label: "Command",
    blurb: "The daily pulse of the company.",
    items: [
      "Executive overview",
      "Configurable dashboards",
      "Calendar",
      "Global search & ⌘K",
      "Notifications",
    ],
  },
  {
    index: "02",
    label: "Commercial",
    blurb: "From first conversation to signed commitment.",
    items: [
      "Clients & CRM",
      "Leads & opportunities",
      "Proposals & tenders",
      "Sponsors & packages",
      "Partnerships & MOUs",
    ],
  },
  {
    index: "03",
    label: "Delivery",
    blurb: "The work that turns a brief into an experience.",
    items: [
      "Projects & tasks",
      "Events & editions",
      "Run sheets & sessions",
      "Event properties",
      "Speakers & talent",
    ],
  },
  {
    index: "04",
    label: "Control",
    blurb: "Money, supply and obligations, connected.",
    items: [
      "Budgets & invoices",
      "Payments & expenses",
      "Procurement & POs",
      "Suppliers & venues",
      "Contracts & legal",
    ],
  },
  {
    index: "05",
    label: "Engagement",
    blurb: "Everyone the work touches, in one record system.",
    items: [
      "Guests & ticketing",
      "Check-in",
      "Marketing & content",
      "People & timesheets",
      "Assets & inventory",
    ],
  },
  {
    index: "06",
    label: "Governance",
    blurb: "Evidence, learning and institutional memory.",
    items: [
      "Risk & compliance",
      "Incidents",
      "Monitoring & evaluation",
      "Knowledge & SOPs",
      "Website CMS",
      "Reports",
    ],
  },
];

const PRINCIPLES = [
  {
    icon: Lock,
    title: "Permissions enforced on the server",
    body: "Fourteen operating roles with module-level read and write capability. The interface hides what a role cannot use; the backend refuses it regardless.",
  },
  {
    icon: ShieldCheck,
    title: "An audit trail, not an activity feed",
    body: "Creates, edits, approvals, payments and check-ins are written to immutable audit records with the operator's identity attached.",
  },
  {
    icon: LayoutGrid,
    title: "Relational records, not spreadsheets",
    body: "Projects, events, budgets, suppliers, sponsors and guests are linked entities. One change propagates through the systems that depend on it.",
  },
  {
    icon: CircleDot,
    title: "Demonstration data, clearly labelled",
    body: "The seeded workspace is evaluation data. A persistent banner marks it, and administrators can clear or restore it at any time.",
  },
];

const MODULES = [
  "CRM",
  "Business development",
  "Projects",
  "Events",
  "Properties",
  "Finance",
  "Procurement",
  "Suppliers",
  "Sponsors",
  "Guests",
  "Marketing",
  "People",
  "Assets",
  "Contracts",
  "Risk",
  "M&E",
  "Knowledge",
  "CMS",
  "Reports",
  "Intelligence",
];

const fadeUp = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-80px" },
  transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] as const },
};

function Brand({ light = false }: { light?: boolean }) {
  const { appName, companyName } = useBranding();
  return (
    <Link to="/" className="group flex items-center gap-3">
      <span
        className={cn(
          "flex size-9 items-center justify-center rounded-xl transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-105",
          light ? "bg-white/[0.07] ring-1 ring-white/10" : "bg-[#0B6B4F]/8 ring-1 ring-[#0B6B4F]/10",
        )}
      >
        <BrandMark className="size-7 rounded-lg" />
      </span>
      <span>
        <span
          className={cn(
            "font-display block text-[14px] leading-none font-semibold tracking-[-0.025em]",
            light ? "text-white" : "text-[#0B211A]",
          )}
        >
          {appName}
        </span>
        <span
          className={cn(
            "mt-1.5 block text-[8px] tracking-[0.19em] uppercase",
            light ? "text-white/38" : "text-[#0B211A]/40",
          )}
        >
          {companyName}
        </span>
      </span>
    </Link>
  );
}

function Eyebrow({ children, dark = false }: { children: ReactNode; dark?: boolean }) {
  return (
    <div
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[9px] font-semibold tracking-[0.16em] uppercase",
        dark
          ? "border-white/10 bg-white/[0.045] text-[#8CE6C3]"
          : "border-[#0B6B4F]/12 bg-[#0B6B4F]/[0.055] text-[#0B6B4F]",
      )}
    >
      <span className="relative flex size-1.5">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-current opacity-40" />
        <span className="relative inline-flex size-1.5 rounded-full bg-current" />
      </span>
      {children}
    </div>
  );
}

function MiniMetric({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: "green" | "blue";
}) {
  return (
    <div className="rounded-xl border border-white/[0.075] bg-white/[0.04] px-3 py-2.5">
      <p className="text-[8px] tracking-[0.12em] text-white/30 uppercase">{label}</p>
      <p
        className={cn(
          "font-display mt-1 text-[16px] font-semibold tracking-tight",
          accent === "blue" ? "text-[#8BD3F5]" : "text-[#87E4C0]",
        )}
      >
        {value}
      </p>
    </div>
  );
}

function HeroPreview() {
  const reduce = useReducedMotion();
  return (
    <div className="relative mx-auto w-full max-w-[560px] lg:ml-auto">
      <div className="pointer-events-none absolute -inset-10 rounded-full bg-[#1D8A68]/20 blur-[80px]" />
      <div className="pointer-events-none absolute -top-12 -right-8 size-48 rounded-full bg-[#2C8BC1]/20 blur-[64px]" />

      <motion.div
        initial={{ opacity: 0, y: 32, rotateX: 4 }}
        animate={{ opacity: 1, y: 0, rotateX: 0 }}
        transition={{ duration: 1, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="relative rounded-[1.75rem] border border-white/[0.13] bg-[#092219]/90 p-3.5 shadow-[0_50px_140px_-40px_rgba(0,0,0,0.95)] backdrop-blur-xl sm:p-4"
      >
        <div className="rounded-[1.35rem] border border-white/[0.06] bg-[#061A13] p-4 sm:p-5">
          <div className="flex items-center justify-between border-b border-white/[0.07] pb-4">
            <div className="flex items-center gap-2">
              <span className="size-2 rounded-full bg-[#E36C5C]" />
              <span className="size-2 rounded-full bg-[#E5B85C]" />
              <span className="size-2 rounded-full bg-[#63C89A]" />
              <span className="ml-2 hidden text-[9px] tracking-[0.1em] text-white/30 uppercase sm:block">
                Command centre
              </span>
            </div>
            <span className="flex items-center gap-1.5 rounded-full border border-[#72DCB6]/20 bg-[#72DCB6]/10 px-2 py-1 text-[8px] font-semibold tracking-[0.12em] text-[#8CE6C3] uppercase">
              <span className="size-1.5 rounded-full bg-[#72DCB6] animate-soft-pulse" />
              Live
            </span>
          </div>

          <div className="mt-4 flex items-start justify-between gap-4">
            <div>
              <p className="text-[8px] tracking-[0.16em] text-white/28 uppercase">Today · Nairobi</p>
              <h3 className="font-display mt-1 text-[21px] leading-tight font-semibold tracking-[-0.035em] text-white">
                The room is ready.
              </h3>
            </div>
            <div className="flex -space-x-1.5">
              {["AK", "NM", "JO"].map((initials, index) => (
                <span
                  key={initials}
                  className={cn(
                    "flex size-7 items-center justify-center rounded-full border-2 border-[#061A13] text-[8px] font-bold text-white",
                    index === 0 && "bg-[#0B6B4F]",
                    index === 1 && "bg-[#155F8D]",
                    index === 2 && "bg-[#4A7A67]",
                  )}
                >
                  {initials}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            <MiniMetric label="Active projects" value="12" />
            <MiniMetric label="Guest check-in" value="84%" accent="blue" />
            <MiniMetric label="Decisions" value="03" />
          </div>

          <div className="mt-3 rounded-xl border border-white/[0.065] bg-white/[0.025] p-3.5">
            <div className="flex items-center justify-between">
              <p className="text-[8px] font-semibold tracking-[0.15em] text-white/35 uppercase">Run of show</p>
              <span className="text-[8px] text-[#8CE6C3]/75">On schedule</span>
            </div>
            <div className="mt-3 space-y-2.5">
              {[
                { time: "18:00", label: "Guest arrivals & check-in", detail: "126 / 150", width: "84%" },
                { time: "19:30", label: "Keynote & welcome", detail: "Ready", width: "100%" },
                { time: "20:15", label: "Dinner service", detail: "In progress", width: "62%" },
              ].map((item) => (
                <div key={item.label} className="grid grid-cols-[38px_1fr_auto] items-center gap-2.5">
                  <span className="font-mono text-[8px] text-white/28">{item.time}</span>
                  <div className="min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[9.5px] text-white/72">{item.label}</span>
                      <span className="shrink-0 text-[8px] text-white/32">{item.detail}</span>
                    </div>
                    <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/[0.07]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#2A9A73] to-[#5EC7E8]"
                        style={{ width: item.width }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-3 flex gap-2">
            <div className="flex flex-1 items-center gap-2 rounded-xl border border-[#E0A64D]/15 bg-[#E0A64D]/[0.065] px-3 py-2.5">
              <span className="flex size-6 items-center justify-center rounded-lg bg-[#E0A64D]/10 text-[#EAC57E]">
                <Sparkles className="size-3" />
              </span>
              <div>
                <p className="text-[8.5px] font-medium text-white/70">3 decisions need you</p>
                <p className="text-[7.5px] text-white/30">Finance · delivery · risk</p>
              </div>
            </div>
            <div className="hidden flex-1 items-center gap-2 rounded-xl border border-white/[0.065] bg-white/[0.025] px-3 py-2.5 sm:flex">
              <span className="flex size-6 items-center justify-center rounded-lg bg-[#5BB9E8]/10 text-[#8BD3F5]">
                <CalendarDays className="size-3" />
              </span>
              <div>
                <p className="text-[8.5px] font-medium text-white/70">Next: EABC Dinner</p>
                <p className="text-[7.5px] text-white/30">6 days · 150 guests</p>
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      <div className={cn("absolute -bottom-6 -left-4 hidden sm:block", !reduce && "animate-float-delayed")}>
        <div className="w-[190px] rounded-2xl border border-white/15 bg-white/[0.09] p-3.5 shadow-[0_24px_60px_-25px_rgba(0,0,0,0.75)] backdrop-blur-2xl">
          <div className="flex items-center justify-between">
            <span className="flex size-7 items-center justify-center rounded-lg bg-[#72DCB6]/15 text-[#8CE6C3]">
              <Ticket className="size-3.5" />
            </span>
            <span className="text-[8px] font-semibold text-[#8CE6C3]">84%</span>
          </div>
          <p className="mt-2.5 text-[10px] font-semibold text-white">Guest check-in</p>
          <p className="mt-0.5 text-[8px] text-white/35">126 of 150 recorded guests</p>
          <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-[84%] rounded-full bg-gradient-to-r from-[#72DCB6] to-[#5BB9E8]" />
          </div>
        </div>
      </div>

      <div className={cn("absolute -top-8 -right-3 hidden lg:block", !reduce && "animate-float")}>
        <div className="rounded-2xl border border-white/12 bg-[#0B3152]/80 px-3.5 py-3 shadow-[0_20px_50px_-25px_rgba(0,0,0,0.8)] backdrop-blur-xl">
          <div className="flex items-center gap-2">
            <span className="flex size-6 items-center justify-center rounded-full bg-[#5BB9E8]/15 text-[#9BDDF7]">
              <Check className="size-3" />
            </span>
            <div>
              <p className="text-[8.5px] font-semibold text-white">Invoice settled</p>
              <p className="text-[7.5px] text-white/35">Payment linked to record</p>
            </div>
          </div>
        </div>
      </div>

      <p className="mt-4 text-center text-[8px] tracking-[0.13em] text-white/22 uppercase">
        Illustrative product preview · actual records depend on your workspace
      </p>
    </div>
  );
}

function FeatureCard({
  eyebrow,
  title,
  body,
  icon,
  children,
  className,
  dark = false,
  blue = false,
}: {
  eyebrow: string;
  title: string;
  body: string;
  icon: ReactNode;
  children: ReactNode;
  className?: string;
  dark?: boolean;
  blue?: boolean;
}) {
  return (
    <motion.article
      {...fadeUp}
      className={cn(
        "card-lift group relative overflow-hidden rounded-[1.75rem] border p-6 md:p-7",
        dark
          ? "border-white/10 bg-[#081F18] text-white shadow-[0_30px_80px_-55px_rgba(0,0,0,0.85)]"
          : blue
            ? "border-[#155F8D]/15 bg-[linear-gradient(145deg,#0D496B_0%,#0C6354_100%)] text-white shadow-[0_30px_80px_-50px_rgba(9,61,73,0.7)]"
            : "border-[#0B211A]/8 bg-white text-[#0B211A] panel-shadow",
        className,
      )}
    >
      <div className={cn("flex items-center gap-2.5", dark || blue ? "text-[#8CE6C3]" : "text-[#0B6B4F]")}>
        <span
          className={cn(
            "flex size-8 items-center justify-center rounded-xl border",
            dark || blue ? "border-white/10 bg-white/[0.055]" : "border-[#0B6B4F]/10 bg-[#0B6B4F]/[0.055]",
          )}
        >
          {icon}
        </span>
        <span className="text-[9px] font-semibold tracking-[0.15em] uppercase">{eyebrow}</span>
      </div>
      <h3 className="font-display mt-5 max-w-[480px] text-[clamp(1.35rem,2.5vw,2rem)] leading-[1.08] font-semibold tracking-[-0.04em]">
        {title}
      </h3>
      <p
        className={cn(
          "mt-3 max-w-[510px] text-[12px] leading-6",
          dark || blue ? "text-white/48" : "text-[#0B211A]/55",
        )}
      >
        {body}
      </p>
      <div className="mt-6">{children}</div>
    </motion.article>
  );
}

export default function Landing() {
  const { appName } = useBranding();
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 130, damping: 28, mass: 0.35 });
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeGroup, setActiveGroup] = useState(2);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  const group = GROUPS[activeGroup];

  return (
    <div className="min-h-screen bg-[#F3F8F5] font-sans text-[#0B211A] antialiased">
      <motion.div
        style={{ scaleX: progress }}
        className="fixed inset-x-0 top-0 z-[70] h-[2px] origin-left bg-gradient-to-r from-[#72DCB6] via-[#5BB9E8] to-[#0B6B4F]"
      />

      <header
        className={cn(
          "fixed inset-x-0 top-0 z-50 transition-all duration-500",
          scrolled
            ? "border-b border-white/[0.08] bg-[#061A14]/88 shadow-[0_10px_40px_-20px_rgba(0,0,0,0.5)] backdrop-blur-xl"
            : "bg-transparent",
        )}
      >
        <div className="mx-auto flex h-20 max-w-[1320px] items-center justify-between px-5 md:px-8">
          <Brand light />
          <nav className="hidden items-center gap-8 text-[11px] font-medium text-white/55 md:flex">
            {NAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="group relative py-2 transition-colors hover:text-white"
              >
                {item.label}
                <span className="absolute inset-x-0 -bottom-0.5 h-px origin-left scale-x-0 bg-gradient-to-r from-[#72DCB6] to-[#5BB9E8] transition-transform duration-300 group-hover:scale-x-100" />
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2.5">
            <Link
              to={ENTER}
              className="hidden h-10 items-center px-3 text-[11px] font-medium text-white/60 transition-colors hover:text-white sm:flex"
            >
              Sign in
            </Link>
            <Link
              to={ENTER}
              className="group relative inline-flex h-10 items-center gap-2 overflow-hidden rounded-xl border border-[#8CE6C3]/20 bg-[#0B6B4F] px-4 text-[10px] font-bold tracking-[0.1em] text-white uppercase shadow-[0_8px_30px_-12px_rgba(114,220,182,0.55)] transition-all hover:-translate-y-0.5 hover:bg-[#0E7C5C]"
            >
              <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/15 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
              <span className="hidden sm:inline">Enter workspace</span>
              <span className="sm:hidden">Enter</span>
              <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((open) => !open)}
              className="flex size-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.055] text-white/75 transition-colors hover:bg-white/10 md:hidden"
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="size-4" /> : <Menu className="size-4" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden border-t border-white/[0.08] bg-[#061A14]/97 backdrop-blur-xl md:hidden"
            >
              <nav className="mx-auto grid max-w-[1320px] gap-1 px-5 py-5">
                {NAV.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center justify-between rounded-xl px-3 py-3 text-[13px] text-white/70 transition-colors hover:bg-white/[0.055] hover:text-white"
                  >
                    {item.label}
                    <ArrowUpRight className="size-3.5 text-white/25" />
                  </a>
                ))}
                <Link
                  to={ENTER}
                  className="mt-2 flex items-center justify-center gap-2 rounded-xl bg-[#0B6B4F] px-4 py-3.5 text-[10px] font-bold tracking-[0.12em] text-white uppercase"
                >
                  Enter workspace <ArrowUpRight className="size-3.5" />
                </Link>
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main>
        <section className="relative overflow-hidden bg-[#061A14] pt-28 text-[#F3FBF7] md:pt-32">
          <div className="pointer-events-none absolute inset-0" aria-hidden>
            <div className="absolute inset-0 grid-veil" />
            <div className="absolute -top-40 left-[48%] h-[620px] w-[620px] -translate-x-1/2 rounded-full bg-[#0E7A5C]/28 blur-[150px]" />
            <div className="absolute top-[16%] right-[-18%] h-[600px] w-[600px] rounded-full bg-[#155F8D]/28 blur-[170px]" />
            <div className="absolute bottom-[-30%] left-[-10%] h-[500px] w-[500px] rounded-full bg-[#1C8C68]/18 blur-[150px]" />
          </div>

          <div className="relative mx-auto grid max-w-[1320px] items-center gap-16 px-5 pb-24 md:grid-cols-[1.02fr_0.98fr] md:px-8 md:pb-32 lg:gap-20">
            <div>
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              >
                <Eyebrow dark>The operating system for live experiences</Eyebrow>
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
                className="font-display mt-7 max-w-[780px] text-[clamp(3rem,6.5vw,5.9rem)] leading-[0.93] font-semibold tracking-[-0.065em]"
              >
                Every gathering.
                <span className="mt-1 block text-gradient">One living</span>
                <span className="text-white/94">command centre.</span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.75, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="mt-7 max-w-[540px] text-[14px] leading-7 text-white/50 md:text-[15px]"
              >
                GatherOS connects clients, projects, venues, money, suppliers, sponsors and the people who make it
                happen — one calm, auditable record from first brief to final reconciliation.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.75, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="mt-9 flex flex-wrap items-center gap-3"
              >
                <Link
                  to={ENTER}
                  className="group relative inline-flex h-12 items-center gap-2.5 overflow-hidden rounded-xl bg-[#F3FBF7] px-6 text-[10px] font-bold tracking-[0.11em] text-[#082219] uppercase shadow-[0_18px_40px_-20px_rgba(243,251,247,0.35)] transition-all hover:-translate-y-0.5 hover:bg-white"
                >
                  <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-[#72DCB6]/35 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
                  Enter the workspace
                  <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </Link>
                <a
                  href="#platform"
                  className="inline-flex h-12 items-center gap-2 rounded-xl border border-white/12 bg-white/[0.045] px-5 text-[10px] font-semibold tracking-[0.11em] text-white/70 uppercase backdrop-blur transition-all hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.075] hover:text-white"
                >
                  Explore the system
                  <ChevronRight className="size-3.5" />
                </a>
              </motion.div>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.9, delay: 0.38 }}
                className="mt-12 flex flex-wrap gap-x-5 gap-y-3 text-[9px] font-medium tracking-[0.08em] text-white/34 uppercase"
              >
                {["Server-enforced roles", "Immutable audit trail", "Real relational records", "Live event mode"].map(
                  (item) => (
                    <span key={item} className="flex items-center gap-1.5">
                      <Check className="size-3 text-[#72DCB6]" /> {item}
                    </span>
                  ),
                )}
              </motion.div>
            </div>

            <HeroPreview />
          </div>

          <div className="relative overflow-hidden border-y border-white/[0.075] bg-white/[0.018] py-4">
            <div className={cn("flex w-max items-center", !reduce && "marquee-track")}>
              {[...MODULES, ...MODULES].map((item, index) => (
                <span
                  key={`${item}-${index}`}
                  className="flex items-center gap-3 px-6 text-[9px] tracking-[0.16em] whitespace-nowrap text-white/32 uppercase"
                  aria-hidden={index >= MODULES.length}
                >
                  <span className="size-1 rounded-full bg-[#5BB9E8]/60" />
                  {item}
                </span>
              ))}
            </div>
          </div>
        </section>

        <section id="platform" className="relative overflow-hidden bg-[#F3F8F5]">
          <div className="pointer-events-none absolute inset-0 grid-veil-dark opacity-70" aria-hidden />
          <div className="relative mx-auto max-w-[1320px] px-5 py-20 md:px-8 md:py-28">
            <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
              <motion.div {...fadeUp} className="lg:col-span-6">
                <Eyebrow>The gap we built for</Eyebrow>
                <h2 className="font-display mt-6 max-w-[620px] text-[clamp(2.35rem,4.6vw,3.9rem)] leading-[0.98] font-semibold tracking-[-0.055em]">
                  The work between the brief and the applause,{" "}
                  <span className="text-gradient-dark">finally in one place.</span>
                </h2>
              </motion.div>
              <motion.div
                {...fadeUp}
                transition={{ ...fadeUp.transition, delay: 0.1 }}
                className="lg:col-span-6 lg:pt-10"
              >
                <p className="max-w-[560px] text-[15px] leading-8 text-[#0B211A]/65">
                  A gathering is not one deliverable. It is a client relationship, a commercial case, a production
                  plan, a venue licence, a supplier chain, a guest list, a budget, a safety file and a story.
                </p>
                <p className="mt-4 max-w-[560px] text-[12.5px] leading-6 text-[#0B211A]/48">
                  GatherOS replaces the handoffs between those systems with one operating record — built specifically
                  for how cultural, corporate and institutional gatherings are actually produced.
                </p>
                <div className="mt-7 flex flex-wrap gap-2">
                  {["One source", "One live view", "One history"].map((item) => (
                    <span
                      key={item}
                      className="rounded-full border border-[#0B6B4F]/12 bg-white/70 px-3 py-1.5 text-[10px] font-semibold text-[#0B6B4F]"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </motion.div>
            </div>

            <motion.div
              {...fadeUp}
              className="panel-shadow mt-16 grid grid-cols-2 overflow-hidden rounded-[1.75rem] border border-[#0B211A]/8 bg-white lg:grid-cols-4"
            >
              {[
                { value: "06", label: "Operating domains", detail: "Grouped by decisions, not departments." },
                { value: "25", label: "Connected modules", detail: "One record shared across the business." },
                { value: "14", label: "Role profiles", detail: "Module-level read and write access." },
                { value: "01", label: "Audit trail", detail: "Every material change has a name." },
              ].map((stat, index) => (
                <div
                  key={stat.label}
                  className={cn(
                    "relative px-6 py-7",
                    index < 3 && "border-r border-[#0B211A]/7",
                    index < 2 && "border-b border-[#0B211A]/7 lg:border-b-0",
                  )}
                >
                  <p className="font-display text-[clamp(2rem,4vw,3rem)] leading-none font-semibold tracking-[-0.06em] text-[#0B6B4F]">
                    {stat.value}
                  </p>
                  <p className="mt-3 text-[11px] font-semibold">{stat.label}</p>
                  <p className="mt-1 text-[10px] leading-4 text-[#0B211A]/42">{stat.detail}</p>
                </div>
              ))}
            </motion.div>
          </div>
        </section>

        <section id="capabilities" className="relative bg-[#EAF3EE] py-20 md:py-28">
          <div className="mx-auto max-w-[1320px] px-5 md:px-8">
            <motion.div {...fadeUp} className="mb-12 flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <div>
                <Eyebrow>In the operating detail</Eyebrow>
                <h2 className="font-display mt-5 max-w-[690px] text-[clamp(2.3rem,4.5vw,3.8rem)] leading-[0.98] font-semibold tracking-[-0.055em]">
                  Built where the work is hardest.
                </h2>
              </div>
              <p className="max-w-[320px] text-[12px] leading-6 text-[#0B211A]/48 md:pb-2">
                Not a generic admin dashboard. Purpose-built surfaces for the moments where delivery, money and trust
                are won or lost.
              </p>
            </motion.div>

            <div className="grid gap-4 lg:grid-cols-12">
              <FeatureCard
                className="lg:col-span-7"
                eyebrow="Event command centre"
                title="Run the room, not a spreadsheet."
                body="A dedicated live mode for event day: countdown, run-sheet progression, guest check-in, incident reporting and announcements — all against the real programme."
                icon={<CalendarDays className="size-4" />}
                dark
              >
                <div className="rounded-2xl border border-white/[0.08] bg-white/[0.035] p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="relative flex size-2 items-center justify-center">
                        <span className="absolute size-2 animate-ping rounded-full bg-[#72DCB6]/40" />
                        <span className="size-1.5 rounded-full bg-[#72DCB6]" />
                      </span>
                      <span className="text-[9px] font-semibold tracking-[0.12em] text-white/55 uppercase">
                        Event live now
                      </span>
                    </div>
                    <span className="rounded-full bg-[#72DCB6]/10 px-2 py-0.5 text-[8px] font-semibold text-[#8CE6C3]">
                      18:42
                    </span>
                  </div>
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {[
                      { label: "Check-in", value: "84%", detail: "126 of 150" },
                      { label: "Run sheet", value: "03", detail: "sessions live" },
                      { label: "Incidents", value: "00", detail: "all clear" },
                      { label: "Speakers", value: "08", detail: "confirmed" },
                    ].map((item) => (
                      <div key={item.label} className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3">
                        <p className="text-[8px] tracking-[0.1em] text-white/30 uppercase">{item.label}</p>
                        <div className="mt-1 flex items-baseline gap-2">
                          <span className="font-display text-[20px] font-semibold text-white">{item.value}</span>
                          <span className="text-[8px] text-white/30">{item.detail}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </FeatureCard>

              <FeatureCard
                className="lg:col-span-5"
                eyebrow="Financial control"
                title="Every shilling traced to a record."
                body="Budgets, invoices, payments and approvals recalculate server-side. Nothing exceeds a balance; every decision is attributable."
                icon={<Banknote className="size-4" />}
                blue
              >
                <div className="rounded-2xl border border-white/10 bg-white/[0.065] p-4 backdrop-blur">
                  <div className="flex items-center justify-between text-[9px] text-white/45">
                    <span>Invoiced vs approved</span>
                    <span className="rounded-full bg-[#8CE6C3]/10 px-2 py-0.5 font-semibold text-[#8CE6C3]">
                      Live ledger
                    </span>
                  </div>
                  <div className="mt-5 flex h-24 items-end gap-2">
                    {[36, 52, 44, 68, 58, 84, 72, 94].map((height, index) => (
                      <div key={index} className="flex flex-1 items-end gap-1">
                        <div
                          className="w-full rounded-t-[3px] bg-white/18"
                          style={{ height: `${height * 0.75}%` }}
                        />
                        <div
                          className="w-full rounded-t-[3px] bg-gradient-to-t from-[#3AC19A] to-[#8CE6C3]"
                          style={{ height: `${height}%` }}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 flex items-center gap-4 text-[8px] text-white/40">
                    <span className="flex items-center gap-1.5">
                      <span className="size-1.5 bg-white/20" /> Invoiced
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="size-1.5 bg-[#8CE6C3]" /> Approved
                    </span>
                  </div>
                </div>
              </FeatureCard>

              <FeatureCard
                className="lg:col-span-5"
                eyebrow="The property register"
                title="Ownership stated. Licences watched."
                body="Venues and spaces record ownership categories, licence holders, expiry dates and site history. Producing an event never implies owning the property."
                icon={<Globe2 className="size-4" />}
              >
                <div className="relative h-48 overflow-hidden rounded-2xl border border-[#0B211A]/7 bg-[#EFF6F2]">
                  <div className="absolute inset-0 grid-veil-dark" />
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_40%,rgba(15,122,90,0.14),transparent_45%),radial-gradient(circle_at_78%_55%,rgba(21,95,141,0.16),transparent_45%)]" />
                  {[
                    { top: "28%", left: "22%" },
                    { top: "56%", left: "48%" },
                    { top: "38%", left: "76%" },
                  ].map((position, index) => (
                    <span
                      key={index}
                      className="absolute flex size-7 items-center justify-center rounded-full border border-white bg-white shadow-md"
                      style={position}
                    >
                      <span
                        className={cn(
                          "size-2 rounded-full",
                          index === 0 && "bg-[#0B6B4F]",
                          index === 1 && "bg-[#155F8D]",
                          index === 2 && "bg-[#E0A64D]",
                        )}
                      />
                    </span>
                  ))}
                  <div className="absolute right-3 bottom-3 left-3 flex items-center justify-between rounded-xl border border-[#0B211A]/7 bg-white/90 px-3 py-2 backdrop-blur">
                    <div>
                      <p className="text-[9px] font-semibold">Nyali Beachfront Pavilion</p>
                      <p className="text-[8px] text-[#0B211A]/42">Leased · licence monitored</p>
                    </div>
                    <span className="rounded-full bg-[#E0A64D]/10 px-2 py-0.5 text-[8px] font-semibold text-[#8E6420]">
                      Watch
                    </span>
                  </div>
                </div>
              </FeatureCard>

              <FeatureCard
                className="lg:col-span-7"
                eyebrow="Record-grounded intelligence"
                title="Answers with their sources attached."
                body="Ask about project health, receivables, expiring licences or sponsorship fulfilment. The assistant reads current records and links back to them — deterministic by design in this build."
                icon={<Bot className="size-4" />}
                dark
              >
                <div className="grid gap-3 sm:grid-cols-[0.9fr_1.1fr]">
                  <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-3.5">
                    <p className="text-[8px] tracking-[0.13em] text-white/30 uppercase">Ask GatherOS</p>
                    <div className="mt-3 rounded-xl rounded-tl-sm bg-white/[0.06] px-3 py-2.5 text-[10px] leading-5 text-white/70">
                      What needs my attention before Friday&apos;s dinner?
                    </div>
                    <div className="mt-3 flex items-center gap-1.5 text-[8px] text-[#8CE6C3]">
                      <Sparkles className="size-3" /> Reading current records
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[#72DCB6]/12 bg-[#72DCB6]/[0.045] p-3.5">
                    <p className="text-[8px] tracking-[0.13em] text-[#8CE6C3]/70 uppercase">Grounded answer</p>
                    <ul className="mt-3 space-y-2">
                      {[
                        "03 supplier confirmations are outstanding.",
                        "01 invoice is past its recorded due date.",
                        "Guest check-in plan is complete for 150 guests.",
                      ].map((item) => (
                        <li key={item} className="flex items-start gap-2 text-[9px] leading-4 text-white/58">
                          <Check className="mt-0.5 size-2.5 shrink-0 text-[#8CE6C3]" />
                          {item}
                        </li>
                      ))}
                    </ul>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {["Projects", "Finance", "Suppliers"].map((source) => (
                        <span
                          key={source}
                          className="rounded-full border border-white/10 px-2 py-0.5 text-[7.5px] text-white/32"
                        >
                          {source}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </FeatureCard>
            </div>
          </div>
        </section>

        <section id="modules" className="relative overflow-hidden bg-[#F3F8F5] py-20 md:py-28">
          <div className="pointer-events-none absolute inset-0 grid-veil-dark opacity-60" aria-hidden />
          <div className="relative mx-auto max-w-[1320px] px-5 md:px-8">
            <motion.div {...fadeUp} className="mb-12 max-w-[760px]">
              <Eyebrow>Capability map</Eyebrow>
              <h2 className="font-display mt-5 text-[clamp(2.3rem,4.5vw,3.8rem)] leading-[0.98] font-semibold tracking-[-0.055em]">
                Six domains. <span className="text-[#0B211A]/28">One connected ledger.</span>
              </h2>
              <p className="mt-4 max-w-[560px] text-[12.5px] leading-6 text-[#0B211A]/48">
                Pick a domain to see how the modules connect. The same project record appears in delivery, finance and
                governance without being re-keyed.
              </p>
            </motion.div>

            <div className="grid gap-4 lg:grid-cols-[0.78fr_1.22fr]">
              <motion.div {...fadeUp} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
                {GROUPS.map((item, index) => {
                  const active = index === activeGroup;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => setActiveGroup(index)}
                      className={cn(
                        "group relative overflow-hidden rounded-2xl border p-4 text-left transition-all duration-300",
                        active
                          ? "border-[#0B6B4F]/20 bg-[#0B2A20] text-white shadow-[0_18px_45px_-30px_rgba(7,31,23,0.8)]"
                          : "border-[#0B211A]/7 bg-white/65 text-[#0B211A] hover:border-[#0B6B4F]/18 hover:bg-white",
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="active-module-glow"
                          className="pointer-events-none absolute -top-10 -right-10 size-28 rounded-full bg-[#2A9A73]/25 blur-2xl"
                        />
                      )}
                      <div className="relative flex items-center gap-3">
                        <span
                          className={cn(
                            "font-mono text-[9px]",
                            active ? "text-[#8CE6C3]" : "text-[#155F8D]",
                          )}
                        >
                          {item.index}
                        </span>
                        <span className="font-display flex-1 text-[13px] font-semibold">{item.label}</span>
                        <ChevronRight
                          className={cn(
                            "size-3.5 transition-transform",
                            active ? "translate-x-0 text-[#8CE6C3]" : "text-[#0B211A]/25 group-hover:translate-x-0.5",
                          )}
                        />
                      </div>
                      <p
                        className={cn(
                          "relative mt-1.5 pl-[unset] text-[10px] leading-4",
                          active ? "text-white/42" : "text-[#0B211A]/42",
                        )}
                      >
                        {item.blurb}
                      </p>
                    </button>
                  );
                })}
              </motion.div>

              <div className="relative min-h-[420px] overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#071C16] p-6 text-white shadow-[0_30px_90px_-50px_rgba(0,0,0,0.8)] md:p-8">
                <div className="pointer-events-none absolute -top-28 right-[-10%] size-72 rounded-full bg-[#155F8D]/25 blur-[100px]" />
                <div className="pointer-events-none absolute bottom-[-30%] left-[-10%] size-72 rounded-full bg-[#0E7A5C]/20 blur-[100px]" />
                <AnimatePresence mode="wait">
                  <motion.div
                    key={group.label}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    className="relative"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-[9px] tracking-[0.16em] text-[#8CE6C3] uppercase">
                          Domain {group.index} · {group.label}
                        </p>
                        <h3 className="font-display mt-3 max-w-[430px] text-[clamp(1.6rem,3vw,2.4rem)] leading-[1.05] font-semibold tracking-[-0.045em]">
                          {group.blurb}
                        </h3>
                      </div>
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.055] text-[#8CE6C3]">
                        <Command className="size-4" />
                      </span>
                    </div>

                    <div className="mt-7 grid gap-2 sm:grid-cols-2">
                      {group.items.map((item, index) => (
                        <div
                          key={item}
                          className="group/item flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.035] px-3.5 py-3 transition-colors hover:border-[#72DCB6]/20 hover:bg-white/[0.06]"
                        >
                          <span className="font-mono text-[8px] text-[#5BB9E8]/65">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <span className="flex-1 text-[10.5px] font-medium text-white/65">{item}</span>
                          <ArrowUpRight className="size-3 text-white/20 transition-transform group-hover/item:translate-x-0.5 group-hover/item:-translate-y-0.5 group-hover/item:text-[#8CE6C3]" />
                        </div>
                      ))}
                    </div>

                    <div className="mt-7 flex items-center justify-between border-t border-white/[0.08] pt-4">
                      <p className="text-[9px] text-white/28">
                        Connected to commercial, delivery and governance records.
                      </p>
                      <Link
                        to={ENTER}
                        className="inline-flex items-center gap-1.5 text-[9px] font-semibold text-[#8CE6C3] transition-colors hover:text-white"
                      >
                        Open workspace <ArrowRight className="size-3" />
                      </Link>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>
        </section>

        <section id="governance" className="relative overflow-hidden bg-[#071B2A] py-20 text-white md:py-28">
          <div className="pointer-events-none absolute inset-0" aria-hidden>
            <div className="absolute inset-0 grid-veil opacity-40" />
            <div className="absolute top-[-30%] right-[-10%] h-[520px] w-[520px] rounded-full bg-[#155F8D]/28 blur-[130px]" />
            <div className="absolute bottom-[-40%] left-[-10%] h-[480px] w-[480px] rounded-full bg-[#0E7A5C]/22 blur-[130px]" />
          </div>
          <div className="relative mx-auto max-w-[1320px] px-5 md:px-8">
            <motion.div {...fadeUp} className="grid gap-10 lg:grid-cols-12 lg:gap-16">
              <div className="lg:col-span-5">
                <Eyebrow dark>Governance by design</Eyebrow>
                <h2 className="font-display mt-6 max-w-[510px] text-[clamp(2.3rem,4.5vw,3.8rem)] leading-[0.98] font-semibold tracking-[-0.055em]">
                  A system you can <span className="text-gradient">audit.</span>
                </h2>
                <p className="mt-5 max-w-[430px] text-[12.5px] leading-6 text-white/45">
                  The operating system holds commercially sensitive information. Access, change history and data
                  boundaries are part of the architecture — not settings added later.
                </p>
                <div className="mt-7 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-2 text-[9px] text-white/48">
                  <ShieldCheck className="size-3.5 text-[#8CE6C3]" />
                  Kenya Data Protection Act · role-controlled access
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
                {PRINCIPLES.map((principle, index) => {
                  const Icon = principle.icon;
                  return (
                    <motion.div
                      key={principle.title}
                      {...fadeUp}
                      transition={{ ...fadeUp.transition, delay: index * 0.06 }}
                      className="card-lift rounded-2xl border border-white/[0.075] bg-white/[0.035] p-5 backdrop-blur-sm"
                    >
                      <span className="flex size-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.045] text-[#8CE6C3]">
                        <Icon className="size-4" />
                      </span>
                      <h3 className="font-display mt-4 text-[12.5px] leading-5 font-semibold">{principle.title}</h3>
                      <p className="mt-2 text-[10px] leading-5 text-white/38">{principle.body}</p>
                    </motion.div>
                  );
                })}
              </div>
            </motion.div>

            <motion.div
              {...fadeUp}
              className="mt-4 grid gap-px overflow-hidden rounded-2xl border border-white/[0.075] bg-white/[0.075] sm:grid-cols-3"
            >
              {[
                { icon: Lock, title: "Server-enforced", detail: "Capability checks happen in Convex, not just the UI." },
                { icon: CircleDot, title: "Append-only history", detail: "Audit entries are retained and not editable by users." },
                { icon: ShieldCheck, title: "Boundary-aware", detail: "Finance, guest and governance data are permissioned separately." },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="flex items-start gap-3 bg-[#081E2A] px-5 py-4">
                    <Icon className="mt-0.5 size-4 shrink-0 text-[#8CE6C3]" />
                    <div>
                      <p className="text-[10px] font-semibold">{item.title}</p>
                      <p className="mt-0.5 text-[9px] leading-4 text-white/32">{item.detail}</p>
                    </div>
                  </div>
                );
              })}
            </motion.div>
          </div>
        </section>

        <section id="demo" className="relative overflow-hidden bg-[#F3F8F5] py-20 md:py-28">
          <div className="pointer-events-none absolute inset-0 grid-veil-dark opacity-50" aria-hidden />
          <div className="relative mx-auto max-w-[1320px] px-5 md:px-8">
            <motion.div
              {...fadeUp}
              className="relative overflow-hidden rounded-[2rem] bg-[linear-gradient(120deg,#073C2C_0%,#0A5A46_46%,#124F73_100%)] p-7 text-white shadow-[0_40px_120px_-60px_rgba(4,55,40,0.85)] md:p-11"
            >
              <div className="pointer-events-none absolute inset-0 grid-veil opacity-40" aria-hidden />
              <div className="pointer-events-none absolute -top-32 right-[-5%] size-80 rounded-full bg-[#5BB9E8]/22 blur-[100px]" />
              <div className="pointer-events-none absolute bottom-[-40%] left-[10%] size-80 rounded-full bg-[#72DCB6]/18 blur-[100px]" />

              <div className="relative grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
                <div>
                  <div className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.055] px-3 py-1.5 text-[9px] font-semibold tracking-[0.15em] text-[#8CE6C3] uppercase">
                    <Sparkles className="size-3" /> Evaluation environment
                  </div>
                  <h2 className="font-display mt-6 max-w-[620px] text-[clamp(2.2rem,4.8vw,3.9rem)] leading-[0.97] font-semibold tracking-[-0.055em]">
                    Walk into a working gathering company.
                  </h2>
                  <p className="mt-5 max-w-[520px] text-[12.5px] leading-6 text-white/52">
                    Explore a coherent workspace across every module — a live event, an overdue invoice, pending
                    approvals, expiring licences and a pipeline in motion. Every sample record is clearly labelled and
                    removable.
                  </p>
                  <div className="mt-8 flex flex-wrap gap-3">
                    <Link
                      to={ENTER}
                      className="group inline-flex h-12 items-center gap-2.5 rounded-xl bg-white px-5 text-[10px] font-bold tracking-[0.11em] text-[#082219] uppercase shadow-[0_16px_36px_-18px_rgba(255,255,255,0.45)] transition-all hover:-translate-y-0.5 hover:bg-[#F3FBF7]"
                    >
                      Open the demo workspace
                      <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </Link>
                    <a
                      href="#capabilities"
                      className="inline-flex h-12 items-center gap-2 rounded-xl border border-white/15 bg-white/[0.055] px-5 text-[10px] font-semibold tracking-[0.11em] text-white/75 uppercase transition-all hover:-translate-y-0.5 hover:bg-white/10 hover:text-white"
                    >
                      Review capabilities
                    </a>
                  </div>
                  <p className="mt-4 text-[9px] text-white/30">
                    Email verification code or guest sign-in. No payment details are collected.
                  </p>
                </div>

                <div className="rounded-2xl border border-white/12 bg-[#061A14]/45 p-5 backdrop-blur-md">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <p className="text-[9px] font-semibold tracking-[0.14em] text-white/42 uppercase">What is inside</p>
                    <span className="rounded-full bg-[#8CE6C3]/10 px-2 py-0.5 text-[8px] font-semibold text-[#8CE6C3]">
                      Sample data
                    </span>
                  </div>
                  <ul className="mt-2 divide-y divide-white/[0.065]">
                    {[
                      { icon: CalendarDays, text: "A live event-day command centre" },
                      { icon: FolderKanban, text: "Projects with tasks and milestones" },
                      { icon: Banknote, text: "Budgets, invoices and approvals" },
                      { icon: Handshake, text: "Sponsorships with benefit fulfilment" },
                      { icon: Ticket, text: "Guest registration and controlled check-in" },
                      { icon: Users, text: "People, roles and workforce records" },
                    ].map((item) => {
                      const Icon = item.icon;
                      return (
                        <li key={item.text} className="flex items-center gap-3 py-3 text-[10px] text-white/55">
                          <span className="flex size-6 items-center justify-center rounded-lg bg-white/[0.045] text-[#8CE6C3]/75">
                            <Icon className="size-3" />
                          </span>
                          {item.text}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            </motion.div>
          </div>
        </section>
      </main>

      <footer className="relative overflow-hidden bg-[#061A14] pt-16 text-white">
        <div className="pointer-events-none absolute inset-0 grid-veil opacity-25" aria-hidden />
        <div className="relative mx-auto max-w-[1320px] px-5 md:px-8">
          <div className="flex flex-col justify-between gap-10 border-b border-white/[0.075] pb-12 lg:flex-row">
            <div className="max-w-[380px]">
              <Brand light />
              <p className="mt-5 text-[11px] leading-6 text-white/35">
                The internal operating system for The Gathering &amp; Co. One record from first brief to final
                reconciliation.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <span className="rounded-full border border-white/10 px-2.5 py-1 text-[8px] tracking-[0.1em] text-white/32 uppercase">
                  Nairobi, Kenya
                </span>
                <span className="rounded-full border border-white/10 px-2.5 py-1 text-[8px] tracking-[0.1em] text-white/32 uppercase">
                  Africa/Nairobi
                </span>
                <span className="rounded-full border border-white/10 px-2.5 py-1 text-[8px] tracking-[0.1em] text-white/32 uppercase">
                  KES
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-10 sm:grid-cols-3 lg:gap-20">
              <div>
                <p className="text-[9px] font-semibold tracking-[0.14em] text-white/28 uppercase">Platform</p>
                <div className="mt-4 space-y-2.5">
                  {NAV.slice(0, 3).map((item) => (
                    <a
                      key={item.href}
                      href={item.href}
                      className="block text-[10px] text-white/48 transition-colors hover:text-white"
                    >
                      {item.label}
                    </a>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-[9px] font-semibold tracking-[0.14em] text-white/28 uppercase">Access</p>
                <div className="mt-4 space-y-2.5">
                  <Link to={ENTER} className="block text-[10px] text-white/48 transition-colors hover:text-white">
                    Sign in
                  </Link>
                  <Link to={ENTER} className="block text-[10px] text-white/48 transition-colors hover:text-white">
                    Demo workspace
                  </Link>
                  <span className="block text-[10px] text-white/25">Invitation only</span>
                </div>
              </div>
              <div>
                <p className="text-[9px] font-semibold tracking-[0.14em] text-white/28 uppercase">Trust</p>
                <div className="mt-4 space-y-2.5">
                  <span className="flex items-center gap-2 text-[10px] text-white/48">
                    <ShieldCheck className="size-3 text-[#8CE6C3]/65" /> Audit trail
                  </span>
                  <span className="flex items-center gap-2 text-[10px] text-white/48">
                    <Lock className="size-3 text-[#8CE6C3]/65" /> Server permissions
                  </span>
                  <span className="flex items-center gap-2 text-[10px] text-white/48">
                    <Globe2 className="size-3 text-[#8CE6C3]/65" /> Kenya DPA
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-2 py-5 text-[9px] text-white/25 sm:flex-row">
            <p>© {new Date().getFullYear()} The Gathering &amp; Co. {appName} is an internal operating system.</p>
            <p>Demonstration data is clearly labelled and removable.</p>
          </div>

          <p
            aria-hidden
            className="font-display pointer-events-none -mb-[0.18em] bg-gradient-to-b from-white/[0.075] to-transparent bg-clip-text text-[clamp(3.4rem,14vw,12rem)] leading-[0.8] font-semibold tracking-[-0.085em] text-transparent select-none"
          >
            {appName}
          </p>
        </div>
      </footer>
    </div>
  );
}
