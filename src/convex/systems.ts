/**
 * The systems that work with GatherOS, and how records move between them.
 *
 * The connection itself lives in convex/tgc.ts: it signs every message, keeps an outbox and
 * retries. Every system that runs the shared code (Hub, website, People, GATHER GROWTH, Social Studio, Vault)
 * is known by name. This file lets an administrator
 * add another platform we own to the same list, so messages addressed to it are queued and
 * delivered with no code change, and send a full set of our records with `push`.
 */
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import { getViewer } from "./lib/access";
import { APPS, PLATFORMS, PLATFORM_NAME, CONNECTION_URL, platformLabel } from "../lib/systems";
import { emit } from "./tgc";

const OWN_NAMES = ["hub", "website", "people", "growth", "social", "vault"] as const;
type OwnName = (typeof OWN_NAMES)[number];

function selfUrl() {
  return (process.env.CONVEX_SITE_URL || "").replace(/\/+$/, "");
}

async function mainRow(ctx: MutationCtx) {
  const row = await ctx.db
    .query("tgcSettings")
    .withIndex("by_key", (q) => q.eq("key", "main"))
    .first();
  if (row) return row;
  const id = await ctx.db.insert("tgcSettings", { key: "main", peers: [] });
  return (await ctx.db.get(id))!;
}

async function requireAdmin(ctx: MutationCtx) {
  const viewer = await getViewer(ctx);
  if (!viewer || viewer.role !== "super_admin") {
    throw new Error("Only the super administrator can manage the connected platforms.");
  }
}

/** The catalogue and every platform attached right now, with what is waiting to go out. */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await getViewer(ctx);
    if (!viewer) return null;
    const row = await ctx.db
      .query("tgcSettings")
      .withIndex("by_key", (q) => q.eq("key", "main"))
      .first();
    const waiting = await ctx.db
      .query("tgcOutbox")
      .withIndex("by_status_next", (q) => q.eq("status", "pending"))
      .take(200);
    const failed = await ctx.db
      .query("tgcOutbox")
      .withIndex("by_status_next", (q) => q.eq("status", "failed"))
      .take(50);
    return {
      selfUrl: selfUrl(),
      hasKey: Boolean(row?.secret),
      platforms: PLATFORMS,
      apps: APPS,
      peers: (row?.peers ?? []).map((p) => ({
        name: p.name,
        label: platformLabel(p.name),
        url: p.url,
        connectedAt: p.connectedAt ?? null,
        lastSeenAt: p.lastSeenAt ?? null,
        wired: OWN_NAMES.includes(p.name as OwnName),
      })),
      waiting: waiting.length,
      failed: failed.length,
    };
  },
});

/** Attaches another platform we own, by the name it uses for itself. */
export const register = mutation({
  args: { name: v.string(), url: v.string() },
  handler: async (ctx, a) => {
    await requireAdmin(ctx);
    const name = a.name.trim().toLowerCase();
    const url = a.url.trim().replace(/\/+$/, "").replace(/\.convex\.cloud$/, ".convex.site");
    if (!PLATFORM_NAME.test(name)) {
      throw new Error("Use a short name in lower case letters, numbers or a dash, like academy.");
    }
    if (name === "os") throw new Error("That name belongs to GatherOS itself.");
    if (!CONNECTION_URL.test(url)) {
      throw new Error("Use the platform's connection address, like https://name-123.convex.site");
    }
    const row = await mainRow(ctx);
    const peers = [...row.peers];
    const at = peers.findIndex((p) => p.name === name);
    if (at >= 0) peers[at] = { ...peers[at], url };
    else peers.push({ name, url, connectedAt: Date.now() });
    await ctx.db.patch(row._id, { peers });
    return { name, label: platformLabel(name), url };
  },
});

/** Stops GatherOS from sending to a platform. Messages already queued stay in the outbox. */
export const remove = mutation({
  args: { name: v.string() },
  handler: async (ctx, { name }) => {
    await requireAdmin(ctx);
    const row = await mainRow(ctx);
    await ctx.db.patch(row._id, { peers: row.peers.filter((p) => p.name !== name) });
    return row.peers.filter((p) => p.name !== name).length;
  },
});

/**
 * Sends our records to a connected platform now, instead of waiting for the next change.
 * The Knowledge Hub gets every person with an email. The website gets every event that is
 * open to the public. Any other platform gets the list of connected systems. Each message
 * goes through the same signed outbox, so a slow platform only delays delivery.
 */
export const push = mutation({
  args: { name: v.string() },
  handler: async (ctx, { name }) => {
    await requireAdmin(ctx);
    const row = await mainRow(ctx);
    const peer = row.peers.find((p) => p.name === name);
    if (!peer) throw new Error("Connect that platform first.");

    const all = [...row.peers.map((p) => ({ name: p.name, url: p.url })), { name: "os", url: selfUrl() }];
    await emit(ctx, name as OwnName, "peers.updated", { peers: all });

    let people = 0;
    let events = 0;

    if (name === "hub") {
      const rows = await ctx.db.query("people").take(400);
      for (const person of rows) {
        const email = (person.email ?? "").trim().toLowerCase();
        if (!email) continue;
        const ended =
          person.status === "ended" ||
          person.status === "inactive" ||
          (typeof person.endDate === "number" && person.endDate <= Date.now());
        await emit(ctx, "hub", "person.upserted", {
          email,
          name: person.name,
          roleTitle: person.roleTitle ?? "",
          department: person.department ?? "",
          status: ended ? "left" : person.status,
        });
        people++;
      }
    }

    if (name === "website") {
      const rows = await ctx.db.query("events").take(200);
      for (const event of rows) {
        const publishable =
          ["confirmed", "published", "live", "open"].includes(event.status) ||
          ["promotion", "registration", "confirmed"].includes(event.stage);
        if (!publishable) continue;
        const venue = event.venueId ? await ctx.db.get(event.venueId) : null;
        await emit(ctx, "website", "event.upserted", {
          code: event.code,
          title: event.title,
          description: event.description ?? "",
          theme: event.theme ?? "",
          startDate: event.startDate,
          endDate: event.endDate,
          venue: venue?.name ?? "",
          location: venue?.location ?? "",
        });
        events++;
      }
    }

    return { name, label: platformLabel(name), people, events, queued: 1 + people + events };
  },
});
