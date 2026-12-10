import { BrandMark } from "@/components/BrandMark";
import { Watermark } from "@/components/public/Watermark";
import { useBranding } from "@/hooks/use-branding";
import { api } from "@/convex/_generated/api";
import type { StudioPage } from "@/lib/studio-content";
import { cn } from "@/lib/utils";
import { useQuery } from "convex/react";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  CircleDot,
  Globe2,
  LockKeyhole,
  Mail,
  Menu,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router";

const BRAND_STYLE = {
  "--brand-navy": "#1F3954",
  "--brand-green": "#33CC7A",
  "--brand-deep": "#172C42",
  "--brand-paper": "#FAF6F0",
  "--brand-sand": "#EFE7DC",
} as React.CSSProperties;

function usePublicSeo(page: StudioPage) {
  useEffect(() => {
    document.title = page.seoTitle || page.title;
    const set = (name: string, content: string, property = false) => {
      let meta = document.querySelector<HTMLMetaElement>(
        property ? `meta[property="${name}"]` : `meta[name="${name}"]`,
      );
      if (!meta) {
        meta = document.createElement("meta");
        meta.setAttribute(property ? "property" : "name", name);
        document.head.appendChild(meta);
      }
      meta.content = content;
    };
    set("description", page.seoDescription || "");
    set("og:title", page.seoTitle || page.title, true);
    set("og:description", page.seoDescription || "", true);
  }, [page]);
}

function Brand({ light = false }: { light?: boolean }) {
  const { appName, companyName } = useBranding();
  return (
    <Link to="/" className="group flex items-center gap-3">
      <span
        className={cn(
          "flex size-10 items-center justify-center rounded-full transition-transform duration-300 group-hover:-rotate-3",
          light ? "bg-white/10 ring-1 ring-white/15" : "bg-[var(--brand-sand)]",
        )}
      >
        <BrandMark className="size-8 rounded-full" />
      </span>
      <span>
        <span
          className={cn(
            "font-display block text-[14px] leading-none font-semibold tracking-[-0.025em]",
            light ? "text-white" : "text-[var(--brand-navy)]",
          )}
        >
          {appName}
        </span>
        <span
          className={cn(
            "mt-1.5 block text-[10.5px] tracking-[0.04em]",
            light ? "text-white/55" : "text-[var(--brand-navy)]/55",
          )}
        >
          {companyName}
        </span>
      </span>
    </Link>
  );
}

function PublicNav({ light = false }: { light?: boolean }) {
  const { tagline } = useBranding();
  const pages = useQuery(api.studio.publicPages);
  const [open, setOpen] = useState(false);
  const nav = (pages ?? []).filter((page) => page.showInNav);
  return (
    <header
      className={cn(
        "relative z-30 border-b",
        light ? "border-white/10 bg-[var(--brand-deep)]/90" : "border-[var(--brand-sand)] bg-[var(--brand-paper)]/92",
        "backdrop-blur-xl",
      )}
    >
      <div className="mx-auto flex h-20 w-full max-w-[1240px] items-center gap-5 px-5 md:px-8">
        <Brand light={light} />
        <nav className="ml-auto hidden items-center gap-6 text-[11.5px] font-semibold lg:flex">
          {nav.slice(0, 4).map((page) => (
            <a
              key={page.slug}
              href={`/${page.slug}`}
              className={cn(
                "transition-colors",
                light
                  ? "text-white/65 hover:text-white"
                  : "text-[var(--brand-navy)]/60 hover:text-[var(--brand-navy)]",
              )}
            >
              {page.title}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <Link
            to="/auth?returnTo=/dashboard"
            className={cn(
              "hidden h-10 items-center gap-2 rounded-full px-4 text-[11.5px] font-semibold transition-all sm:inline-flex",
              light
                ? "bg-[var(--brand-green)] text-[var(--brand-deep)] hover:brightness-105"
                : "bg-[var(--brand-navy)] text-white hover:bg-[var(--brand-deep)]",
            )}
          >
            Sign in <ArrowUpRight className="size-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className={cn(
              "flex size-10 items-center justify-center rounded-full border lg:hidden",
              light
                ? "border-white/15 text-white"
                : "border-[var(--brand-sand)] text-[var(--brand-navy)]",
            )}
            aria-label="Open navigation"
          >
            {open ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>
      </div>
      {open && (
        <div
          className={cn(
            "absolute top-full right-0 left-0 border-b p-4 lg:hidden",
            light
              ? "border-white/10 bg-[var(--brand-deep)]"
              : "border-[var(--brand-sand)] bg-[var(--brand-paper)]",
          )}
        >
          <div className="mx-auto flex max-w-[1240px] flex-col gap-1">
            {nav.map((page) => (
              <a
                key={page.slug}
                href={`/${page.slug}`}
                className={cn(
                  "rounded-xl px-3 py-2.5 text-sm font-semibold",
                  light ? "text-white/75" : "text-[var(--brand-navy)]/75",
                )}
              >
                {page.title}
              </a>
            ))}
            <Link
              to="/auth?returnTo=/dashboard"
              className="mt-2 inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[var(--brand-green)] text-[12px] font-semibold text-[var(--brand-deep)]"
            >
              Sign in to GatherOS <ArrowRight className="size-3.5" />
            </Link>
            <p
              className={cn(
                "px-3 pt-3 text-[10.5px]",
                light ? "text-white/35" : "text-[var(--brand-navy)]/45",
              )}
            >
              {tagline}
            </p>
          </div>
        </div>
      )}
    </header>
  );
}

function Section({
  block,
  children,
  tone = "paper",
}: {
  block: { id: string; watermark?: boolean };
  children: ReactNode;
  tone?: "paper" | "sand" | "navy";
}) {
  return (
    <section
      id={block.id}
      className={cn(
        "relative scroll-mt-20 overflow-hidden",
        tone === "paper" && "bg-[var(--brand-paper)]",
        tone === "sand" && "bg-[var(--brand-sand)]",
        tone === "navy" && "bg-[var(--brand-deep)] text-white",
      )}
    >
      {block.watermark && <Watermark placement="landing_os" />}
      <div className="relative z-10 mx-auto w-full max-w-[1180px] px-5 py-16 md:px-8 md:py-24">
        {children}
      </div>
    </section>
  );
}

function Eyebrow({ children, light = false }: { children?: string; light?: boolean }) {
  if (!children) return null;
  return (
    <p
      className={cn(
        "text-[10px] font-bold tracking-[0.18em] uppercase",
        light ? "text-[var(--brand-green)]" : "text-[var(--brand-navy)]/50",
      )}
    >
      {children}
    </p>
  );
}

function Heading({
  children,
  light = false,
  className,
}: {
  children: ReactNode;
  light?: boolean;
  className?: string;
}) {
  return (
    <h2
      className={cn(
        "font-display mt-3 max-w-[720px] text-[clamp(2rem,4vw,3.5rem)] leading-[0.98] font-semibold tracking-[-0.055em]",
        light ? "text-white" : "text-[var(--brand-navy)]",
        className,
      )}
    >
      {children}
    </h2>
  );
}

function Body({ children, light = false }: { children?: string; light?: boolean }) {
  if (!children) return null;
  return (
    <p
      className={cn(
        "mt-4 max-w-[720px] text-[14px] leading-7",
        light ? "text-white/65" : "text-[var(--brand-navy)]/65",
      )}
    >
      {children}
    </p>
  );
}

function Actions({ actions }: { actions?: Array<{ label: string; href: string }> }) {
  if (!actions?.length) return null;
  return (
    <div className="mt-7 flex flex-wrap items-center gap-2.5">
      {actions.map((action, index) => (
        <a
          key={`${action.label}-${index}`}
          href={action.href}
          className={cn(
            "inline-flex h-11 items-center gap-2 rounded-full px-5 text-[12px] font-semibold transition-all hover:-translate-y-0.5",
            index === 0
              ? "bg-[var(--brand-green)] text-[var(--brand-deep)]"
              : "border border-[var(--brand-navy)]/15 bg-white/50 text-[var(--brand-navy)] hover:bg-white",
          )}
        >
          {action.label} <ArrowRight className="size-3.5" />
        </a>
      ))}
    </div>
  );
}

function Points({ value }: { value?: string }) {
  if (!value) return null;
  const points = value.split("|").map((point) => point.trim()).filter(Boolean);
  return (
    <ul className="mt-6 space-y-2.5">
      {points.map((point) => (
        <li key={point} className="flex items-start gap-2.5 text-[12.5px] leading-5">
          <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-[var(--brand-green)]/15 text-[var(--brand-green)]">
            <Check className="size-2.5" strokeWidth={3} />
          </span>
          <span className="text-[var(--brand-navy)]/70">{point}</span>
        </li>
      ))}
    </ul>
  );
}

function Block({
  block,
  index,
  onCta,
}: {
  block: {
    id: string;
    type: string;
    visible: boolean;
    eyebrow?: string;
    title?: string;
    body?: string;
    imageUrl?: string;
    imageAlt?: string;
    watermark?: boolean;
    items?: Array<Record<string, string>>;
    actions?: Array<{ label: string; href: string }>;
    settings?: Record<string, string | number | boolean>;
  };
  index: number;
  onCta?: () => void;
}) {
  if (block.visible === false) return null;
  const items = block.items ?? [];
  const points = typeof block.settings?.points === "string" ? block.settings.points : "";

  if (block.type === "hero") {
    return (
      <section className="relative overflow-hidden bg-[var(--brand-deep)] text-white">
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          <div className="absolute -top-40 right-[-10%] size-[560px] rounded-full bg-[var(--brand-green)]/10 blur-[120px]" />
          <div className="absolute bottom-[-30%] left-[10%] size-[420px] rounded-full bg-[#2D5F86]/30 blur-[110px]" />
          <div className="absolute inset-0 opacity-[0.055] [background-image:linear-gradient(rgba(255,255,255,.6)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.6)_1px,transparent_1px)] [background-size:64px_64px]" />
        </div>
        <div className="relative z-10 mx-auto grid w-full max-w-[1180px] gap-12 px-5 py-16 md:grid-cols-[1.15fr_0.85fr] md:items-center md:px-8 md:py-24">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--brand-green)]/25 bg-[var(--brand-green)]/10 px-3 py-1.5 text-[10px] font-bold tracking-[0.14em] text-[var(--brand-green)] uppercase">
              <Sparkles className="size-3" /> {block.eyebrow ?? "Welcome"}
            </div>
            <h1 className="font-display mt-6 max-w-[780px] text-[clamp(2.65rem,6vw,5.3rem)] leading-[0.92] font-semibold tracking-[-0.065em] text-white">
              {block.title}
            </h1>
            <p className="mt-6 max-w-[610px] text-[15px] leading-7 text-white/68">
              {block.body}
            </p>
            <Actions actions={block.actions} />
            <div className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-[10.5px] text-white/45">
              <span className="inline-flex items-center gap-1.5"><LockKeyhole className="size-3 text-[var(--brand-green)]" /> Role-based access</span>
              <span className="inline-flex items-center gap-1.5"><CircleDot className="size-3 text-[var(--brand-green)]" /> One shared record</span>
              <span className="inline-flex items-center gap-1.5"><Globe2 className="size-3 text-[var(--brand-green)]" /> Built around events</span>
            </div>
          </div>
          <div className="relative">
            <div className="absolute -inset-8 rounded-full bg-[var(--brand-green)]/10 blur-3xl" />
            <div className="relative overflow-hidden rounded-[24px] border border-white/12 bg-white/[0.055] p-4 shadow-[0_40px_100px_-40px_rgba(0,0,0,.8)] backdrop-blur">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <span className="flex items-center gap-2 text-[10.5px] font-semibold text-white/65">
                  <span className="size-1.5 rounded-full bg-[var(--brand-green)]" /> Your working week
                </span>
                <span className="text-[9.5px] text-white/30">Live</span>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {[
                  ["Today", "3", "tasks"],
                  ["This week", "5", "events"],
                  ["To sign", "2", "documents"],
                ].map(([label, value, detail]) => (
                  <div key={label} className="rounded-xl border border-white/8 bg-white/[0.04] p-3">
                    <p className="text-[9px] text-white/35">{label}</p>
                    <p className="font-display mt-1 text-xl font-semibold text-white">{value}</p>
                    <p className="text-[9px] text-[var(--brand-green)]/80">{detail}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 space-y-1.5">
                {[
                  ["Event plan review", "Production"],
                  ["Guest list and registrations", "Marketing"],
                  ["Starter documents", "Knowledge Hub"],
                ].map(([title, meta], itemIndex) => (
                  <div key={title} className="flex items-center gap-2.5 rounded-xl border border-white/7 bg-white/[0.035] px-3 py-2.5">
                    <span className={cn("flex size-7 items-center justify-center rounded-lg", itemIndex === 0 ? "bg-[var(--brand-green)]/15 text-[var(--brand-green)]" : "bg-white/7 text-white/45")}>
                      {itemIndex === 0 ? <CalendarDays className="size-3.5" /> : itemIndex === 1 ? <Users className="size-3.5" /> : <Check className="size-3.5" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[10.5px] font-medium text-white/80">{title}</p>
                      <p className="text-[9px] text-white/35">{meta}</p>
                    </div>
                    <ArrowUpRight className="size-3 text-white/25" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (block.type === "text_image") {
    const collapsible = block.settings?.collapsible === true;
    const content = (
      <div className="grid gap-8 md:grid-cols-[0.9fr_1.1fr] md:items-center">
        <div>
          <Eyebrow>{block.eyebrow}</Eyebrow>
          <Heading>{block.title}</Heading>
        </div>
        <div className="rounded-[22px] border border-[var(--brand-navy)]/8 bg-white/60 p-6 shadow-[0_24px_60px_-44px_rgba(31,57,84,.5)] md:p-8">
          <p className="text-[13.5px] leading-7 text-[var(--brand-navy)]/70">{block.body}</p>
          <Points value={points} />
          {block.imageUrl && (
            <img src={block.imageUrl} alt={block.imageAlt ?? ""} className="mt-6 w-full rounded-xl object-contain" />
          )}
        </div>
      </div>
    );
    return (
      <Section block={block} tone={index % 2 === 0 ? "sand" : "paper"}>
        {collapsible ? (
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl border border-[var(--brand-navy)]/10 bg-white/50 px-5 py-4">
              <div>
                <Eyebrow>{block.eyebrow}</Eyebrow>
                <p className="font-display mt-1 text-lg font-semibold text-[var(--brand-navy)]">{block.title}</p>
              </div>
              <ChevronDown className="size-4 text-[var(--brand-navy)]/45 transition-transform group-open:rotate-180" />
            </summary>
            <div className="pt-5">{content}</div>
          </details>
        ) : content}
      </Section>
    );
  }

  if (block.type === "feature_grid" || block.type === "role_cards") {
    const isRoles = block.type === "role_cards";
    return (
      <Section block={block} tone={isRoles ? "paper" : "sand"}>
        <Eyebrow>{block.eyebrow}</Eyebrow>
        <Heading>{block.title}</Heading>
        <Body>{block.body}</Body>
        <div className={cn("mt-10 grid gap-3", isRoles ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2 lg:grid-cols-4")}>
          {items.map((item, itemIndex) => (
            <div
              key={`${item.title}-${itemIndex}`}
              className={cn(
                "group rounded-[20px] border p-5 transition-all duration-300 hover:-translate-y-1",
                isRoles
                  ? "border-[var(--brand-sand)] bg-white/70 hover:border-[var(--brand-green)]/40 hover:shadow-[0_18px_40px_-28px_rgba(31,57,84,.45)]"
                  : "border-[var(--brand-navy)]/8 bg-white/55",
              )}
            >
              <span className="flex size-9 items-center justify-center rounded-xl bg-[var(--brand-green)]/12 text-[var(--brand-navy)]">
                {isRoles ? <Users className="size-4" /> : <Check className="size-4" />}
              </span>
              <h3 className="font-display mt-5 text-[15px] leading-5 font-semibold text-[var(--brand-navy)]">{item.title}</h3>
              <p className="mt-2 text-[11.5px] leading-5 text-[var(--brand-navy)]/58">{item.body}</p>
            </div>
          ))}
        </div>
      </Section>
    );
  }

  if (block.type === "how_it_works" || block.type === "timeline") {
    return (
      <Section block={block} tone="navy">
        <Eyebrow light>{block.eyebrow}</Eyebrow>
        <Heading light>{block.title}</Heading>
        <Body light>{block.body}</Body>
        <div className={cn("relative mt-10 grid gap-3", block.type === "timeline" ? "md:grid-cols-2" : "md:grid-cols-7")}>
          {items.map((item, itemIndex) => (
            <div key={`${item.title}-${itemIndex}`} className="relative rounded-2xl border border-white/10 bg-white/[0.045] p-4">
              <span className="font-display text-[11px] font-semibold text-[var(--brand-green)]">
                {String(itemIndex + 1).padStart(2, "0")}
              </span>
              <p className="mt-2 text-[11.5px] leading-5 font-medium text-white/80">{item.title}</p>
              {item.body && <p className="mt-1 text-[10px] leading-4 text-white/40">{item.body}</p>}
            </div>
          ))}
        </div>
      </Section>
    );
  }

  if (block.type === "module_table") {
    return (
      <Section block={block} tone="paper">
        <Eyebrow>{block.eyebrow}</Eyebrow>
        <Heading>{block.title}</Heading>
        <Body>{block.body}</Body>
        <div className="mt-9 overflow-hidden rounded-[20px] border border-[var(--brand-sand)] bg-white/65">
          <div className="hidden grid-cols-[1fr_2fr_1fr] gap-4 border-b border-[var(--brand-sand)] bg-[var(--brand-sand)]/55 px-5 py-3 text-[9.5px] font-bold tracking-[0.12em] text-[var(--brand-navy)]/50 uppercase md:grid">
            <span>Module</span><span>What it is for</span><span>Who uses it</span>
          </div>
          <div className="max-h-[600px] divide-y divide-[var(--brand-sand)]/75 overflow-y-auto">
            {items.map((item, itemIndex) => (
              <div key={`${item.title}-${itemIndex}`} className="grid gap-1 px-5 py-3.5 md:grid-cols-[1fr_2fr_1fr] md:gap-4">
                <p className="text-[11.5px] font-semibold text-[var(--brand-navy)]">{item.title}</p>
                <p className="text-[11.5px] leading-5 text-[var(--brand-navy)]/60">{item.body}</p>
                <p className="text-[10.5px] leading-5 text-[var(--brand-navy)]/45">{item.meta}</p>
              </div>
            ))}
          </div>
        </div>
      </Section>
    );
  }

  if (block.type === "faq" || block.type === "glossary") {
    const glossary = typeof block.settings?.glossary === "string" ? block.settings.glossary : "";
    return (
      <Section block={block} tone="sand">
        <div className="grid gap-10 md:grid-cols-[0.72fr_1.28fr]">
          <div>
            <Eyebrow>{block.eyebrow}</Eyebrow>
            <Heading>{block.title}</Heading>
            <Body>{block.body}</Body>
            {glossary && (
              <div className="mt-7 rounded-2xl border border-[var(--brand-navy)]/8 bg-white/55 p-5">
                <p className="text-[9.5px] font-bold tracking-[0.12em] text-[var(--brand-navy)]/45 uppercase">Glossary</p>
                <dl className="mt-3 space-y-3">
                  {glossary.split("\n").filter(Boolean).map((line) => {
                    const [term, meaning] = line.split("|");
                    return (
                      <div key={term}>
                        <dt className="text-[11px] font-semibold text-[var(--brand-navy)]">{term}</dt>
                        <dd className="text-[10.5px] leading-4 text-[var(--brand-navy)]/55">{meaning}</dd>
                      </div>
                    );
                  })}
                </dl>
              </div>
            )}
          </div>
          <div className="space-y-2">
            {items.map((item, itemIndex) => (
              <details key={`${item.title}-${itemIndex}`} className="group rounded-2xl border border-[var(--brand-navy)]/8 bg-white/60 px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[12px] font-semibold text-[var(--brand-navy)]">
                  {item.title}
                  <ChevronDown className="size-3.5 shrink-0 text-[var(--brand-navy)]/40 transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-3 text-[11.5px] leading-6 text-[var(--brand-navy)]/60">{item.body}</p>
              </details>
            ))}
          </div>
        </div>
      </Section>
    );
  }

  if (block.type === "video") {
    return (
      <Section block={block}>
        <Eyebrow>{block.eyebrow}</Eyebrow>
        <Heading>{block.title}</Heading>
        <Body>{block.body}</Body>
        {block.imageUrl && (
          <div className="mt-8 aspect-video overflow-hidden rounded-[22px] border border-[var(--brand-sand)] bg-black">
            <iframe src={block.imageUrl} title={block.title ?? "Video"} className="size-full" allowFullScreen />
          </div>
        )}
      </Section>
    );
  }

  if (block.type === "quote") {
    return (
      <Section block={block} tone="sand">
        <div className="mx-auto max-w-[820px] text-center">
          <span className="font-display text-5xl leading-none text-[var(--brand-green)]">“</span>
          <blockquote className="font-display mt-2 text-[clamp(1.6rem,3vw,2.6rem)] leading-[1.12] font-semibold tracking-[-0.04em] text-[var(--brand-navy)]">
            {block.title}
          </blockquote>
          <p className="mt-5 text-[11.5px] font-semibold tracking-[0.08em] text-[var(--brand-navy)]/45 uppercase">{block.body}</p>
        </div>
      </Section>
    );
  }

  if (block.type === "cta") {
    return (
      <Section block={block} tone="navy">
        <div className="grid gap-8 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <Eyebrow light>{block.eyebrow}</Eyebrow>
            <Heading light className="max-w-[760px]">{block.title}</Heading>
            <Body light>{block.body}</Body>
          </div>
          <div className="flex flex-wrap gap-2">
            {(block.actions ?? [{ label: "Sign in", href: "/auth?returnTo=/dashboard" }]).map((action) => (
              <button
                key={action.label}
                type="button"
                onClick={() => (onCta ? onCta() : window.location.assign(action.href))}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[var(--brand-green)] px-5 text-[12px] font-semibold text-[var(--brand-deep)] transition-all hover:-translate-y-0.5"
              >
                {action.label} <ArrowRight className="size-3.5" />
              </button>
            ))}
          </div>
        </div>
      </Section>
    );
  }

  if (block.type === "contact") {
    return (
      <Section block={block} tone="sand">
        <div className="grid gap-8 md:grid-cols-2 md:items-center">
          <div>
            <Eyebrow>{block.eyebrow}</Eyebrow>
            <Heading>{block.title}</Heading>
            <Body>{block.body}</Body>
          </div>
          <div className="rounded-[22px] border border-[var(--brand-navy)]/8 bg-white/60 p-6">
            <Points value={points} />
          </div>
        </div>
      </Section>
    );
  }

  return null;
}

export function StudioBlocks({
  page,
  onCta,
}: {
  page: StudioPage;
  onCta?: () => void;
}) {
  return (
    <div className="space-y-0">
      {page.sections.map((block, index) => (
        <Block key={block.id} block={block} index={index} onCta={onCta} />
      ))}
    </div>
  );
}

export function PublicPageRenderer({
  page,
  onCta,
}: {
  page: StudioPage;
  onCta?: () => void;
}) {
  usePublicSeo(page);
  const { tagline, companyName } = useBranding();
  const appearance = useQuery(api.studio.publicAppearance);
  const theme = appearance?.theme;
  const footer = appearance?.footer;
  const org = appearance?.org;
  const publicPages = useQuery(api.studio.publicPages);
  const footerPages = (publicPages ?? []).filter((entry) => entry.showInFooter);
  return (
    <div
      style={{
        ...BRAND_STYLE,
        ...(theme
          ? {
              "--brand-navy": theme.navy,
              "--brand-green": theme.green,
              "--brand-deep": theme.deepNavy,
              "--brand-paper": theme.paper,
              "--brand-sand": theme.sand,
            }
          : {}),
      } as React.CSSProperties}
      className="min-h-screen bg-[var(--brand-paper)] font-sans text-[var(--brand-navy)]"
    >
      <PublicNav />
      <main>
        {page.sections.map((block, index) => (
          <Block key={block.id} block={block} index={index} onCta={onCta} />
        ))}
      </main>
      <footer className="border-t border-white/10 bg-[var(--brand-deep)] text-white">
        <div className="mx-auto grid w-full max-w-[1180px] gap-8 px-5 py-12 md:grid-cols-[1.3fr_0.7fr_0.7fr] md:px-8">
          <div>
            <Brand light />
            <p className="mt-5 max-w-[420px] text-[12px] leading-6 text-white/50">{footer?.note || org?.tagline || tagline}</p>
            <p className="mt-4 text-[10px] font-semibold tracking-[0.12em] text-[var(--brand-green)] uppercase">{org?.hashtag || "#TheGatheringAndCo"}</p>
          </div>
          <div>
            <p className="text-[9.5px] font-bold tracking-[0.14em] text-white/30 uppercase">Explore</p>
            <div className="mt-3 space-y-2">
              {footerPages.length ? footerPages.map((entry) => (
                <a key={entry.slug} href={`/${entry.slug}`} className="block text-[11.5px] text-white/55 hover:text-white">{entry.title}</a>
              )) : (
                <a href="/auth?returnTo=/dashboard" className="block text-[11.5px] text-white/55 hover:text-white">Sign in</a>
              )}
            </div>
          </div>
          <div>
            <p className="text-[9.5px] font-bold tracking-[0.14em] text-white/30 uppercase">Contact</p>
            <a href={`mailto:${footer?.contactEmail || org?.contactEmail || "hello@thegatheringandco.online"}`} className="mt-3 inline-flex items-center gap-2 text-[11.5px] text-white/55 hover:text-white">
              <Mail className="size-3" /> {footer?.contactEmail || org?.contactEmail || "hello@thegatheringandco.online"}
            </a>
            {footer?.contactPhone ? <p className="mt-2 text-[10.5px] text-white/40">{footer.contactPhone}</p> : null}
            <p className="mt-4 text-[10px] text-white/30">© {new Date().getFullYear()} {companyName}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
