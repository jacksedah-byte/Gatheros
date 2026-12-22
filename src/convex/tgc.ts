/**
 * The connection between The Gathering & Co.'s systems: GatherOS, the Knowledge Hub and the
 * website. The same file runs in all three (only SELF differs).
 *
 * - One shared connection key, generated here and pasted into the other systems' settings.
 * - Every message is signed with the key (HMAC-SHA256 over time and body) and rejected if the
 *   signature is wrong or the message is more than ten minutes old.
 * - Messages go through an outbox: kept, retried with back-off until delivered, and logged.
 * - Received messages are recorded once by id, so a retried message is never applied twice.
 */
import { v } from "convex/values";
import { httpAction, internalAction, internalMutation, internalQuery, mutation, query, action } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { getViewer } from "./lib/access";
import { getAuthUserId } from "@convex-dev/auth/server";

export const SELF = "os" as const;
/** Any system connected with the shared key has a short name, for example "os" or "website". */
export type SystemName = string;
export const SYSTEM_LABEL: Record<string, string> = {
  hub: "Knowledge Hub",
  os: "GatherOS",
  website: "Website",
  people: "People & Organisation",
  growth: "GATHER GROWTH",
  social: "Social Studio",
  vault: "IP & Systems Vault",
  brand: "Brand & Marketing OS",
  finance: "Finance & Accounting",
  crm: "Partnerships & CRM",
  portal: "Client & partner portal",
};
/** The display name of a connected system; a new system is shown by its own name. */
export function systemLabel(name: string) {
  return SYSTEM_LABEL[name] ?? name.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
const PEER_NAME = /^[a-z][a-z0-9-]{1,23}$/;
const MAX_SKEW = 10 * 60_000;
const BACKOFF = [60_000, 5 * 60_000, 30 * 60_000, 2 * 3600_000, 6 * 3600_000, 12 * 3600_000, 24 * 3600_000];

/* ---------------- signing ---------------- */

function hex(buf: ArrayBuffer) {
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}
async function sign(secret: string, text: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text)));
}
function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
function selfUrl() {
  return (process.env.CONVEX_SITE_URL || "").replace(/\/+$/, "");
}
function newSecret() {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return `tgc_${Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")}`;
}
function newId() {
  const b = new Uint8Array(12);
  crypto.getRandomValues(b);
  return `${SELF}_${Date.now().toString(36)}_${Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")}`;
}

/** Sends a signed request to another system and returns its JSON answer. */
async function signedPost(secret: string, url: string, path: string, body: unknown) {
  const text = JSON.stringify(body);
  const time = String(Date.now());
  const res = await fetch(`${url}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-TGC-From": SELF, "X-TGC-Time": time, "X-TGC-Signature": await sign(secret, `${time}.${text}`) },
    body: text,
  });
  const answer = await res.text();
  if (!res.ok) throw new Error(`${res.status} ${answer.slice(0, 160)}`);
  return answer ? JSON.parse(answer) : null;
}

/* ---------------- settings ---------------- */

export const settings = internalQuery({
  args: {},
  handler: async (ctx) => ctx.db.query("tgcSettings").withIndex("by_key", (q) => q.eq("key", "main")).first(),
});

async function settingsRow(ctx: MutationCtx) {
  const row = await ctx.db.query("tgcSettings").withIndex("by_key", (q) => q.eq("key", "main")).first();
  if (row) return row;
  const id = await ctx.db.insert("tgcSettings", { key: "main", peers: [] });
  return (await ctx.db.get(id))!;
}

export const savePeers = internalMutation({
  args: { peers: v.array(v.object({ name: v.string(), url: v.string() })) },
  handler: async (ctx, { peers }) => {
    const row = await settingsRow(ctx);
    const next = [...row.peers];
    for (const p of peers) {
      if (p.name === SELF || !/^https:\/\//.test(p.url)) continue;
      const i = next.findIndex((x) => x.name === p.name);
      if (i >= 0) next[i] = { ...next[i], url: p.url, connectedAt: next[i].connectedAt ?? Date.now() };
      else next.push({ name: p.name, url: p.url, connectedAt: Date.now() });
    }
    await ctx.db.patch(row._id, { peers: next });
    return next;
  },
});

/* ---------------- outbox ---------------- */

/**
 * Queues a message for another system. Use inside any mutation; delivery happens after the
 * mutation commits and is retried until it succeeds.
 */
export async function emit(ctx: MutationCtx, to: SystemName | SystemName[], type: string, payload: unknown) {
  const targets = (Array.isArray(to) ? to : [to]).filter((t) => t !== SELF);
  for (const target of targets) {
    const id = await ctx.db.insert("tgcOutbox", { msgId: newId(), to: target, type, payload, status: "pending", attempts: 0, nextAt: Date.now(), createdAt: Date.now() });
    await ctx.scheduler.runAfter(0, internal.tgc.deliver, { id });
  }
}

export const outboxItem = internalQuery({
  args: { id: v.id("tgcOutbox") },
  handler: async (ctx, { id }) => {
    const msg = await ctx.db.get(id);
    const s = await ctx.db.query("tgcSettings").withIndex("by_key", (q) => q.eq("key", "main")).first();
    return msg ? { msg, secret: s?.secret ?? null, peer: s?.peers.find((p) => p.name === msg.to) ?? null } : null;
  },
});

export const markDelivery = internalMutation({
  args: { id: v.id("tgcOutbox"), error: v.optional(v.string()) },
  handler: async (ctx, { id, error }) => {
    const msg = await ctx.db.get(id);
    if (!msg) return;
    if (!error) {
      await ctx.db.patch(id, { status: "sent", sentAt: Date.now(), lastError: undefined, attempts: msg.attempts + 1 });
      return;
    }
    const attempts = msg.attempts + 1;
    const gaveUp = attempts > BACKOFF.length;
    await ctx.db.patch(id, { attempts, lastError: error.slice(0, 300), status: gaveUp ? "failed" : "pending", nextAt: Date.now() + (BACKOFF[attempts - 1] ?? BACKOFF[BACKOFF.length - 1]) });
  },
});

export const deliver = internalAction({
  args: { id: v.id("tgcOutbox") },
  handler: async (ctx, { id }) => {
    const data = await ctx.runQuery(internal.tgc.outboxItem, { id });
    if (!data || data.msg.status === "sent") return;
    if (!data.secret || !data.peer) {
      await ctx.runMutation(internal.tgc.markDelivery, { id, error: `Not connected to ${systemLabel(data.msg.to)} yet` });
      return;
    }
    try {
      await signedPost(data.secret, data.peer.url, "/tgc/inbox", { id: data.msg.msgId, type: data.msg.type, payload: data.msg.payload });
      await ctx.runMutation(internal.tgc.markDelivery, { id });
    } catch (e) {
      await ctx.runMutation(internal.tgc.markDelivery, { id, error: e instanceof Error ? e.message : "Delivery failed" });
    }
  },
});

/** Every few minutes: send anything that is due for another try. */
export const retryDue = internalMutation({
  args: {},
  handler: async (ctx) => {
    const due = await ctx.db.query("tgcOutbox").withIndex("by_status_next", (q) => q.eq("status", "pending").lte("nextAt", Date.now())).take(50);
    for (const [i, m] of due.entries()) await ctx.scheduler.runAfter(i * 500, internal.tgc.deliver, { id: m._id });
  },
});

/* ---------------- receiving ---------------- */

async function verify(request: Request, secret: string | undefined) {
  const from = request.headers.get("X-TGC-From") ?? "";
  const time = Number(request.headers.get("X-TGC-Time") ?? 0);
  const signature = request.headers.get("X-TGC-Signature") ?? "";
  const text = await request.text();
  if (!secret) return { ok: false as const, status: 503, error: "This system has no connection key yet." };
  if (!PEER_NAME.test(from) || from === SELF) return { ok: false as const, status: 400, error: "Unknown sender." };
  if (!time || Math.abs(Date.now() - time) > MAX_SKEW) return { ok: false as const, status: 401, error: "Message too old." };
  if (!same(signature, await sign(secret, `${time}.${text}`))) return { ok: false as const, status: 401, error: "Bad signature." };
  return { ok: true as const, from: from as SystemName, body: JSON.parse(text || "{}") as Record<string, unknown> };
}

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

export const accept = internalMutation({
  args: { msgId: v.string(), from: v.string(), type: v.string() },
  handler: async (ctx, a) => {
    const seen = await ctx.db.query("tgcInbox").withIndex("by_msg", (q) => q.eq("msgId", a.msgId)).first();
    if (seen) return false;
    await ctx.db.insert("tgcInbox", { msgId: a.msgId, from: a.from, type: a.type, receivedAt: Date.now(), status: "done" });
    const s = await ctx.db.query("tgcSettings").withIndex("by_key", (q) => q.eq("key", "main")).first();
    if (s) await ctx.db.patch(s._id, { peers: s.peers.map((p) => (p.name === a.from ? { ...p, lastSeenAt: Date.now() } : p)) });
    return true;
  },
});

export const inboxFailed = internalMutation({
  args: { msgId: v.string(), error: v.string() },
  handler: async (ctx, a) => {
    const row = await ctx.db.query("tgcInbox").withIndex("by_msg", (q) => q.eq("msgId", a.msgId)).first();
    if (row) await ctx.db.patch(row._id, { status: "failed", error: a.error.slice(0, 300) });
  },
});

export const inboxHttp = httpAction(async (ctx, request) => {
  const s = await ctx.runQuery(internal.tgc.settings, {});
  const r = await verify(request, s?.secret);
  if (!r.ok) return json(r.status, { error: r.error });
  const msgId = String(r.body.id ?? "");
  const type = String(r.body.type ?? "");
  if (!msgId || !type) return json(400, { error: "Missing id or type." });
  const fresh = await ctx.runMutation(internal.tgc.accept, { msgId, from: r.from, type });
  if (!fresh) return json(200, { ok: true, duplicate: true });
  try {
    if (type === "peers.updated") await ctx.runMutation(internal.tgc.savePeers, { peers: (r.body.payload as { peers: { name: string; url: string }[] }).peers ?? [] });
    else await ctx.runMutation(internal.tgcHandlers.handle, { from: r.from, type, payload: r.body.payload ?? null });
  } catch (e) {
    await ctx.runMutation(internal.tgc.inboxFailed, { msgId, error: e instanceof Error ? e.message : "Failed" });
    return json(500, { error: "Could not apply the message." });
  }
  return json(200, { ok: true });
});

export const queryHttp = httpAction(async (ctx, request) => {
  const s = await ctx.runQuery(internal.tgc.settings, {});
  const r = await verify(request, s?.secret);
  if (!r.ok) return json(r.status, { error: r.error });
  const answer = await ctx.runQuery(internal.tgcHandlers.answer, { from: r.from, type: String(r.body.type ?? ""), payload: r.body.payload ?? null });
  return json(200, answer ?? null);
});

/** Another system introduces itself (signed with the shared key); we reply with what we know. */
export const helloHttp = httpAction(async (ctx, request) => {
  const s = await ctx.runQuery(internal.tgc.settings, {});
  const r = await verify(request, s?.secret);
  if (!r.ok) return json(r.status, { error: r.error });
  const url = String((r.body as { url?: string }).url ?? "");
  const peers = await ctx.runMutation(internal.tgc.savePeers, { peers: [{ name: r.from, url }] });
  await ctx.runMutation(internal.tgc.broadcastPeers, {});
  return json(200, { name: SELF, url: selfUrl(), peers: [...peers.map((p) => ({ name: p.name, url: p.url })), { name: SELF, url: selfUrl() }] });
});

export const broadcastPeers = internalMutation({
  args: {},
  handler: async (ctx) => {
    const s = await settingsRow(ctx);
    const all = [...s.peers.map((p) => ({ name: p.name, url: p.url })), { name: SELF, url: selfUrl() }];
    for (const p of s.peers) await emit(ctx, p.name as SystemName, "peers.updated", { peers: all });
  },
});

/** Asks another system a question (for example, a person's calendar) and returns its answer. */
export const ask = internalAction({
  args: { to: v.string(), type: v.string(), payload: v.any() },
  handler: async (ctx, a): Promise<unknown> => {
    const s = await ctx.runQuery(internal.tgc.settings, {});
    const peer = s?.peers.find((p) => p.name === a.to);
    if (!s?.secret || !peer) return null;
    try {
      return await signedPost(s.secret, peer.url, "/tgc/query", { type: a.type, payload: a.payload });
    } catch {
      return null;
    }
  },
});

/* ---------------- administration ---------------- */

const ADMIN_ROLES = ["super_admin"];

export const status = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await getViewer(ctx);
    if (!viewer || !ADMIN_ROLES.includes(viewer.role)) return null;
    const s = await ctx.db.query("tgcSettings").withIndex("by_key", (q) => q.eq("key", "main")).first();
    const recentOut = await ctx.db.query("tgcOutbox").order("desc").take(40);
    const recentIn = await ctx.db.query("tgcInbox").order("desc").take(40);
    const failing = await ctx.db.query("tgcOutbox").withIndex("by_status_next", (q) => q.eq("status", "failed")).take(50);
    const waiting = await ctx.db.query("tgcOutbox").withIndex("by_status_next", (q) => q.eq("status", "pending")).take(200);
    return {
      self: SELF,
      selfUrl: selfUrl(),
      hasKey: Boolean(s?.secret),
      peers: (s?.peers ?? []).map((p) => ({ name: p.name, label: systemLabel(p.name), url: p.url, connectedAt: p.connectedAt ?? null, lastSeenAt: p.lastSeenAt ?? null })),
      waiting: waiting.length,
      failed: failing.length,
      outbox: recentOut.map((m) => ({ id: m._id, to: m.to, type: m.type, status: m.status, attempts: m.attempts, lastError: m.lastError ?? null, createdAt: m.createdAt, sentAt: m.sentAt ?? null })),
      inbox: recentIn.map((m) => ({ id: m._id, from: m.from, type: m.type, status: m.status, error: m.error ?? null, receivedAt: m.receivedAt })),
    };
  },
});

/** Shows the key to an administrator so it can be pasted into the other systems. */
export const revealKey = mutation({
  args: { create: v.optional(v.boolean()) },
  handler: async (ctx, { create }) => {
    const viewer = await getViewer(ctx);
    if (!viewer || !ADMIN_ROLES.includes(viewer.role)) throw new Error("Only administrators can manage connections.");
    const row = await settingsRow(ctx);
    if (row.secret) return row.secret;
    if (!create) return null;
    const secret = newSecret();
    await ctx.db.patch(row._id, { secret });
    return secret;
  },
});

export const setKey = internalMutation({
  args: { secret: v.string() },
  handler: async (ctx, { secret }) => {
    const row = await settingsRow(ctx);
    await ctx.db.patch(row._id, { secret });
  },
});

export const adminCheck = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const user = await ctx.db.get(userId);
    return Boolean(user && !user.disabled && (user.gatherRole === "super_admin" || (!user.gatherRole && user.role === "admin")));
  },
});

/** Connects to another system: saves the key (if given) and introduces ourselves to it. */
export const connect = action({
  args: { url: v.string(), key: v.optional(v.string()) },
  handler: async (ctx, a): Promise<{ connected: string[] }> => {
    const userId = await getAuthUserId(ctx);
    if (!userId || !(await ctx.runQuery(internal.tgc.adminCheck, { userId: userId as Id<"users"> }))) throw new Error("Only administrators can manage connections.");
    const url = a.url.trim().replace(/\/+$/, "").replace(/\.convex\.cloud$/, ".convex.site");
    // Any system on the network can be connected by its https address (Convex, Cloudflare, or any host).
    if (!/^https:\/\/[a-z0-9.-]+(:\d+)?(\/[a-z0-9._~\/-]*)?$/i.test(url)) throw new Error("Use the connection address shown in the other system's settings, starting with https://");
    if (a.key) {
      if (!/^tgc_[a-f0-9]{64}$/.test(a.key.trim())) throw new Error("That doesn't look like a connection key.");
      await ctx.runMutation(internal.tgc.setKey, { secret: a.key.trim() });
    }
    const s = await ctx.runQuery(internal.tgc.settings, {});
    if (!s?.secret) throw new Error("Paste the connection key first.");
    const reply = (await signedPost(s.secret, url, "/tgc/hello", { url: selfUrl() })) as { name: string; url: string; peers: { name: string; url: string }[] };
    const known = await ctx.runMutation(internal.tgc.savePeers, { peers: [{ name: reply.name, url }, ...(reply.peers ?? [])] });
    // Introduce ourselves to any other system we just learned about.
    for (const p of known) {
      if (p.url === url) continue;
      try {
        await signedPost(s.secret, p.url, "/tgc/hello", { url: selfUrl() });
      } catch {
        /* it will learn about us through peers.updated */
      }
    }
    return { connected: known.map((p) => p.name) };
  },
});

export const retryFailed = mutation({
  args: {},
  handler: async (ctx) => {
    const viewer = await getViewer(ctx);
    if (!viewer || !ADMIN_ROLES.includes(viewer.role)) throw new Error("Only administrators can manage connections.");
    const failed = await ctx.db.query("tgcOutbox").withIndex("by_status_next", (q) => q.eq("status", "failed")).take(100);
    for (const [i, m] of failed.entries()) {
      await ctx.db.patch(m._id, { status: "pending", attempts: 0, nextAt: Date.now() });
      await ctx.scheduler.runAfter(i * 300, internal.tgc.deliver, { id: m._id });
    }
    return failed.length;
  },
});
