/**
 * What GatherOS tells the Knowledge Hub and the website when records change. Called from
 * records.create and records.update; delivery is through the outbox in tgc.ts.
 */
import type { MutationCtx } from "./_generated/server";
import { emit } from "./tgc";
import { tierOfRole } from "./teamCalendar";

type Row = Record<string, unknown>;
const str = (x: unknown) => (typeof x === "string" ? x : "");

function base() {
  return (process.env.SITE_URL || "").replace(/\/+$/, "");
}

export async function afterRecordWrite(ctx: MutationCtx, table: string, id: string, before: Row | null, after: Row) {
  const now = Date.now();
  const link = (path: string) => `${base()}${path}`;
  if (table === "people") {
    const email = str(after.email).toLowerCase();
    if (!email) return;
    const user = (await ctx.db.query("users").withIndex("email", (q) => q.eq("email", email)).first()) ?? null;
    const status = str(after.status);
    const ended = status === "ended" || status === "inactive" || (typeof after.endDate === "number" && after.endDate <= now);
    const wasEnded = before ? str(before.status) === "ended" || str(before.status) === "inactive" : false;
    await emit(ctx, "hub", "person.upserted", { email, name: str(after.name), roleTitle: str(after.roleTitle), department: str(after.department), status: ended ? "left" : status || "active", tier: tierOfRole(user?.gatherRole as string | undefined) });
    if (ended && !wasEnded) await emit(ctx, "hub", "person.left", { email, name: str(after.name), department: str(after.department), leftOn: now });
    if (before && str(before.status) === "applicant" && !ended && status !== "applicant") await emit(ctx, "hub", "person.accepted", { email, name: str(after.name), roleTitle: str(after.roleTitle) });
    return;
  }
  if (table === "opportunities" && after.stage === "won" && before?.stage !== "won") {
    const org = typeof after.organisationId === "string" ? ((await ctx.db.get(after.organisationId as never)) as Row | null) : null;
    const lead = typeof after.leadId === "string" ? ((await ctx.db.get(after.leadId as never)) as Row | null) : null;
    await emit(ctx, "hub", "deal.won", { title: str(after.title), client: str(org?.name) || str(lead?.organisationName) || str(after.title), contactName: str(lead?.contactName), contactEmail: str(lead?.email), value: after.value ?? null, currency: str(after.currency) || "KES", url: link("/business-development") });
    return;
  }
  if (table === "projects" && !before) {
    const manager = typeof after.managerId === "string" ? ((await ctx.db.get(after.managerId as never)) as Row | null) : null;
    await emit(ctx, "hub", "project.created", { id, name: str(after.name), type: str(after.category), description: str(after.description), lead: str(manager?.name), start: after.startDate ?? null, end: after.endDate ?? null, url: link(`/projects/${id}`) });
    return;
  }
  if (table === "projects" && after.status === "completed" && before?.status !== "completed") {
    await emit(ctx, "website", "case-study.draft", { name: str(after.name), summary: str(after.description), objectives: str(after.objectives), completedAt: now });
    return;
  }
  if (table === "suppliers" && !before) {
    await emit(ctx, "hub", "supplier.created", { name: str(after.name), contactEmail: str(after.email), url: link("/suppliers") });
    return;
  }
  if (table === "events") {
    const publishable = ["confirmed", "published", "live", "open"].includes(str(after.status)) || ["promotion", "registration", "confirmed"].includes(str(after.stage));
    if (!publishable) return;
    const venue = typeof after.venueId === "string" ? ((await ctx.db.get(after.venueId as never)) as Row | null) : null;
    await emit(ctx, "website", "event.upserted", { code: str(after.code), title: str(after.title), description: str(after.description), theme: str(after.theme), startDate: after.startDate, endDate: after.endDate, venue: str(venue?.name), location: str(venue?.city) || str(venue?.address) });
  }
}
