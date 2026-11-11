import { BrandMark } from "@/components/BrandMark";
import { useBranding } from "@/hooks/use-branding";
import { cn } from "@/lib/utils";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
} from "framer-motion";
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
  Mail,
  MapPin,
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
    title: "One operating record",
    body: "Briefs, approvals, suppliers, payments and guest lists stay connected. Teammates work from the same current version, not a copied spreadsheet.",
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
          light
            ? "bg-white/[0.07] ring-1 ring-white/10"
            : "bg-[#0B6B4F]/8 ring-1 ring-[#0B6B4F]/10",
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
            "mt-1.5 block text-[10.5px] tracking-[0.04em]",
            light ? "text-white/55" : "text-[#0B211A]/60",
          )}
        >
          {companyName}
        </span>
      </span>
    </Link>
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
      <p className="text-[10.5px] font-medium text-white/55">{label}</p>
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
              <span className="ml-2 hidden text-[11px] text-white/55 sm:block">
                GatherOS
              </span>
            </div>
            <span className="flex items-center gap-1.5 rounded-full border border-[#72DCB6]/20 bg-[#72DCB6]/10 px-2 py-1 text-[11.5px] font-semibold text-[#B4F3DA]">
              <span className="size-1.5 rounded-full bg-[#72DCB6] animate-soft-pulse" />
              Live
            </span>
          </div>

          <div className="mt-4 flex items-start justify-between gap-4">
            <div>
              <p className="text-[11.5px] text-white/55">Today · Nairobi</p>
              <h3 className="font-display mt-1 text-[21px] leading-tight font-semibold tracking-[-0.035em] text-white">
                The room is ready.
              </h3>
            </div>
            <div className="flex -space-x-1.5">
              {["AK", "NM", "JO"].map((initials, index) => (
                <span
                  key={initials}
                  className={cn(
                    "flex size-7 items-center justify-center rounded-full border-2 border-[#061A13] text-[11.5px] font-bold text-white",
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
              <p className="text-[11.5px] font-semibold text-white/65">
                Run of show
              </p>
              <span className="text-[11.5px] text-[#8CE6C3]/75">
                On schedule
              </span>
            </div>
            <div className="mt-3 space-y-2.5">
              {[
                {
                  time: "18:00",
                  label: "Guest arrivals & check-in",
                  detail: "126 / 150",
                  width: "84%",
                },
                {
                  time: "19:30",
                  label: "Keynote & welcome",
                  detail: "Ready",
                  width: "100%",
                },
                {
                  time: "20:15",
                  label: "Dinner service",
                  detail: "In progress",
                  width: "62%",
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="grid grid-cols-[38px_1fr_auto] items-center gap-2.5"
                >
                  <span className="font-mono text-[11.5px] text-white/28">
                    {item.time}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[11px] text-white/72">
                        {item.label}
                      </span>
                      <span className="shrink-0 text-[11.5px] text-white/32">
                        {item.detail}
                      </span>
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
                <p className="text-[10.5px] font-medium text-white/70">
                  3 decisions need you
                </p>
                <p className="text-[11.5px] text-white/30">
                  Finance · delivery · risk
                </p>
              </div>
            </div>
            <div className="hidden flex-1 items-center gap-2 rounded-xl border border-white/[0.065] bg-white/[0.025] px-3 py-2.5 sm:flex">
              <span className="flex size-6 items-center justify-center rounded-lg bg-[#5BB9E8]/10 text-[#8BD3F5]">
                <CalendarDays className="size-3" />
              </span>
              <div>
                <p className="text-[10.5px] font-medium text-white/70">
                  Next: EABC Dinner
                </p>
                <p className="text-[11.5px] text-white/30">
                  6 days · 150 guests
                </p>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
      <div
        className={cn(
          "absolute -bottom-6 -left-4 hidden sm:block",
          !reduce && "animate-float-delayed",
        )}
      >
        <div className="w-[190px] rounded-2xl border border-white/15 bg-white/[0.09] p-3.5 shadow-[0_24px_60px_-25px_rgba(0,0,0,0.75)] backdrop-blur-2xl">
          <div className="flex items-center justify-between">
            <span className="flex size-7 items-center justify-center rounded-lg bg-[#72DCB6]/15 text-[#8CE6C3]">
              <Ticket className="size-3.5" />
            </span>
            <span className="text-[11.5px] font-semibold text-[#8CE6C3]">
              84%
            </span>
          </div>
          <p className="mt-2.5 text-[11.5px] font-semibold text-white">
            Guest check-in
          </p>
          <p className="mt-0.5 text-[11.5px] text-white/35">
            126 of 150 recorded guests
          </p>
          <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-[84%] rounded-full bg-gradient-to-r from-[#72DCB6] to-[#5BB9E8]" />
          </div>
        </div>
      </div>
      <div
        className={cn(
          "absolute -top-8 -right-3 hidden lg:block",
          !reduce && "animate-float",
        )}
      >
        <div className="rounded-2xl border border-white/12 bg-[#0B3152]/80 px-3.5 py-3 shadow-[0_20px_50px_-25px_rgba(0,0,0,0.8)] backdrop-blur-xl">
          <div className="flex items-center gap-2">
            <span className="flex size-6 items-center justify-center rounded-full bg-[#5BB9E8]/15 text-[#9BDDF7]">
              <Check className="size-3" />
            </span>
            <div>
              <p className="text-[10.5px] font-semibold text-white">
                Invoice settled
              </p>
              <p className="text-[11.5px] text-white/35">
                Payment linked to record
              </p>
            </div>
          </div>
        </div>
      </div>{" "}
      <p className="mt-4 text-center text-[11px] text-white/45">
        Live project, guest and finance data, shown together.
      </p>
    </div>
  );
}

function FeatureCard({
  title,
  body,
  icon,
  children,
  className,
  dark = false,
  blue = false,
}: {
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
      <span
        className={cn(
          "flex size-10 items-center justify-center rounded-xl border",
          dark || blue
            ? "border-white/15 bg-white/[0.07] text-[#A3EAD0]"
            : "border-[#0B6B4F]/15 bg-[#0B6B4F]/[0.07] text-[#0B6B4F]",
        )}
      >
        {icon}
      </span>
      <h3 className="font-display mt-5 max-w-[480px] text-[clamp(1.35rem,2.5vw,2rem)] leading-[1.08] font-semibold tracking-[-0.04em]">
        {title}
      </h3>
      <p
        className={cn(
          "mt-3 max-w-[510px] text-[14px] leading-6",
          dark || blue ? "text-white/70" : "text-[#0B211A]/70",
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
  const progress = useSpring(scrollYProgress, {
    stiffness: 130,
    damping: 28,
    mass: 0.35,
  });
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
          <nav className="hidden items-center gap-8 text-[13px] font-medium text-white/70 md:flex">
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
              className="hidden h-10 items-center px-3 text-[13px] font-medium text-white/70 transition-colors hover:text-white sm:flex"
            >
              Sign in
            </Link>
            <Link
              to={ENTER}
              className="group relative inline-flex h-10 items-center gap-2 overflow-hidden rounded-xl border border-[#8CE6C3]/20 bg-[#0B6B4F] px-4 text-[12.5px] font-semibold text-white shadow-[0_8px_30px_-12px_rgba(114,220,182,0.55)] transition-all hover:-translate-y-0.5 hover:bg-[#0E7C5C]"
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
              {mobileOpen ? (
                <X className="size-4" />
              ) : (
                <Menu className="size-4" />
              )}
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
                  className="mt-2 flex items-center justify-center gap-2 rounded-xl bg-[#0B6B4F] px-4 py-3.5 text-[13px] font-semibold text-white"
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
              <motion.h1
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.8,
                  delay: 0.06,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="font-display max-w-[800px] text-[clamp(2.9rem,6.2vw,5.7rem)] leading-[0.95] font-semibold tracking-[-0.055em]"
              >
                From first brief
                <span className="mt-1 block text-gradient">
                  to final reconciliation.
                </span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.75,
                  delay: 0.16,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="mt-7 max-w-[580px] text-[16px] leading-7 text-white/72"
              >
                GatherOS is the working record for The Gathering &amp; Co.
                Projects, venues, suppliers, guest lists, invoices and approvals
                stay connected to the event that produced them.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.75,
                  delay: 0.24,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="mt-9 flex flex-wrap items-center gap-3"
              >
                <Link
                  to={ENTER}
                  className="group relative inline-flex h-12 items-center gap-2.5 overflow-hidden rounded-xl bg-[#F3FBF7] px-6 text-[13px] font-semibold text-[#082219] shadow-[0_18px_40px_-20px_rgba(243,251,247,0.35)] transition-all hover:-translate-y-0.5 hover:bg-white"
                >
                  <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-[#72DCB6]/35 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
                  Open GatherOS
                  <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </Link>
                <a
                  href="#capabilities"
                  className="inline-flex h-12 items-center gap-2 rounded-xl border border-white/15 bg-white/[0.055] px-5 text-[13px] font-medium text-white/80 backdrop-blur transition-all hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/[0.09] hover:text-white"
                >
                  See what it handles
                  <ChevronRight className="size-3.5" />
                </a>
              </motion.div>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.9, delay: 0.38 }}
                className="mt-10 flex flex-wrap gap-x-5 gap-y-3 text-[12px] font-medium text-white/60"
              >
                {[
                  "Server-enforced roles",
                  "Immutable audit trail",
                  "Real relational records",
                  "Live event mode",
                ].map((item) => (
                  <span key={item} className="flex items-center gap-1.5">
                    <Check className="size-3 text-[#72DCB6]" /> {item}
                  </span>
                ))}
              </motion.div>
            </div>

            <HeroPreview />
          </div>

          <div className="relative overflow-hidden border-y border-white/[0.075] bg-white/[0.018] py-4">
            <div
              className={cn(
                "flex w-max items-center",
                !reduce && "marquee-track",
              )}
            >
              {[...MODULES, ...MODULES].map((item, index) => (
                <span
                  key={`${item}-${index}`}
                  className="flex items-center gap-3 px-6 text-[12px] whitespace-nowrap text-white/55"
                  aria-hidden={index >= MODULES.length}
                >
                  <span className="size-1 rounded-full bg-[#5BB9E8]/60" />
                  {item}
                </span>
              ))}
            </div>
          </div>
        </section>

        <section
          id="platform"
          className="relative overflow-hidden bg-[#F3F8F5]"
        >
          <div
            className="pointer-events-none absolute inset-0 grid-veil-dark opacity-70"
            aria-hidden
          />
          <div className="relative mx-auto max-w-[1320px] px-5 py-20 md:px-8 md:py-28">
            <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
              <motion.div {...fadeUp} className="lg:col-span-6">
                <h2 className="font-display max-w-[640px] text-[clamp(2.35rem,4.6vw,3.9rem)] leading-[0.98] font-semibold tracking-[-0.05em]">
                  An event is not a folder{" "}
                  <span className="text-gradient-dark">of spreadsheets.</span>
                </h2>
              </motion.div>
              <motion.div
                {...fadeUp}
                transition={{ ...fadeUp.transition, delay: 0.1 }}
                className="lg:col-span-6 lg:pt-10"
              >
                <p className="max-w-[580px] text-[16px] leading-8 text-[#0B211A]/75">
                  A live event depends on a brief, a budget, a venue, a supplier
                  list, a run sheet, a guest list, an approval chain and a final
                  set of accounts. Most teams keep those in separate files and
                  rebuild the same truth every week.
                </p>
                <p className="mt-4 max-w-[580px] text-[14.5px] leading-7 text-[#0B211A]/65">
                  GatherOS puts them on one record. Update the programme, and
                  delivery, finance and reporting see the change. Approval
                  history stays with the decision, not in someone&apos;s inbox.
                </p>
                <div className="mt-7 flex flex-wrap gap-2">
                  {[
                    "Brief to invoice",
                    "Approval history",
                    "Event-day record",
                  ].map((item) => (
                    <span
                      key={item}
                      className="rounded-full border border-[#0B6B4F]/15 bg-white/80 px-3 py-1.5 text-[12px] font-semibold text-[#0B6B4F]"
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
                {
                  value: "06",
                  label: "Operating areas",
                  detail: "Six areas, connected by the same records.",
                },
                {
                  value: "25",
                  label: "Connected modules",
                  detail: "Projects, money and records stay linked.",
                },
                {
                  value: "14",
                  label: "Access profiles",
                  detail: "Read and write rights by module.",
                },
                {
                  value: "01",
                  label: "Audit trail",
                  detail: "Every material change has a name.",
                },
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
                  <p className="mt-3 text-[13px] font-semibold">{stat.label}</p>
                  <p className="mt-1 text-[12px] leading-5 text-[#0B211A]/60">
                    {stat.detail}
                  </p>
                </div>
              ))}
            </motion.div>
          </div>
        </section>

        <section
          id="capabilities"
          className="relative bg-[#EAF3EE] py-20 md:py-28"
        >
          <div className="mx-auto max-w-[1320px] px-5 md:px-8">
            <motion.div
              {...fadeUp}
              className="mb-12 flex flex-col justify-between gap-6 md:flex-row md:items-end"
            >
              <div>
                <h2 className="font-display max-w-[690px] text-[clamp(2.3rem,4.5vw,3.8rem)] leading-[0.98] font-semibold tracking-[-0.05em]">
                  Built for the parts that go wrong.
                </h2>
              </div>
              <p className="max-w-[340px] text-[14px] leading-6 text-[#0B211A]/65 md:pb-2">
                Late supplier confirmations. Unapproved spend. A licence about
                to expire. The system is shaped around those moments, not around
                a generic dashboard template.
              </p>
            </motion.div>

            <div className="grid gap-4 lg:grid-cols-12">
              <FeatureCard
                className="lg:col-span-7"
                title="Event day, in one live view."
                body="Run sheet, guest check-in, incidents, speakers and room status update against the real programme. The team sees the same version at the same moment."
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
                      <span className="text-[11px] font-semibold text-white/75">
                        Event live now
                      </span>
                    </div>
                    <span className="rounded-full bg-[#72DCB6]/10 px-2 py-0.5 text-[11.5px] font-semibold text-[#A3EAD0]">
                      18:42
                    </span>
                  </div>
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {[
                      { label: "Check-in", value: "84%", detail: "126 of 150" },
                      {
                        label: "Run sheet",
                        value: "03",
                        detail: "sessions live",
                      },
                      { label: "Incidents", value: "00", detail: "all clear" },
                      { label: "Speakers", value: "08", detail: "confirmed" },
                    ].map((item) => (
                      <div
                        key={item.label}
                        className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3"
                      >
                        <p className="text-[10.5px] text-white/60">
                          {item.label}
                        </p>
                        <div className="mt-1 flex items-baseline gap-2">
                          <span className="font-display text-[20px] font-semibold text-white">
                            {item.value}
                          </span>
                          <span className="text-[11.5px] text-white/55">
                            {item.detail}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </FeatureCard>

              <FeatureCard
                className="lg:col-span-5"
                title="Spend tied to the event that caused it."
                body="Budgets, invoices, payments and approvals stay on the same project. Thresholds are enforced on entry, and every decision carries a name."
                icon={<Banknote className="size-4" />}
                blue
              >
                <div className="rounded-2xl border border-white/10 bg-white/[0.065] p-4 backdrop-blur">
                  <div className="flex items-center justify-between text-[11.5px] text-white/70">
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
                  <div className="mt-3 flex items-center gap-4 text-[10.5px] text-white/60">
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
                title="Know what you own, lease and license."
                body="Every venue records its ownership, licence holder, expiry date and site history. Running an event never gets confused with owning the property."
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
                      <p className="text-[11.5px] font-semibold">
                        Nyali Beachfront Pavilion
                      </p>
                      <p className="text-[11.5px] text-[#0B211A]/60">
                        Leased · licence monitored
                      </p>
                    </div>
                    <span className="rounded-full bg-[#E0A64D]/12 px-2 py-0.5 text-[11.5px] font-semibold text-[#7A5214]">
                      Watch
                    </span>
                  </div>
                </div>
              </FeatureCard>

              <FeatureCard
                className="lg:col-span-7"
                title="Ask a question. See the records behind it."
                body="The assistant reads the projects, invoices, licences and sponsorship records you already have access to. Every answer points back to its source."
                icon={<Bot className="size-4" />}
                dark
              >
                <div className="grid gap-3 sm:grid-cols-[0.9fr_1.1fr]">
                  <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-3.5">
                    <p className="text-[11px] font-medium text-white/60">
                      Ask GatherOS
                    </p>
                    <div className="mt-3 rounded-xl rounded-tl-sm bg-white/[0.06] px-3 py-2.5 text-[12px] leading-5 text-white/80">
                      What needs my attention before Friday&apos;s dinner?
                    </div>
                    <div className="mt-3 flex items-center gap-1.5 text-[10.5px] text-[#A3EAD0]">
                      <Sparkles className="size-3" /> Reading current records
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[#72DCB6]/12 bg-[#72DCB6]/[0.045] p-3.5">
                    <p className="text-[11px] font-medium text-[#A3EAD0]">
                      Answer
                    </p>
                    <ul className="mt-3 space-y-2">
                      {[
                        "03 supplier confirmations are outstanding.",
                        "01 invoice is past its recorded due date.",
                        "Guest check-in plan is complete for 150 guests.",
                      ].map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-2 text-[11.5px] leading-5 text-white/75"
                        >
                          <Check className="mt-0.5 size-2.5 shrink-0 text-[#8CE6C3]" />
                          {item}
                        </li>
                      ))}
                    </ul>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {["Projects", "Finance", "Suppliers"].map((source) => (
                        <span
                          key={source}
                          className="rounded-full border border-white/10 px-2 py-0.5 text-[11.5px] text-white/32"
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

        <section
          id="modules"
          className="relative overflow-hidden bg-[#F3F8F5] py-20 md:py-28"
        >
          <div
            className="pointer-events-none absolute inset-0 grid-veil-dark opacity-60"
            aria-hidden
          />
          <div className="relative mx-auto max-w-[1320px] px-5 md:px-8">
            <motion.div {...fadeUp} className="mb-12 max-w-[760px]">
              <h2 className="font-display text-[clamp(2.3rem,4.5vw,3.8rem)] leading-[0.98] font-semibold tracking-[-0.05em]">
                Six operating areas.{" "}
                <span className="text-[#0B211A]/40">One shared record.</span>
              </h2>
              <p className="mt-4 max-w-[580px] text-[14px] leading-6 text-[#0B211A]/65">
                Choose an area to see what sits inside it. A project appears in
                delivery, finance and reporting because it is the same record,
                not a copy.
              </p>
            </motion.div>

            <div className="grid gap-4 lg:grid-cols-[0.78fr_1.22fr]">
              <motion.div
                {...fadeUp}
                className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1"
              >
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
                            "font-mono text-[10.5px]",
                            active ? "text-[#8CE6C3]" : "text-[#155F8D]",
                          )}
                        >
                          {item.index}
                        </span>
                        <span className="font-display flex-1 text-[14px] font-semibold">
                          {item.label}
                        </span>
                        <ChevronRight
                          className={cn(
                            "size-3.5 transition-transform",
                            active
                              ? "translate-x-0 text-[#8CE6C3]"
                              : "text-[#0B211A]/25 group-hover:translate-x-0.5",
                          )}
                        />
                      </div>
                      <p
                        className={cn(
                          "relative mt-1.5 pl-[unset] text-[12px] leading-5",
                          active ? "text-white/65" : "text-[#0B211A]/60",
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
                        <h3 className="font-display max-w-[430px] text-[clamp(1.6rem,3vw,2.4rem)] leading-[1.05] font-semibold tracking-[-0.04em]">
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
                          <span className="font-mono text-[11.5px] text-[#8CCFF2]">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <span className="flex-1 text-[12.5px] font-medium text-white/80">
                            {item}
                          </span>
                          <ArrowUpRight className="size-3 text-white/20 transition-transform group-hover/item:translate-x-0.5 group-hover/item:-translate-y-0.5 group-hover/item:text-[#8CE6C3]" />
                        </div>
                      ))}
                    </div>

                    <div className="mt-7 flex items-center justify-between border-t border-white/[0.08] pt-4">
                      <p className="text-[11.5px] text-white/55">
                        Connected to commercial, delivery and governance
                        records.
                      </p>
                      <Link
                        to={ENTER}
                        className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#A3EAD0] transition-colors hover:text-white"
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

        <section
          id="governance"
          className="relative overflow-hidden bg-[#071B2A] py-20 text-white md:py-28"
        >
          <div className="pointer-events-none absolute inset-0" aria-hidden>
            <div className="absolute inset-0 grid-veil opacity-40" />
            <div className="absolute top-[-30%] right-[-10%] h-[520px] w-[520px] rounded-full bg-[#155F8D]/28 blur-[130px]" />
            <div className="absolute bottom-[-40%] left-[-10%] h-[480px] w-[480px] rounded-full bg-[#0E7A5C]/22 blur-[130px]" />
          </div>
          <div className="relative mx-auto max-w-[1320px] px-5 md:px-8">
            <motion.div
              {...fadeUp}
              className="grid gap-10 lg:grid-cols-12 lg:gap-16"
            >
              <div className="lg:col-span-5">
                <h2 className="font-display max-w-[510px] text-[clamp(2.3rem,4.5vw,3.8rem)] leading-[0.98] font-semibold tracking-[-0.05em]">
                  Access and change history,{" "}
                  <span className="text-gradient">built in.</span>
                </h2>
                <p className="mt-5 max-w-[460px] text-[14px] leading-6 text-white/70">
                  This system holds commercial and personal information.
                  Permissions, approval limits and audit history belong to the
                  records themselves; they are not bolted on at the end.
                </p>
                <div className="mt-7 inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.055] px-3.5 py-2 text-[11.5px] text-white/70">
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
                      <h3 className="font-display mt-4 text-[14px] leading-5 font-semibold">
                        {principle.title}
                      </h3>
                      <p className="mt-2 text-[12.5px] leading-6 text-white/65">
                        {principle.body}
                      </p>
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
                {
                  icon: Lock,
                  title: "Server-enforced",
                  detail:
                    "Capability checks happen in Convex, not just the UI.",
                },
                {
                  icon: CircleDot,
                  title: "Append-only history",
                  detail:
                    "Audit entries are retained and not editable by users.",
                },
                {
                  icon: ShieldCheck,
                  title: "Boundary-aware",
                  detail:
                    "Finance, guest and governance data are permissioned separately.",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="flex items-start gap-3 bg-[#081E2A] px-5 py-4"
                  >
                    <Icon className="mt-0.5 size-4 shrink-0 text-[#8CE6C3]" />
                    <div>
                      <p className="text-[12px] font-semibold">{item.title}</p>
                      <p className="mt-0.5 text-[11px] leading-5 text-white/60">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                );
              })}
            </motion.div>
          </div>
        </section>

        <section
          id="start"
          className="relative overflow-hidden bg-[#F3F8F5] py-20 md:py-28"
        >
          <div
            className="pointer-events-none absolute inset-0 grid-veil-dark opacity-50"
            aria-hidden
          />
          <div className="relative mx-auto max-w-[1320px] px-5 md:px-8">
            <motion.div
              {...fadeUp}
              className="relative overflow-hidden rounded-[2rem] bg-[linear-gradient(120deg,#073C2C_0%,#0A5A46_46%,#124F73_100%)] p-7 text-white shadow-[0_40px_120px_-60px_rgba(4,55,40,0.85)] md:p-11"
            >
              <div
                className="pointer-events-none absolute inset-0 grid-veil opacity-40"
                aria-hidden
              />
              <div className="pointer-events-none absolute -top-32 right-[-5%] size-80 rounded-full bg-[#5BB9E8]/22 blur-[100px]" />
              <div className="pointer-events-none absolute bottom-[-40%] left-[10%] size-80 rounded-full bg-[#72DCB6]/18 blur-[100px]" />

              <div className="relative grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
                <div>
                  <h2 className="font-display max-w-[620px] text-[clamp(2.2rem,4.8vw,3.9rem)] leading-[0.97] font-semibold tracking-[-0.05em]">
                    The next gathering is already in the calendar.
                  </h2>
                  <p className="mt-5 max-w-[540px] text-[14.5px] leading-7 text-white/75">
                    Open the workspace, set up the project and give the team one
                    place to plan the programme, approve spend, confirm
                    suppliers and run the day.
                  </p>
                  <div className="mt-8 flex flex-wrap gap-3">
                    <Link
                      to={ENTER}
                      className="group inline-flex h-12 items-center gap-2.5 rounded-xl bg-white px-5 text-[13px] font-semibold text-[#082219] shadow-[0_16px_36px_-18px_rgba(255,255,255,0.45)] transition-all hover:-translate-y-0.5 hover:bg-[#F3FBF7]"
                    >
                      Sign in to GatherOS
                      <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </Link>
                    <a
                      href="#capabilities"
                      className="inline-flex h-12 items-center gap-2 rounded-xl border border-white/20 bg-white/[0.07] px-5 text-[13px] font-medium text-white/85 transition-all hover:-translate-y-0.5 hover:bg-white/12 hover:text-white"
                    >
                      Review the system
                    </a>
                  </div>
                  <p className="mt-4 text-[11.5px] text-white/55">
                    Access is limited to verified company email accounts.
                  </p>
                </div>

                <div className="rounded-2xl border border-white/12 bg-[#061A14]/45 p-5 backdrop-blur-md">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <p className="text-[12px] font-semibold text-white/75">
                      What the team runs here
                    </p>
                    <span className="flex items-center gap-1.5 text-[10.5px] text-[#A3EAD0]">
                      <span className="size-1.5 rounded-full bg-[#8CE6C3]" />{" "}
                      Live workspace
                    </span>
                  </div>
                  <ul className="mt-2 divide-y divide-white/[0.065]">
                    {[
                      {
                        icon: CalendarDays,
                        text: "Event-day run sheet and guest check-in",
                      },
                      {
                        icon: FolderKanban,
                        text: "Projects with tasks and milestones",
                      },
                      {
                        icon: Banknote,
                        text: "Budgets, invoices and approvals",
                      },
                      {
                        icon: Handshake,
                        text: "Sponsorships with benefit fulfilment",
                      },
                      {
                        icon: Ticket,
                        text: "Guest registration and controlled check-in",
                      },
                      {
                        icon: Users,
                        text: "People, roles and workforce records",
                      },
                    ].map((item) => {
                      const Icon = item.icon;
                      return (
                        <li
                          key={item.text}
                          className="flex items-center gap-3 py-3 text-[12.5px] text-white/75"
                        >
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
        <div
          className="pointer-events-none absolute inset-0 grid-veil opacity-25"
          aria-hidden
        />
        <div className="relative mx-auto max-w-[1320px] px-5 md:px-8">
          <div className="grid gap-10 border-b border-white/[0.075] pb-12 md:grid-cols-[1.5fr_1fr]">
            <div className="max-w-[560px]">
              <Brand light />
              <p className="mt-5 text-[13px] leading-6 text-white/65">
                The Gathering &amp; Co. delivers events and manages the
                operations behind them from Nairobi, Kenya. GatherOS is our
                internal operating system.
              </p>
            </div>

            <div className="md:justify-self-end">
              <p className="text-[12px] font-semibold text-white/80">Contact</p>
              <div className="mt-4 space-y-3">
                <a
                  href="mailto:info@thegatheringandco.online"
                  className="flex items-center gap-2.5 text-[12.5px] text-white/65 transition-colors hover:text-white"
                >
                  <Mail className="size-3.5 text-[#8CE6C3]" />
                  info@thegatheringandco.online
                </a>
                <a
                  href="mailto:admin@thegatheringandco.online"
                  className="flex items-center gap-2.5 text-[12.5px] text-white/65 transition-colors hover:text-white"
                >
                  <Mail className="size-3.5 text-[#8CE6C3]" />
                  admin@thegatheringandco.online
                </a>
              </div>
              <p className="mt-4 flex items-center gap-2.5 text-[12.5px] text-white/65">
                <MapPin className="size-3.5 text-[#8CE6C3]" />
                Nairobi, Kenya
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 py-5 text-[12px] text-white/55 sm:flex-row sm:items-center sm:justify-between">
            <p>
              © {new Date().getFullYear()} The Gathering &amp; Co. All rights
              reserved.
            </p>
            <p>{appName} · Internal operations</p>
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
