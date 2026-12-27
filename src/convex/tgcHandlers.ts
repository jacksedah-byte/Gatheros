/**
 * What GatherOS does with messages from the company's other systems (Knowledge Hub, website,
 * People, Social Studio, IP & Systems Vault, GATHER GROWTH), and how it answers their questions.
 * Messages are signed and checked in tgc.ts before they reach here.
 */
import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import { notify } from "./lib/audit";
import { remoteCalendar } from "./teamCalendar";
import { systemLabel } from "./tgc";

const str = (x: unknown) => (typeof x === "string" ? x.trim() : "");
const lower = (x: unknown) => str(x).toLowerCase();
const DAY = 86_400_000;
const norm = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").trim();

/** The engagement type GatherOS uses for a Hub role pack. */
function personType(roleKey: string, group: string) {
  if (roleKey === "volunteer") return "volunteer";
  if (roleKey === "intern") return "temporary_event_personnel";
  if (roleKey === "consultant" || roleKey === "advisory") return "consultant";
  if (group === "Leadership" || roleKey === "steering" || roleKey === "top-management") return "director";
  return "contractor";
}

/** The GatherOS contract type for a signed Hub document. */
function contractType(ref: string) {
  if (ref === "TGC-PACK-005") return "nda";
  if (ref === "TGC-CON-008") return "sponsorship_agreement";
  if (ref === "TGC-CON-009") return "mou";
  if (ref === "TGC-CON-010") return "supplier_agreement";
  if (ref === "TGC-CON-007" || ref === "TGC-CON-012") return "client_agreement";
  if (ref === "TGC-CON-005" || ref === "TGC-CON-006" || ref === "TGC-CON-011") return "freelance_agreement";
  if (/^TGC-EVT-01[34]$/.test(ref)) return "photography_media_agreement";
  return "employment_agreement";
}

function code(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

async function upsertPerson(ctx: MutationCtx, p: { email: string; name: string; type?: string; roleTitle?: string; status: string; notes?: string }) {
  const people = await ctx.db.query("people").take(5000);
  const existing = people.find((x) => (x.email ?? "").toLowerCase() === p.email);
  if (existing) {
    await ctx.db.patch(existing._id, { name: existing.name || p.name, roleTitle: p.roleTitle || existing.roleTitle, status: p.status, ...(p.type ? { type: p.type } : {}), ...(p.notes ? { notes: [existing.notes, p.notes].filter(Boolean).join("\n") } : {}) });
    return existing._id;
  }
  return ctx.db.insert("people", { name: p.name, email: p.email, type: p.type ?? "contractor", roleTitle: p.roleTitle, status: p.status, notes: p.notes, createdAt: Date.now() });
}

export const handle = internalMutation({
  args: { from: v.string(), type: v.string(), payload: v.any() },
  handler: async (ctx, { from, type, payload }) => {
    const p = (payload ?? {}) as Record<string, unknown>;
    const now = Date.now();
    switch (type) {
      /* ---------- from every system: the ecosystem feed ---------- */
      case "activity.logged": {
        const title = str(p.title).slice(0, 300);
        if (!title) return;
        const severity = ["info", "notice", "warning"].includes(str(p.severity)) ? str(p.severity) : "info";
        const url = /^https:\/\//.test(str(p.url)) ? str(p.url).slice(0, 500) : undefined;
        await ctx.db.insert("ecosystemFeed", {
          system: from,
          kind: str(p.kind).slice(0, 60) || "activity",
          title,
          details: str(p.details).slice(0, 1000) || undefined,
          ref: str(p.ref).slice(0, 120) || undefined,
          actor: str(p.actor).slice(0, 120) || undefined,
          severity,
          url,
          at: Number(p.at) || now,
          receivedAt: now,
        });
        if (severity === "warning") await notify(ctx, { audienceRole: "super_admin", type: "system", title, body: str(p.details).slice(0, 240) || `Reported by ${systemLabel(from)}.`, link: "/admin?tab=connections", priority: "high" });
        return;
      }

      /* ---------- from Social Studio (its own system; GatherOS only mirrors what it sends) ---------- */
      case "post.published":
      case "post.scheduled": {
        if (from !== "social") return;
        const ref = str(p.ref).slice(0, 120);
        const title = str(p.title).slice(0, 300);
        if (!ref || !title) return;
        const link = /^https:\/\//.test(str(p.url)) ? str(p.url).slice(0, 500) : undefined;
        const channel = lower(p.channel).slice(0, 40) || "social";
        const at = Number(p.at) || now;
        const rows = await ctx.db.query("marketingContent").take(5000);
        const existing = rows.find((r) => r.externalRef === ref && r.channel === channel);
        const values = {
          title,
          channel,
          approvalStatus: type === "post.published" ? "published" : "approved",
          publishAt: at,
          ...(link ? { link } : {}),
          source: "social",
          externalRef: ref,
        };
        if (existing) await ctx.db.patch(existing._id, values);
        else await ctx.db.insert("marketingContent", { ...values, createdAt: now });
        return;
      }
      case "campaign.updated": {
        if (from !== "social") return;
        const ref = str(p.ref).slice(0, 120);
        const name = str(p.name).slice(0, 200);
        if (!ref || !name) return;
        const day = (x: unknown) => { const t = Date.parse(str(x)); return Number.isFinite(t) ? t : undefined; };
        const rows = await ctx.db.query("campaigns").take(5000);
        const existing = rows.find((r) => r.externalRef === ref);
        const values = {
          name,
          status: str(p.status).slice(0, 40) || "planning",
          channel: "social",
          startDate: day(p.startsOn),
          endDate: day(p.endsOn),
          objective: str(p.client) ? `For ${str(p.client)}` : undefined,
          source: "social",
          externalRef: ref,
          ...(/^https:\/\//.test(str(p.url)) ? { link: str(p.url).slice(0, 500) } : {}),
        };
        if (existing) await ctx.db.patch(existing._id, values);
        else await ctx.db.insert("campaigns", { ...values, createdAt: now });
        return;
      }

      /* ---------- from the People system ---------- */
      case "person.upserted": {
        if (from !== "people") return;
        const email = lower(p.email);
        if (!email) return;
        const left = str(p.status) === "left";
        await upsertPerson(ctx, { email, name: str(p.name) || email, roleTitle: str(p.roleTitle) || undefined, status: left ? "ended" : str(p.status) === "onboarding" ? "onboarding" : "active" });
        return;
      }
      case "person.left": {
        if (from !== "people") return;
        const email = lower(p.email);
        if (!email) return;
        await upsertPerson(ctx, { email, name: str(p.name) || email, status: "ended", notes: `Marked as left in the People system on ${new Date(now).toISOString().slice(0, 10)}.` });
        await notify(ctx, { audienceRole: "hr_admin", type: "people", title: `${str(p.name) || email} has left`, body: "Recorded from the People system. Access to Social Studio and the Vault is suspended automatically; reassign their work.", link: "/people" });
        return;
      }

      /* ---------- from GATHER GROWTH (commercial pipeline) ---------- */
      case "client.upserted":
      case "deal.won": {
        if (from === "hub" || from === "website") return;
        const c = ((p.client && typeof p.client === "object" ? p.client : p) ?? {}) as Record<string, unknown>;
        const name = (str(c.name) || str(c.organisation) || str(p.client)).slice(0, 200);
        if (!name) return;
        const orgs = await ctx.db.query("organisations").take(5000);
        let org = orgs.find((o) => norm(o.name) === norm(name));
        if (!org) {
          const id = await ctx.db.insert("organisations", { ref: code("ORG"), name, industry: str(c.sector) || str(c.industry) || undefined, website: str(c.website) || undefined, email: lower(c.email) || undefined, type: type === "deal.won" ? "client" : "prospect", accountStatus: type === "deal.won" ? "active" : "prospect", notes: `Added from ${systemLabel(from)}.`, createdAt: now });
          org = (await ctx.db.get(id))!;
        } else if (type === "deal.won" && org.type !== "client") {
          await ctx.db.patch(org._id, { type: "client", accountStatus: "active" });
        }
        if (type !== "deal.won") return;
        const title = (str(p.title) || `${name} engagement`).slice(0, 200);
        const projects = await ctx.db.query("projects").take(5000);
        if (!projects.some((x) => norm(x.name) === norm(title) && x.organisationId === org!._id)) {
          await ctx.db.insert("projects", { code: code("PRJ"), name: title, organisationId: org._id, description: str(p.summary) || undefined, budget: typeof p.value === "number" ? p.value : undefined, currency: str(p.currency) || "KES", priority: "medium", status: "planning", health: "on_track", createdAt: now, updatedAt: now });
        }
        await notify(ctx, { audienceRole: "super_admin", type: "lead", title: `Deal won: ${name}`, body: `From ${systemLabel(from)}. A project was opened in planning; assign a manager.`, link: "/projects", priority: "high" });
        await notify(ctx, { audienceRole: "bd_manager", type: "lead", title: `Deal won: ${name}`, body: "The client and a planning project are now in GatherOS.", link: "/projects" });
        return;
      }
      /* ---------- from the Knowledge Hub ---------- */
      case "person.nda_signed": {
        const email = lower(p.email);
        if (!email) return;
        const role = str(p.roleLabel);
        await upsertPerson(ctx, { email, name: str(p.name) || email, type: personType(str(p.roleKey), str(p.group)), roleTitle: role || undefined, status: "onboarding", notes: `NDA signed in the Knowledge Hub on ${new Date(now).toISOString().slice(0, 10)}.` });
        await notify(ctx, { audienceRole: "hr_admin", type: "people", title: `${str(p.name) || email} signed the NDA`, body: `Role: ${role || "not set"}. Their starter pack is ready in the Knowledge Hub.`, link: "/people", priority: "normal" });
        await notify(ctx, { audienceRole: "super_admin", type: "people", title: `${str(p.name) || email} signed the NDA`, body: `Role: ${role || "not set"}. Onboarding has started.`, link: "/people" });
        return;
      }
      case "person.onboarded": {
        const email = lower(p.email);
        if (!email) return;
        await upsertPerson(ctx, { email, name: str(p.name) || email, roleTitle: str(p.roleLabel) || undefined, status: "active", notes: `Onboarding documents all signed in the Knowledge Hub on ${new Date(now).toISOString().slice(0, 10)}.` });
        await notify(ctx, { audienceRole: "hr_admin", type: "people", title: `${str(p.name) || email} is onboarded`, body: "Every document in their starter pack is signed. They are now active.", link: "/people" });
        return;
      }
      case "agreement.signed": {
        const ref = str(p.ref);
        const requestId = str(p.requestId);
        const contracts = await ctx.db.query("contracts").take(5000);
        if (contracts.some((c) => (c.notes ?? "").includes(requestId))) return;
        const parties = ((p.parties as { name?: string; email?: string; capacity?: string }[]) ?? []).map((x) => [x.name, x.capacity].filter(Boolean).join(" — ")).filter(Boolean);
        await ctx.db.insert("contracts", {
          ref: code("CON"),
          title: `${str(p.title)}${parties.length ? ` — ${parties[0]}` : ""}`.slice(0, 200),
          type: contractType(ref),
          parties: ["The Gathering & Co.", ...parties],
          effectiveDate: Number(p.completedAt) || now,
          approvalStatus: "approved",
          signatureStatus: "signed",
          confidentiality: "confidential",
          status: "active",
          notes: `Signed in the Knowledge Hub (${ref} v${str(p.version)}). Signed copy: ${str(p.url)} · request ${requestId}`,
          createdAt: now,
        });
        await notify(ctx, { audienceRole: "super_admin", type: "contract", title: `Signed: ${str(p.title)}`, body: `Added to the contracts register. ${parties.join(", ")}`, link: "/contracts" });
        return;
      }
      case "document.published": {
        const ref = str(p.ref);
        if (!ref) return;
        const row = await ctx.db.query("hubDocuments").withIndex("by_ref", (q) => q.eq("ref", ref)).first();
        const data = { ref, title: str(p.title), department: str(p.department) || undefined, category: str(p.category) || undefined, version: str(p.version) || undefined, requiresAck: Boolean(p.requiresAck), url: str(p.url), publishedAt: now };
        if (row) await ctx.db.patch(row._id, data);
        else await ctx.db.insert("hubDocuments", data);
        return;
      }

      /* ---------- from the website ---------- */
      case "lead.created": {
        const email = lower(p.email);
        const leads = await ctx.db.query("leads").take(5000);
        if (email && leads.some((l) => (l.email ?? "").toLowerCase() === email && l.status === "open" && now - l.receivedAt < DAY && l.description === str(p.message))) return;
        const partnership = /partner|sponsor/i.test(`${str(p.kind)} ${str(p.subject)}`);
        await ctx.db.insert("leads", {
          ref: code("LEAD"),
          organisationName: str(p.organisation) || str(p.name) || "Website enquiry",
          contactName: str(p.name) || undefined,
          email: email || undefined,
          phone: str(p.phone) || undefined,
          opportunityType: str(p.kind) || str(p.subject) || "Website enquiry",
          description: str(p.message) || undefined,
          source: from === "growth" ? "GATHER GROWTH" : `Website${p.landingPath ? ` (${str(p.landingPath)})` : ""}`,
          receivedAt: now,
          priority: partnership ? "high" : "medium",
          qualification: "unqualified",
          nextAction: "Reply within one working day",
          followUpAt: now + DAY,
          status: "open",
          createdAt: now,
        });
        await notify(ctx, { audienceRole: "bd_manager", type: "lead", title: `New enquiry: ${str(p.organisation) || str(p.name)}`, body: str(p.message).slice(0, 240), link: "/business-development", priority: partnership ? "high" : "normal" });
        await notify(ctx, { audienceRole: "super_admin", type: "lead", title: `New website enquiry: ${str(p.organisation) || str(p.name)}`, body: str(p.subject) || str(p.kind), link: "/business-development" });
        return;
      }
      case "registration.created": {
        const title = str(p.eventTitle);
        const events = await ctx.db.query("events").take(3000);
        const event = events.find((e) => (p.eventCode && e.code === str(p.eventCode)) || norm(e.title) === norm(title));
        if (!event) {
          await notify(ctx, { audienceRole: "event_producer", type: "registration", title: `Registration for "${title}"`, body: `${str(p.name)} (${lower(p.email)}) registered on the website, but there is no matching event in GatherOS. Create the event with the same title to collect registrations.`, link: "/events", priority: "high" });
          return;
        }
        const regs = await ctx.db.query("registrations").withIndex("by_event", (q) => q.eq("eventId", event._id)).collect();
        if (regs.some((r) => (r.email ?? "").toLowerCase() === lower(p.email))) return;
        await ctx.db.insert("registrations", { ref: code("REG"), eventId: event._id, guestName: str(p.name) || lower(p.email), email: lower(p.email) || undefined, phone: str(p.phone) || undefined, organisation: str(p.organisation) || undefined, ticketCategory: "Website", status: "registered", paymentStatus: "not_required", customAnswers: p.answers ? JSON.stringify(p.answers).slice(0, 2000) : undefined, createdAt: now });
        return;
      }
      case "application.created": {
        const email = lower(p.email);
        if (!email) return;
        await upsertPerson(ctx, { email, name: str(p.name) || email, type: /intern|fellow/i.test(str(p.opportunity)) ? "temporary_event_personnel" : /volunteer/i.test(str(p.opportunity)) ? "volunteer" : "contractor", roleTitle: str(p.opportunity) || "Applicant", status: "applicant", notes: `Applied on the website for ${str(p.opportunity) || "an opportunity"} on ${new Date(now).toISOString().slice(0, 10)}.` });
        await notify(ctx, { audienceRole: "hr_admin", type: "people", title: `New application: ${str(p.name) || email}`, body: `For ${str(p.opportunity) || "an opportunity"}. Accept them and send the NDA from the Knowledge Hub.`, link: "/people", priority: "normal" });
        return;
      }
      case "subscriber.created": {
        const email = lower(p.email);
        if (!email) return;
        const contacts = await ctx.db.query("contacts").take(10000);
        if (contacts.some((c) => (c.email ?? "").toLowerCase() === email)) return;
        await ctx.db.insert("contacts", { name: str(p.name) || email, email, category: "Newsletter", consentStatus: "opted_in", notes: "Subscribed on the website.", createdAt: now });
        return;
      }
      default:
        return;
    }
  },
});

export const answer = internalQuery({
  args: { from: v.string(), type: v.string(), payload: v.any() },
  handler: async (ctx, { type, payload }) => {
    const p = (payload ?? {}) as Record<string, unknown>;
    if (type === "calendar") return remoteCalendar(ctx, { viewer: p.viewer, scope: p.scope, from: Number(p.from), to: Number(p.to), departmentsByEmail: p.departmentsByEmail });
    if (type === "events") {
      // Upcoming events, for Social Studio and the website to plan around.
      const now = Date.now();
      const rows = await ctx.db.query("events").withIndex("by_start", (q) => q.gte("startDate", now - 86_400_000)).take(100);
      return rows.filter((e) => e.status !== "cancelled").map((e) => ({ ref: e._id, code: e.code, name: e.title, startsOn: new Date(e.startDate).toISOString(), endsOn: new Date(e.endDate).toISOString(), status: e.status }));
    }
    return null;
  },
});
