import { BrandMark } from "@/components/BrandMark";
import { useBranding } from "@/hooks/use-branding";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  Banknote,
  Bot,
  CalendarDays,
  Check,
  CircleDot,
  Command,
  FolderKanban,
  Globe2,
  Handshake,
  LayoutGrid,
  Lock,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
} from "lucide-react";
import { Link } from "react-router";

const ENTER = "/auth?returnTo=/dashboard";

const fade = {
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-60px" },
  transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] as const },
};

const GROUPS = [
  {
    index: "01",
    label: "Command",
    blurb: "The daily pulse of the company.",
    items: ["Executive overview", "Configurable dashboards", "Calendar", "Global search & ⌘K", "Notifications"],
  },
  {
    index: "02",
    label: "Commercial",
    blurb: "From first conversation to signed commitment.",
    items: ["Clients & CRM", "Leads & opportunities", "Proposals & tenders", "Sponsors & packages", "Partnerships & MOUs"],
  },
  {
    index: "03",
    label: "Delivery",
    blurb: "The work that turns a brief into an experience.",
    items: ["Projects & tasks", "Events & editions", "Run sheets & sessions", "Event properties", "Speakers & talent"],
  },
  {
    index: "04",
    label: "Control",
    blurb: "Money, supply and obligations, connected.",
    items: ["Budgets & invoices", "Payments & expenses", "Procurement & POs", "Suppliers & venues", "Contracts & legal"],
  },
  {
    index: "05",
    label: "Engagement",
    blurb: "Everyone the work touches, in one record system.",
    items: ["Guests & ticketing", "Check-in", "Marketing & content", "People & timesheets", "Assets & inventory"],
  },
  {
    index: "06",
    label: "Governance",
    blurb: "Evidence, learning and institutional memory.",
    items: ["Risk & compliance", "Incidents", "Monitoring & evaluation", "Knowledge & SOPs", "Website CMS", "Reports"],
  },
];

const PRINCIPLES = [
  {
    icon: Lock,
    title: "Permissions enforced on the server",
    body: "Fourteen operating roles, each with module-level read and write capability. The interface hides what a role cannot use; the backend refuses it regardless.",
  },
  {
    icon: ShieldCheck,
    title: "An audit trail, not an activity feed",
    body: "Creates, edits, approvals, payments and check-ins are written to immutable audit and activity records with the operator's identity.",
  },
  {
    icon: LayoutGrid,
    title: "Relational records, not spreadsheets",
    body: "Projects, events, budgets, suppliers, sponsors and guests are linked entities. One change propagates through the systems that depend on it.",
  },
  {
    icon: CircleDot,
    title: "Demonstration data, clearly labelled",
    body: "The seeded workspace is sample data for evaluation. A persistent banner marks it, and administrators can clear or restore it at any time.",
  },
];

const CAPABILITIES = [
  {
    eyebrow: "Event command centre",
    title: "Run the room, not a spreadsheet.",
    body: "A dedicated live mode for event day: countdown, run-sheet progression, guest check-in with duplicate and payment controls, incident reporting, and announcements. Readiness is checked against the real programme, not a checklist in someone's head.",
    bullets: ["Run sheet and session control", "Check-in with payment verification", "Incident and safety capture", "Speaker and presentation status"],
    icon: CalendarDays,
    tone: "blue",
  },
  {
    eyebrow: "Financial control",
    title: "Every shilling traced to a record.",
    body: "Budgets with committed and actual lines, invoices that recalculate server-side, payments that cannot exceed a balance, expenses routed for approval, and procurement with purchase-order controls. Finance visibility is itself a permission.",
    bullets: ["Invoice and payment integrity checks", "Approval thresholds configured, not hard-coded", "Budget vs committed vs actual", "Receivables and collection view"],
    icon: Banknote,
    tone: "green",
  },
  {
    eyebrow: "The property register",
    title: "Ownership stated. Licences watched.",
    body: "Event venues and spaces are recorded with explicit ownership categories, licence holders, expiry dates and site history. Producing an event never implies owning the property — the distinction is structural.",
    bullets: ["Ownership and licence holder per property", "Expiry monitoring and alerts", "Capacity, AV and accessibility profiles", "Venue comparison for bids"],
    icon: Globe2,
    tone: "slate",
  },
  {
    eyebrow: "Record-grounded intelligence",
    title: "Answers with their sources attached.",
    body: "Ask about project health, receivables, expiring licences or sponsorship fulfilment. The assistant reads current records and links back to them. It is deterministic by design — no external model receives your data in this build.",
    bullets: ["Project and portfolio briefings", "Finance summaries by permission", "Licence and compliance checks", "Sponsor deliverable follow-up"],
    icon: Bot,
    tone: "blue",
  },
];

function Brand({ light = false }: { light?: boolean }) {
  const { appName, companyName } = useBranding();
  return (
    <Link to="/" className="group flex items-center gap-2.5">
      <BrandMark className="size-8 rounded-none" />
      <span>
        <span className={`font-display block text-[13px] leading-none font-semibold tracking-tight ${light ? "text-[#F2F6F3]" : "text-[#10201B]"}`}>
          {appName}
        </span>
        <span className={`mt-1 block text-[8px] tracking-[0.18em] uppercase ${light ? "text-[#F2F6F3]/45" : "text-[#10201B]/45"}`}>
          {companyName}
        </span>
      </span>
    </Link>
  );
}

function MiniRecord({ code, title, meta, status }: { code: string; title: string; meta: string; status: string }) {
  return (
    <div className="grid grid-cols-[58px_1fr_auto] items-center gap-2 border-b border-white/8 py-2.5 last:border-0">
      <span className="font-mono text-[9px] text-[#2F7D5F]">{code}</span>
      <div className="min-w-0">
        <p className="truncate text-[11px] font-medium text-[#F2F6F3]">{title}</p>
        <p className="truncate text-[9px] text-[#F2F6F3]/35">{meta}</p>
      </div>
      <span className="border border-[#2F7D5F]/25 px-1.5 py-0.5 text-[8px] tracking-wide text-[#A8D8C4] uppercase">{status}</span>
    </div>
  );
}

export default function Landing() {
  return (
    <div className="min-h-screen bg-[#F2F6F3] font-sans text-[#10201B] antialiased">
      {/* ---------------------------------------------------------------- nav */}
      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/8 bg-[#081713]/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1320px] items-center justify-between px-5 md:px-8">
          <Brand light />
          <nav className="hidden items-center gap-7 text-[11px] text-[#F2F6F3]/55 md:flex">
            <a href="#capabilities" className="transition-colors hover:text-[#F2F6F3]">Capabilities</a>
            <a href="#platform" className="transition-colors hover:text-[#F2F6F3]">Platform</a>
            <a href="#principles" className="transition-colors hover:text-[#F2F6F3]">Governance</a>
            <a href="#demo" className="transition-colors hover:text-[#F2F6F3]">Demo workspace</a>
          </nav>
          <div className="flex items-center gap-3">
            <Link to={ENTER} className="hidden text-[11px] text-[#F2F6F3]/60 transition-colors hover:text-[#F2F6F3] sm:block">
              Sign in
            </Link>
            <Link
              to={ENTER}
              className="group inline-flex h-8 items-center gap-1.5 bg-[#2F7D5F] px-3 text-[10px] font-semibold tracking-wide text-[#F4FBF7] uppercase transition-colors hover:bg-[#3A8F6D]"
            >
              Enter workspace
              <ArrowUpRight className="size-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* ---------------------------------------------------------------- hero */}
      <section className="relative overflow-hidden bg-[#081713] pt-14 text-[#F2F6F3]">
        <div className="pointer-events-none absolute inset-0 opacity-[0.35]" aria-hidden>
          <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(242,240,236,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(242,240,236,0.06)_1px,transparent_1px)] [background-size:72px_72px]" />
          <div className="absolute -top-40 right-[-10%] h-[560px] w-[560px] rounded-full bg-[#145C46] blur-[140px]" />
          <div className="absolute bottom-[-30%] left-[-10%] h-[460px] w-[460px] rounded-full bg-[#1F5F8B]/25 blur-[150px]" />
        </div>

        <div className="relative mx-auto grid max-w-[1320px] gap-12 px-5 pt-16 pb-20 md:grid-cols-12 md:px-8 md:pt-24 md:pb-28">
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }} className="md:col-span-7">
            <div className="mb-7 flex items-center gap-3">
              <span className="h-px w-8 bg-[#2F7D5F]" />
              <span className="text-[9px] tracking-[0.24em] text-[#2F7D5F] uppercase">Nairobi · Enterprise Operating System</span>
            </div>
            <h1 className="font-display max-w-[760px] text-[clamp(2.7rem,6.2vw,5.5rem)] leading-[0.95] font-semibold tracking-[-0.045em]">
              Every gathering.
              <br />
              <span className="text-[#F2F6F3]/35">One operating</span>
              <br />
              system.
            </h1>
            <p className="mt-7 max-w-[520px] text-[13px] leading-6 text-[#F2F6F3]/55 md:text-[14px]">
              GatherOS is the internal operating system for The Gathering &amp; Co. — connecting clients, projects, events, venues, money, suppliers, sponsors and the people who make it all happen. One record system from first brief to final reconciliation.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link
                to={ENTER}
                className="group inline-flex h-11 items-center gap-2 bg-[#F2F6F3] px-5 text-[10px] font-bold tracking-[0.12em] text-[#10201B] uppercase transition-colors hover:bg-[#2F7D5F]"
              >
                Enter the workspace
                <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
              <a
                href="#capabilities"
                className="inline-flex h-11 items-center gap-2 border border-white/15 px-5 text-[10px] font-semibold tracking-[0.12em] text-[#F2F6F3]/75 uppercase transition-colors hover:border-[#2F7D5F]/50 hover:text-[#F2F6F3]"
              >
                Explore the system
              </a>
            </div>
            <div className="mt-12 flex flex-wrap gap-x-6 gap-y-2 text-[9px] tracking-wide text-[#F2F6F3]/35 uppercase">
              <span className="flex items-center gap-1.5"><Check className="size-3 text-[#2F7D5F]" /> Server-enforced roles</span>
              <span className="flex items-center gap-1.5"><Check className="size-3 text-[#2F7D5F]" /> Audit trail</span>
              <span className="flex items-center gap-1.5"><Check className="size-3 text-[#2F7D5F]" /> Real relational records</span>
              <span className="flex items-center gap-1.5"><Check className="size-3 text-[#2F7D5F]" /> Light &amp; dark</span>
            </div>
          </motion.div>

          {/* illustrative operating console */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
            className="md:col-span-5"
          >
            <div className="relative">
              <div className="absolute -top-3 -right-3 hidden border border-[#2F7D5F]/30 px-2 py-1 text-[8px] tracking-[0.18em] text-[#2F7D5F] uppercase sm:block">
                Interface preview
              </div>
              <div className="border border-white/12 bg-[#0F231E]/95 shadow-[24px_24px_0_rgba(48,32,63,0.35)]">
                <div className="flex items-center justify-between border-b border-white/8 px-4 py-3">
                  <div className="flex items-center gap-1.5">
                    <span className="size-1.5 rounded-full bg-[#2F7D5F]" />
                    <span className="text-[9px] tracking-[0.16em] text-[#F2F6F3]/50 uppercase">Operations index</span>
                  </div>
                  <Command className="size-3 text-[#F2F6F3]/25" />
                </div>
                <div className="px-4 py-2">
                  <MiniRecord code="PRJ-014" title="Kilimani Hall refurbishment" meta="Project · delivery · active" status="On track" />
                  <MiniRecord code="EVT-004" title="EABC Chairman's Dinner" meta="Event · live today · Nairobi" status="Live" />
                  <MiniRecord code="FIN-021" title="Invoice INV-2026-021" meta="Finance · receivable · issued" status="Due" />
                  <MiniRecord code="PRP-002" title="Nyali Beachfront Pavilion" meta="Property · leased · licence" status="Watch" />
                  <MiniRecord code="SPN-007" title="Safari Capital — Gold" meta="Sponsorship · benefits · agreed" status="Open" />
                </div>
                <div className="border-t border-white/8 px-4 py-3">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    {[
                      { k: "Records", v: "Linked" },
                      { k: "Access", v: "Role-based" },
                      { k: "History", v: "Audited" },
                    ].map((item) => (
                      <div key={item.k} className="border border-white/8 px-1 py-2">
                        <p className="text-[8px] tracking-wide text-[#F2F6F3]/30 uppercase">{item.k}</p>
                        <p className="mt-1 text-[10px] font-medium text-[#F2F6F3]/75">{item.v}</p>
                      </div>
                    ))}
                  </div>
                  <p className="mt-2.5 text-center text-[8px] text-[#F2F6F3]/25">Illustrative layout — actual records depend on your workspace.</p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* module ticker */}
        <div className="relative border-t border-white/8">
          <div className="mx-auto flex max-w-[1320px] flex-wrap gap-x-7 gap-y-2 px-5 py-4 text-[9px] tracking-[0.14em] text-[#F2F6F3]/30 uppercase md:px-8">
            {["CRM", "Business development", "Projects", "Events", "Properties", "Finance", "Procurement", "Suppliers", "Sponsors", "Guests", "Marketing", "People", "Assets", "Contracts", "Risk", "M&E", "Knowledge", "CMS", "Reports", "Intelligence"].map((item) => (
              <span key={item} className="flex items-center gap-2">
                <span className="size-1 bg-[#1F5F8B]" /> {item}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------- statement */}
      <section id="platform" className="border-b border-[#10201B]/10">
        <div className="mx-auto grid max-w-[1320px] gap-10 px-5 py-16 md:grid-cols-12 md:px-8 md:py-24">
          <motion.div {...fade} className="md:col-span-4">
            <p className="text-[9px] tracking-[0.22em] text-[#1F5F8B] uppercase">The gap we built for</p>
            <p className="font-display mt-4 text-[clamp(1.5rem,2.5vw,2rem)] leading-[1.15] font-semibold tracking-tight">
              The work between the idea and the applause.
            </p>
          </motion.div>
          <motion.div {...fade} transition={{ ...fade.transition, delay: 0.1 }} className="md:col-span-8">
            <p className="max-w-[760px] text-[15px] leading-7 text-[#10201B]/65 md:text-[17px] md:leading-8">
              A gathering is not one deliverable. It is a client relationship, a commercial case, a production plan, a venue licence, a supplier chain, a guest list, a budget, a safety file and a story — each owned by different people, each changing until the doors open.
            </p>
            <p className="mt-5 max-w-[760px] text-[13px] leading-6 text-[#10201B]/50">
              GatherOS replaces the handoffs between those systems with one relational record. Not a generic admin dashboard: an operating model specific to how cultural, corporate and institutional gatherings are actually produced.
            </p>
            <div className="mt-8 grid gap-px border border-[#10201B]/10 bg-[#10201B]/10 sm:grid-cols-3">
              {[
                { label: "One source", body: "for commercial, delivery and financial records" },
                { label: "One live view", body: "of event readiness and operational risk" },
                { label: "One history", body: "of who changed what, when and why" },
              ].map((item) => (
                <div key={item.label} className="bg-[#F2F6F3] p-4">
                  <p className="font-display text-[12px] font-semibold">{item.label}</p>
                  <p className="mt-1 text-[11px] leading-5 text-[#10201B]/50">{item.body}</p>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* ------------------------------------------------------- capabilities */}
      <section id="capabilities" className="mx-auto max-w-[1320px] px-5 py-16 md:px-8 md:py-28">
        <motion.div {...fade} className="mb-14 flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="text-[9px] tracking-[0.22em] text-[#1F5F8B] uppercase">Capability map</p>
            <h2 className="font-display mt-3 max-w-[640px] text-[clamp(2rem,4vw,3.4rem)] leading-[1.02] font-semibold tracking-[-0.04em]">
              Six domains.
              <br />
              <span className="text-[#10201B]/30">One connected ledger.</span>
            </h2>
          </div>
          <p className="max-w-[300px] text-[11px] leading-5 text-[#10201B]/50">
            Modules are grouped by the decisions they support, not by department. The same project record appears in delivery, finance and governance without being re-keyed.
          </p>
        </motion.div>

        <div className="grid gap-px border border-[#10201B]/10 bg-[#10201B]/10 md:grid-cols-2 lg:grid-cols-3">
          {GROUPS.map((group, i) => (
            <motion.div
              key={group.label}
              {...fade}
              transition={{ ...fade.transition, delay: i * 0.04 }}
              className="group relative bg-[#F2F6F3] p-5 transition-colors hover:bg-[#FAFCFA] md:p-6"
            >
              <div className="flex items-start justify-between">
                <span className="font-mono text-[10px] text-[#1F5F8B]">{group.index}</span>
                <ArrowUpRight className="size-4 text-[#10201B]/15 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#1F5F8B]" />
              </div>
              <h3 className="font-display mt-5 text-[15px] font-semibold">{group.label}</h3>
              <p className="mt-1 text-[10px] text-[#10201B]/45">{group.blurb}</p>
              <ul className="mt-4 space-y-1.5 border-t border-[#10201B]/8 pt-4">
                {group.items.map((item) => (
                  <li key={item} className="flex items-center gap-2 text-[10px] text-[#10201B]/65">
                    <span className="size-1 bg-[#2F7D5F]" /> {item}
                  </li>
                ))}
              </ul>
            </motion.div>
          ))}
        </div>
        <p className="mt-4 text-right text-[9px] tracking-wide text-[#10201B]/35 uppercase">
          Administrative controls, RBAC and audit are cross-cutting layers, not a seventh domain.
        </p>
      </section>

      {/* ------------------------------------------------------ deep features */}
      <section className="bg-[#E6EEE9]">
        <div className="mx-auto max-w-[1320px] px-5 py-16 md:px-8 md:py-24">
          <motion.div {...fade} className="mb-12 flex items-end justify-between gap-6">
            <div>
              <p className="text-[9px] tracking-[0.22em] text-[#1F5F8B] uppercase">In the operating detail</p>
              <h2 className="font-display mt-3 text-[clamp(1.8rem,3.2vw,2.8rem)] leading-[1.05] font-semibold tracking-[-0.03em]">
                Built where the work is hardest.
              </h2>
            </div>
          </motion.div>

          <div className="space-y-4">
            {CAPABILITIES.map((cap, index) => {
              const Icon = cap.icon;
              const dark = cap.tone === "blue";
              return (
                <motion.article
                  key={cap.title}
                  {...fade}
                  transition={{ ...fade.transition, delay: index * 0.05 }}
                  className={`grid gap-6 border p-6 md:grid-cols-12 md:p-8 ${dark ? "border-[#145C46] bg-[#0E2E25] text-[#F2F6F3]" : "border-[#10201B]/12 bg-[#F2F6F3]"}`}
                >
                  <div className="md:col-span-5">
                    <div className={`flex items-center gap-2 text-[9px] tracking-[0.2em] uppercase ${dark ? "text-[#2F7D5F]" : "text-[#1F5F8B]"}`}>
                      <Icon className="size-3.5" />
                      {cap.eyebrow}
                    </div>
                    <h3 className="font-display mt-4 max-w-[380px] text-[clamp(1.35rem,2.4vw,1.9rem)] leading-[1.1] font-semibold tracking-tight">
                      {cap.title}
                    </h3>
                    <p className={`mt-4 max-w-[420px] text-[12px] leading-6 ${dark ? "text-[#F2F6F3]/55" : "text-[#10201B]/55"}`}>
                      {cap.body}
                    </p>
                  </div>
                  <div className="md:col-span-7">
                    <div className={`grid h-full gap-px border sm:grid-cols-2 ${dark ? "border-white/10 bg-white/10" : "border-[#10201B]/10 bg-[#10201B]/10"}`}>
                      {cap.bullets.map((bullet, i) => (
                        <div key={bullet} className={`flex flex-col justify-between p-4 ${dark ? "bg-[#12382C]" : "bg-[#FAFCFA]"}`}>
                          <span className={`font-mono text-[9px] ${dark ? "text-[#2F7D5F]/60" : "text-[#1F5F8B]/60"}`}>0{i + 1}</span>
                          <p className={`mt-6 text-[11px] leading-5 font-medium ${dark ? "text-[#F2F6F3]/85" : "text-[#10201B]/80"}`}>{bullet}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------- principles */}
      <section id="principles" className="mx-auto max-w-[1320px] px-5 py-16 md:px-8 md:py-28">
        <motion.div {...fade} className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-4">
            <p className="text-[9px] tracking-[0.22em] text-[#1F5F8B] uppercase">Governance by design</p>
            <h2 className="font-display mt-3 text-[clamp(2rem,3.6vw,3rem)] leading-[1.02] font-semibold tracking-[-0.04em]">
              A system you can
              <br />
              audit.
            </h2>
            <p className="mt-5 max-w-[320px] text-[12px] leading-6 text-[#10201B]/50">
              The operating system holds commercially sensitive information. Access, change history and data boundaries are part of the architecture, not settings added later.
            </p>
            <div className="mt-7 flex items-center gap-2 border border-[#10201B]/10 px-3 py-2 text-[9px] text-[#10201B]/50">
              <ShieldCheck className="size-3.5 text-[#1F5F8B]" />
              Kenya Data Protection Act — role-controlled access
            </div>
          </div>
          <div className="grid gap-px border border-[#10201B]/10 bg-[#10201B]/10 sm:grid-cols-2 md:col-span-8">
            {PRINCIPLES.map((principle) => {
              const Icon = principle.icon;
              return (
                <div key={principle.title} className="bg-[#F2F6F3] p-5 md:p-6">
                  <Icon className="size-4 text-[#1F5F8B]" />
                  <h3 className="font-display mt-5 text-[12px] font-semibold leading-5">{principle.title}</h3>
                  <p className="mt-2 text-[10px] leading-5 text-[#10201B]/50">{principle.body}</p>
                </div>
              );
            })}
          </div>
        </motion.div>
      </section>

      {/* --------------------------------------------------------------- demo */}
      <section id="demo" className="bg-[#145C46] text-[#F2F6F3]">
        <div className="mx-auto grid max-w-[1320px] gap-10 px-5 py-16 md:grid-cols-12 md:px-8 md:py-24">
          <motion.div {...fade} className="md:col-span-7">
            <div className="flex items-center gap-2 text-[9px] tracking-[0.22em] text-[#2F7D5F] uppercase">
              <Sparkles className="size-3.5" /> Evaluation environment
            </div>
            <h2 className="font-display mt-4 max-w-[620px] text-[clamp(1.9rem,3.6vw,2.9rem)] leading-[1.05] font-semibold tracking-[-0.035em]">
              Walk into a working
              <br />
              gathering company.
            </h2>
            <p className="mt-5 max-w-[540px] text-[12px] leading-6 text-[#F2F6F3]/55">
              The workspace can be seeded with a coherent demonstration dataset across every module — a live event, an overdue invoice, pending approvals, expiring licences and a pipeline in motion. It is labelled as demonstration data everywhere it appears and can be cleared or reset by an administrator.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to={ENTER} className="group inline-flex h-11 items-center gap-2 bg-[#2F7D5F] px-5 text-[10px] font-bold tracking-[0.12em] text-[#F4FBF7] uppercase transition-colors hover:bg-[#3A8F6D]">
                Open the demo workspace
                <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
              <a href="#capabilities" className="inline-flex h-11 items-center gap-2 border border-white/15 px-5 text-[10px] font-semibold tracking-[0.12em] text-[#F2F6F3]/70 uppercase transition-colors hover:border-[#2F7D5F]/40 hover:text-[#F2F6F3]">
                Review the capability map
              </a>
            </div>
            <p className="mt-4 text-[9px] text-[#F2F6F3]/35">
              Email verification code or guest sign-in. No payment details are collected.
            </p>
          </motion.div>
          <motion.div {...fade} transition={{ ...fade.transition, delay: 0.12 }} className="md:col-span-5">
            <div className="border border-white/12 bg-[#0F3A2E]">
              <div className="border-b border-white/10 px-5 py-4">
                <p className="text-[9px] tracking-[0.18em] text-[#2F7D5F] uppercase">What is inside</p>
              </div>
              <ul className="divide-y divide-white/8">
                {[
                  { icon: CalendarDays, text: "A live event-day command centre" },
                  { icon: FolderKanban, text: "Projects with tasks, milestones and time" },
                  { icon: Banknote, text: "Budgets, invoices, payments and expenses" },
                  { icon: Handshake, text: "Sponsorships with benefit fulfilment" },
                  { icon: Ticket, text: "Guest registration and controlled check-in" },
                  { icon: Users, text: "People, roles and workforce records" },
                  { icon: Bot, text: "A record-grounded operations assistant" },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.text} className="flex items-center gap-3 px-5 py-3 text-[10px] text-[#F2F6F3]/65">
                      <Icon className="size-3.5 text-[#2F7D5F]/70" /> {item.text}
                    </li>
                  );
                })}
              </ul>
              <div className="border-t border-white/10 px-5 py-3 text-[8px] leading-4 text-[#F2F6F3]/30">
                Sample records are for evaluation only. They are never presented as company actuals.
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- CTA */}
      <section className="relative overflow-hidden bg-[#081713] text-[#F2F6F3]">
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(242,240,236,0.05)_1px,transparent_1px)] [background-size:120px_100%]" />
          <div className="absolute top-1/2 left-1/2 h-[420px] w-[720px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#1F5F8B]/15 blur-[120px]" />
        </div>
        <div className="relative mx-auto max-w-[1320px] px-5 py-20 text-center md:px-8 md:py-28">
          <motion.div {...fade}>
            <p className="text-[9px] tracking-[0.24em] text-[#2F7D5F] uppercase">The Gathering &amp; Co.</p>
            <h2 className="font-display mx-auto mt-5 max-w-[780px] text-[clamp(2.2rem,5vw,4.2rem)] leading-[0.98] font-semibold tracking-[-0.045em]">
              Produce the room.
              <br />
              <span className="text-[#F2F6F3]/30">Keep the record.</span>
            </h2>
            <p className="mx-auto mt-6 max-w-[460px] text-[12px] leading-6 text-[#F2F6F3]/45">
              GatherOS is an internal system. Access is by invitation through the company's sign-in flow, with permissions assigned by role.
            </p>
            <div className="mt-9 flex justify-center">
              <Link to={ENTER} className="group inline-flex h-12 items-center gap-2.5 bg-[#F2F6F3] px-7 text-[10px] font-bold tracking-[0.14em] text-[#10201B] uppercase transition-colors hover:bg-[#2F7D5F]">
                Continue to sign in
                <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ------------------------------------------------------------- footer */}
      <footer className="border-t border-[#10201B]/10 bg-[#F2F6F3]">
        <div className="mx-auto max-w-[1320px] px-5 py-8 md:px-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <Brand />
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-[9px] tracking-wide text-[#10201B]/40 uppercase">
              <span>Nairobi, Kenya</span>
              <span>Africa/Nairobi · KES</span>
              <span>Internal system · v1.0</span>
              <a href={ENTER} className="text-[#1F5F8B] transition-colors hover:text-[#145C46]">Sign in</a>
            </div>
          </div>
          <div className="mt-6 flex flex-col justify-between gap-2 border-t border-[#10201B]/8 pt-5 text-[9px] text-[#10201B]/35 sm:flex-row">
            <p>© {new Date().getFullYear()} The Gathering &amp; Co. GatherOS is an internal operating system.</p>
            <p>Demonstration data is clearly labelled and removable.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
