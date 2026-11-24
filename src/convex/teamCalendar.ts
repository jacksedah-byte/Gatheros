/**
 * The shared calendar, GatherOS side: what each person is expected to do and when, from
 * GatherOS records (events, tasks, milestones, meetings, leads and deals, invoices, contracts,
 * compliance, approvals, people starting and leaving) plus entries people add themselves.
 * The Knowledge Hub asks for these over the connection and GatherOS asks the Hub in turn;
 * both apply the same visibility rules (src/lib/calendar.ts).
 */
import { v } from "convex/values";
import { action, internalQuery, mutation, query } from "./_generated/server";
import type { QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import { getAuthUserId } from "@convex-dev/auth/server";
import { getViewer } from "./lib/access";
import { DAY, forScope, mayViewPerson, type Audience, type CalItem, type CalScope, type CalViewer, type Tier } from "../lib/calendar";

const LEADERSHIP = ["executive", "ops_manager", "finance_manager", "bd_manager", "project_manager", "event_producer", "marketing_manager", "hr_admin", "procurement_officer"];
const ROLE_DEPARTMENT: Record<string, string> = { ops_manager: "Operations", finance_manager: "Finance", bd_manager: "Commercial", event_producer: "Production", marketing_manager: "Marketing", hr_admin: "People", procurement_officer: "Procurement", project_manager: "Operations" };

export function tierOfRole(role: string | undefined): Tier {
  if (role === "super_admin") return "founder";
  return role && LEADERSHIP.includes(role) ? "leadership" : "member";
}
function roleOf(u: Doc<"users">) {
  return (u.gatherRole as string | undefined) ?? (u.role === "admin" ? "super_admin" : "pending");
}

async function deptNames(ctx: QueryCtx) {
  const map = new Map<string, string>();
  for (const d of await ctx.db.query("departments").take(500)) map.set(d._id, d.name);
  return map;
}

export async function calViewerOfUser(ctx: QueryCtx, u: Doc<"users">, depts?: Map<string, string>): Promise<CalViewer> {
  const names = depts ?? (await deptNames(ctx));
  const role = roleOf(u);
  const departments = [u.department, u.departmentId ? names.get(u.departmentId) : undefined, ROLE_DEPARTMENT[role]].filter((d): d is string => Boolean(d && d.trim()));
  return { email: (u.email ?? "").toLowerCase(), tier: tierOfRole(role), departments: [...new Set(departments)] };
}

function osBase() {
  return (process.env.SITE_URL || "").replace(/\/+$/, "");
}

/** Every GatherOS item in the range, before anyone's visibility is applied. */
export async function osItems(ctx: QueryCtx, from: number, to: number): Promise<CalItem[]> {
  const base = osBase();
  const now = Date.now();
  const users = await ctx.db.query("users").take(2000);
  const emailOf = new Map(users.map((u) => [u._id as string, (u.email ?? "").toLowerCase()]));
  const nameOf = new Map(users.map((u) => [u._id as string, u.name ?? u.email ?? ""]));
  const depts = await deptNames(ctx);
  const projects = new Map((await ctx.db.query("projects").take(3000)).map((p) => [p._id as string, p]));
  const live = <T,>(rows: T[]) => rows.filter((r) => !(r as { trashedAt?: number }).trashedAt);
  const inRange = (t?: number | null) => t !== undefined && t !== null && t >= from && t <= to;
  const place = (due?: number | null) => (due === undefined || due === null ? null : due < now && now >= from && now <= to ? { start: now, overdue: true } : inRange(due) ? { start: due, overdue: false } : null);
  const items: CalItem[] = [];
  const who = (id?: string | null) => (id ? emailOf.get(id) || null : null);

  for (const e of await ctx.db.query("calendarEntries").withIndex("by_start", (q) => q.gte("start", from - 7 * DAY).lte("start", to)).collect()) {
    if ((e.end ?? e.start) < from) continue;
    items.push({ id: `entry:${e._id}`, source: "os", kind: e.kind || "Entry", title: e.title, start: e.start, end: e.end ?? null, allDay: e.allDay, href: `${base}/calendar?entry=${e._id}`, ownerEmail: e.ownerEmail, ownerName: e.ownerName, assignees: e.assigneeEmails, department: e.department ?? null, audience: e.audience, detail: e.notes ?? null, done: e.done ?? false, editable: true });
  }
  for (const ev of live(await ctx.db.query("events").collect())) {
    if (!(inRange(ev.startDate) || inRange(ev.endDate) || (ev.startDate < from && ev.endDate > to))) continue;
    if (ev.status === "cancelled") continue;
    const crew = [who(ev.managerId), who(ev.producerId)].filter((x): x is string => Boolean(x));
    items.push({ id: `event:${ev._id}`, source: "os", kind: "Event", title: ev.title, start: ev.startDate, end: ev.endDate, allDay: false, href: `${base}/events/${ev._id}`, ownerEmail: crew[0] ?? null, ownerName: nameOf.get(ev.managerId ?? "") || null, assignees: crew.slice(1), department: ev.departmentId ? depts.get(ev.departmentId) ?? null : null, audience: "everyone", detail: `${ev.code} · ${ev.stage.replace(/_/g, " ")}` });
  }
  for (const t of live(await ctx.db.query("tasks").collect())) {
    if (t.status === "done") continue;
    const at = place(t.dueDate);
    if (!at) continue;
    const project = t.projectId ? projects.get(t.projectId) : undefined;
    items.push({ id: `task:${t._id}`, source: "os", kind: "Task", title: t.title, ...at, allDay: true, href: project ? `${base}/projects/${project._id}` : `${base}/projects`, ownerEmail: who(t.assigneeId), ownerName: nameOf.get(t.assigneeId ?? "") || null, assignees: (t.collaboratorIds ?? []).map((id) => who(id)).filter((x): x is string => Boolean(x)), department: project?.departmentId ? depts.get(project.departmentId) ?? null : null, audience: "department", priority: t.priority === "high" || t.priority === "urgent" || at.overdue ? "high" : "normal", detail: project ? `${project.code} · ${project.name}` : null });
  }
  for (const m of await ctx.db.query("milestones").collect()) {
    if (m.status === "done" || m.status === "completed") continue;
    const at = place(m.dueDate);
    if (!at) continue;
    const project = m.projectId ? projects.get(m.projectId) : undefined;
    items.push({ id: `milestone:${m._id}`, source: "os", kind: "Milestone", title: m.title, ...at, allDay: true, href: project ? `${base}/projects/${project._id}` : `${base}/projects`, ownerEmail: who(project?.managerId), ownerName: nameOf.get(project?.managerId ?? "") || null, assignees: [], department: project?.departmentId ? depts.get(project.departmentId) ?? null : null, audience: "department", detail: project ? project.name : null });
  }
  for (const m of await ctx.db.query("meetings").collect()) {
    if (!inRange(m.date)) continue;
    const attendees = (m.attendees ?? []).map((a) => emailOf.get(a) || (a.includes("@") ? a.toLowerCase() : "")).filter(Boolean);
    items.push({ id: `meeting:${m._id}`, source: "os", kind: "Meeting", title: m.title, start: m.date, allDay: false, href: `${base}/calendar`, ownerEmail: who(m.createdBy), ownerName: nameOf.get(m.createdBy ?? "") || null, assignees: attendees, department: null, audience: attendees.length ? "leadership" : "everyone", detail: m.agenda ?? null });
  }
  for (const l of await ctx.db.query("leads").collect()) {
    if (l.status !== "open") continue;
    const at = place(l.followUpAt);
    if (!at) continue;
    items.push({ id: `lead:${l._id}`, source: "os", kind: "Follow-up", title: `Follow up: ${l.organisationName}`, ...at, allDay: true, href: `${base}/business-development`, ownerEmail: who(l.ownerId), ownerName: nameOf.get(l.ownerId ?? "") || null, assignees: [], department: "Commercial", audience: "department", detail: l.nextAction ?? l.description ?? null });
  }
  for (const o of await ctx.db.query("opportunities").collect()) {
    if (["won", "lost"].includes(o.stage)) continue;
    const at = place(o.expectedCloseDate);
    if (!at) continue;
    items.push({ id: `opp:${o._id}`, source: "os", kind: "Deal", title: `Expected close: ${o.title}`, ...at, allDay: true, href: `${base}/business-development`, ownerEmail: who(o.ownerId), ownerName: nameOf.get(o.ownerId ?? "") || null, assignees: [], department: "Commercial", audience: "leadership", detail: `${o.stage} · ${o.probability}%` });
  }
  for (const inv of await ctx.db.query("invoices").collect()) {
    if (["paid", "cancelled", "void", "draft"].includes(inv.status)) continue;
    const at = place(inv.dueDate);
    if (!at) continue;
    items.push({ id: `inv:${inv._id}`, source: "os", kind: "Invoice due", title: `Invoice ${inv.number} due (${inv.currency} ${(inv.total - inv.amountPaid).toLocaleString("en-KE")})`, ...at, allDay: true, href: `${base}/finance`, ownerEmail: null, assignees: [], department: "Finance", audience: "leadership", priority: at.overdue ? "high" : "normal", detail: null });
  }
  for (const c of await ctx.db.query("contracts").collect()) {
    if (["terminated", "expired", "cancelled"].includes(c.status)) continue;
    const at = c.expiryDate && inRange(c.expiryDate) ? { start: c.expiryDate, overdue: false } : null;
    if (!at) continue;
    items.push({ id: `contract:${c._id}`, source: "os", kind: "Contract", title: `Contract ends: ${c.title}`, ...at, allDay: true, href: `${base}/contracts`, ownerEmail: who(c.ownerId), ownerName: nameOf.get(c.ownerId ?? "") || null, assignees: [], department: null, audience: "leadership", detail: c.renewalTerms ?? null });
  }
  for (const ci of await ctx.db.query("complianceItems").collect()) {
    if (["done", "complete", "completed"].includes(ci.status)) continue;
    const at = place(ci.dueDate);
    if (!at) continue;
    items.push({ id: `comp:${ci._id}`, source: "os", kind: "Compliance", title: ci.title, ...at, allDay: true, href: `${base}/risk`, ownerEmail: who(ci.ownerId), ownerName: nameOf.get(ci.ownerId ?? "") || null, assignees: [], department: null, audience: "leadership", priority: "high", detail: ci.category });
  }
  for (const a of await ctx.db.query("approvals").collect()) {
    if (a.status !== "pending") continue;
    const at = place(a.dueDate ?? a.createdAt + 2 * DAY);
    if (!at) continue;
    items.push({ id: `approval:${a._id}`, source: "os", kind: "Approval", title: `Approve: ${a.title}`, ...at, allDay: true, href: `${base}/controls`, ownerEmail: who(a.assignedTo), ownerName: nameOf.get(a.assignedTo ?? "") || null, assignees: [], department: null, audience: "leadership", priority: at.overdue ? "high" : "normal", detail: a.policyName ?? a.recordType });
  }
  for (const p of await ctx.db.query("people").collect()) {
    for (const [field, label] of [["startDate", "Starts"], ["endDate", "Leaves"]] as const) {
      const t = p[field];
      if (!inRange(t)) continue;
      items.push({ id: `person:${p._id}:${field}`, source: "os", kind: "People", title: `${label}: ${p.name}`, start: t!, allDay: true, href: `${base}/people`, ownerEmail: (p.email ?? "").toLowerCase() || null, ownerName: p.name, assignees: [], department: p.department ?? null, audience: "leadership", detail: p.roleTitle ?? null });
    }
  }
  return items;
}

const scopeArg = v.optional(v.object({ kind: v.string(), email: v.optional(v.string()), name: v.optional(v.string()) }));

async function directoryMap(ctx: QueryCtx) {
  const depts = await deptNames(ctx);
  const map = new Map<string, CalViewer & { name: string; role: string }>();
  for (const u of await ctx.db.query("users").take(2000)) {
    if (!u.email || u.disabled || roleOf(u) === "pending") continue;
    const cv = await calViewerOfUser(ctx, u, depts);
    map.set(cv.email, { ...cv, name: u.name ?? u.email, role: roleOf(u) });
  }
  for (const p of await ctx.db.query("people").take(3000)) {
    const e = (p.email ?? "").toLowerCase();
    if (!e || map.has(e) || p.status === "ended") continue;
    map.set(e, { email: e, tier: "member", departments: p.department ? [p.department] : [], name: p.name, role: p.roleTitle ?? p.type });
  }
  return map;
}

function toScope(scope: { kind: string; email?: string; name?: string } | undefined, deps: Record<string, string[]>): CalScope {
  if (scope?.kind === "person" && scope.email) return { kind: "person", email: scope.email.toLowerCase(), departments: deps[scope.email.toLowerCase()] ?? [] };
  if (scope?.kind === "department" && scope.name) return { kind: "department", name: scope.name };
  if (scope?.kind === "all") return { kind: "all" };
  return { kind: "me" };
}

function allowed(me: CalViewer, scope: CalScope) {
  if (scope.kind === "person") return mayViewPerson(me, scope.email);
  if (scope.kind === "all" || scope.kind === "department") return me.tier !== "member";
  return true;
}

export const items = query({
  args: { from: v.number(), to: v.number(), scope: scopeArg },
  handler: async (ctx, a) => {
    const viewer = await getViewer(ctx);
    if (!viewer || viewer.role === "pending") return null;
    const user = await ctx.db.get(viewer.userId);
    if (!user) return null;
    const me = await calViewerOfUser(ctx, user);
    const dir = await directoryMap(ctx);
    const scope = toScope(a.scope, Object.fromEntries([...dir.entries()].map(([k, p]) => [k, p.departments])));
    if (!allowed(me, scope)) return [];
    const base = osBase();
    const all = await osItems(ctx, a.from, Math.min(a.to, a.from + 120 * DAY));
    return forScope(all, me, scope).map((i) => ({ ...i, href: base ? i.href.replace(base, "") : i.href, editable: Boolean(i.editable && (i.ownerEmail ?? "") === me.email) }));
  },
});

export const directory = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await getViewer(ctx);
    if (!viewer || viewer.role === "pending") return null;
    const user = await ctx.db.get(viewer.userId);
    if (!user) return null;
    const me = await calViewerOfUser(ctx, user);
    const dir = await directoryMap(ctx);
    const people = me.tier === "member" ? [] : [...dir.values()].map((p) => ({ email: p.email, name: p.name, role: p.role, department: p.departments[0] ?? "", tier: p.tier }));
    const departments = [...new Set([...(await ctx.db.query("departments").take(500)).filter((d) => d.status !== "archived").map((d) => d.name), ...[...dir.values()].flatMap((p) => p.departments)])].sort();
    return { me: { ...me, name: viewer.name }, people: people.sort((x, y) => x.name.localeCompare(y.name)), departments: me.tier === "member" ? me.departments : departments };
  },
});

export const viewerFor = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const u = await ctx.db.get(userId);
    if (!u || u.disabled || roleOf(u) === "pending") return null;
    const dir = await directoryMap(ctx);
    return { viewer: await calViewerOfUser(ctx, u), people: Object.fromEntries([...dir.entries()].map(([k, p]) => [k, p.departments])) };
  },
});

/** The Knowledge Hub's items for the same view, asked over the connection. */
export const remote = action({
  args: { from: v.number(), to: v.number(), scope: scopeArg },
  handler: async (ctx, a): Promise<CalItem[] | null> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const me = await ctx.runQuery(internal.teamCalendar.viewerFor, { userId: userId as Id<"users"> });
    if (!me) return null;
    const answer = (await ctx.runAction(internal.tgc.ask, { to: "hub", type: "calendar", payload: { viewer: me.viewer, scope: a.scope ?? { kind: "me" }, from: a.from, to: Math.min(a.to, a.from + 120 * DAY), departmentsByEmail: me.people } })) as CalItem[] | null;
    return Array.isArray(answer) ? answer : null;
  },
});

/** For the Knowledge Hub: GatherOS items for a person or view, with the asker's visibility applied. */
export async function remoteCalendar(ctx: QueryCtx, a: { viewer: unknown; scope: unknown; from: number; to: number; departmentsByEmail?: unknown }) {
  {
    const asked = a.viewer as CalViewer;
    if (!asked?.email || !["founder", "leadership", "member"].includes(asked.tier)) return [];
    const rank = (t: Tier) => (t === "founder" ? 2 : t === "leadership" ? 1 : 0);
    const dir = await directoryMap(ctx);
    const local = dir.get(asked.email.toLowerCase());
    // A person's rights here are never more than GatherOS gives them.
    const me: CalViewer = local ? { email: local.email, tier: rank(local.tier) < rank(asked.tier) ? local.tier : asked.tier, departments: [...new Set([...local.departments, ...(asked.departments ?? [])])] } : { ...asked, tier: rank(asked.tier) > 1 ? "leadership" : asked.tier };
    const deps = { ...Object.fromEntries([...dir.entries()].map(([k, p]) => [k, p.departments])), ...((a.departmentsByEmail as Record<string, string[]>) ?? {}) };
    const scope = toScope(a.scope as { kind: string }, deps);
    if (!allowed(me, scope)) return [];
    const all = await osItems(ctx, a.from, Math.min(a.to, a.from + 120 * DAY));
    return forScope(all, me, scope).map((i) => ({ ...i, editable: false }));
  }
}

const audience = v.union(v.literal("private"), v.literal("founder"), v.literal("leadership"), v.literal("department"), v.literal("everyone"));

export const create = mutation({
  args: { title: v.string(), notes: v.optional(v.string()), start: v.number(), end: v.optional(v.number()), allDay: v.boolean(), audience, department: v.optional(v.string()), assigneeEmails: v.optional(v.array(v.string())), kind: v.optional(v.string()) },
  handler: async (ctx, a) => {
    const viewer = await getViewer(ctx);
    if (!viewer || viewer.role === "pending") throw new Error("Sign in to add to the calendar.");
    const user = await ctx.db.get(viewer.userId);
    if (!user) throw new Error("Sign in to add to the calendar.");
    const me = await calViewerOfUser(ctx, user);
    const title = a.title.trim();
    if (!title) throw new Error("Give the entry a title.");
    const assignees = me.tier === "member" ? [] : (a.assigneeEmails ?? []).map((e) => e.trim().toLowerCase()).filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)).slice(0, 30);
    return ctx.db.insert("calendarEntries", { title: title.slice(0, 200), notes: a.notes?.trim().slice(0, 2000) || undefined, start: a.start, end: a.end && a.end > a.start ? a.end : undefined, allDay: a.allDay, ownerId: viewer.userId, ownerEmail: me.email, ownerName: viewer.name, audience: a.audience as Audience, department: a.department?.trim() || me.departments[0] || undefined, assigneeEmails: assignees, kind: a.kind?.trim().slice(0, 40) || undefined, createdAt: Date.now() });
  },
});

async function ownEntry(ctx: Parameters<typeof getViewer>[0], id: Id<"calendarEntries">) {
  const viewer = await getViewer(ctx);
  const entry = await ctx.db.get(id);
  if (!viewer || !entry) throw new Error("Entry not found.");
  const email = (viewer.user.email ?? "").toLowerCase();
  if (entry.ownerId !== viewer.userId && viewer.role !== "super_admin" && !entry.assigneeEmails.includes(email)) throw new Error("Only the person who added it can change this entry.");
  return entry;
}

export const update = mutation({
  args: { id: v.id("calendarEntries"), title: v.optional(v.string()), notes: v.optional(v.string()), start: v.optional(v.number()), end: v.optional(v.number()), allDay: v.optional(v.boolean()), audience: v.optional(audience), done: v.optional(v.boolean()) },
  handler: async (ctx, { id, ...patch }) => {
    const entry = await ownEntry(ctx, id);
    await ctx.db.patch(entry._id, Object.fromEntries(Object.entries(patch).filter(([, x]) => x !== undefined)));
  },
});

export const remove = mutation({
  args: { id: v.id("calendarEntries") },
  handler: async (ctx, { id }) => {
    const entry = await ownEntry(ctx, id);
    await ctx.db.delete(entry._id);
  },
});
