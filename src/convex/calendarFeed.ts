import { v } from "convex/values";
import { internalQuery, mutation, query } from "./_generated/server";
import { requireViewer } from "./lib/access";
import { logAudit } from "./lib/audit";
import { randomToken } from "./lib/tokens";

export const myFeed = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireViewer(ctx);
    const row = await ctx.db
      .query("calendarFeedTokens")
      .withIndex("by_user", (q) => q.eq("userId", viewer.userId))
      .order("desc")
      .first();
    if (!row || row.revokedAt) return null;
    const base = process.env.CONVEX_SITE_URL ?? process.env.SITE_URL ?? "";
    return {
      token: row.token,
      url: `${base.replace(/\/$/, "")}/calendar/${row.token}.ics`,
      createdAt: row.createdAt,
    };
  },
});

export const createFeed = mutation({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireViewer(ctx);
    const current = await ctx.db
      .query("calendarFeedTokens")
      .withIndex("by_user", (q) => q.eq("userId", viewer.userId))
      .collect();
    for (const row of current) {
      if (!row.revokedAt) await ctx.db.patch(row._id, { revokedAt: Date.now() });
    }
    const token = randomToken(36);
    await ctx.db.insert("calendarFeedTokens", {
      userId: viewer.userId,
      token,
      createdAt: Date.now(),
    });
    await logAudit(ctx, {
      action: "calendar_feed_created",
      entity: "calendarFeedTokens",
      entityId: viewer.userId,
      summary: `${viewer.name} created a private calendar subscription feed.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    const base = process.env.CONVEX_SITE_URL ?? process.env.SITE_URL ?? "";
    return {
      token,
      url: `${base.replace(/\/$/, "")}/calendar/${token}.ics`,
      createdAt: Date.now(),
    };
  },
});

export const revokeFeed = mutation({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireViewer(ctx);
    const rows = await ctx.db
      .query("calendarFeedTokens")
      .withIndex("by_user", (q) => q.eq("userId", viewer.userId))
      .collect();
    for (const row of rows) {
      if (!row.revokedAt) await ctx.db.patch(row._id, { revokedAt: Date.now() });
    }
    await logAudit(ctx, {
      action: "calendar_feed_revoked",
      entity: "calendarFeedTokens",
      entityId: viewer.userId,
      summary: `${viewer.name} revoked their calendar subscription feed.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return true;
  },
});

/**
 * Called by the HTTP feed route. The token is the only credential, and it only
 * exposes entries owned by or assigned to that user.
 */
export const feedForToken = internalQuery({
  args: { token: v.string(), from: v.number(), to: v.number() },
  handler: async (ctx, args) => {
    const feed = await ctx.db
      .query("calendarFeedTokens")
      .withIndex("by_token", (q) => q.eq("token", args.token))
      .first();
    if (!feed || feed.revokedAt) return null;
    const user = await ctx.db.get(feed.userId);
    if (!user || user.disabled) return null;
    const email = user.email?.toLowerCase() ?? "";
    const entries = await ctx.db
      .query("calendarEntries")
      .withIndex("by_start", (q) => q.gte("start", args.from).lte("start", args.to))
      .collect();
    const mine = entries.filter(
      (entry) =>
        entry.ownerEmail.toLowerCase() === email ||
        entry.assigneeEmails.some((value) => value.toLowerCase() === email),
    );
    const tasks = (await ctx.db.query("tasks").collect()).filter(
      (task) =>
        task.assigneeId === feed.userId &&
        task.status !== "done" &&
        task.dueDate !== undefined &&
        task.dueDate >= args.from &&
        task.dueDate <= args.to,
    );
    const events = await ctx.db.query("events").collect();
    const myEvents = events.filter(
      (event) =>
        (event.managerId === feed.userId || event.producerId === feed.userId) &&
        event.startDate <= args.to &&
        event.endDate >= args.from,
    );
    const items = [
      ...mine.map((entry) => ({
        uid: `entry-${entry._id}@gatheros`,
        title: entry.title,
        description: entry.notes ?? "",
        start: entry.start,
        end: entry.end ?? entry.start + 3600_000,
        allDay: entry.allDay,
      })),
      ...tasks.map((task) => ({
        uid: `task-${task._id}@gatheros`,
        title: task.title,
        description: task.description ?? "",
        start: task.dueDate!,
        end: task.dueDate! + 3600_000,
        allDay: true,
      })),
      ...myEvents.map((event) => ({
        uid: `event-${event._id}@gatheros`,
        title: event.title,
        description: event.description ?? "",
        start: event.startDate,
        end: event.endDate,
        allDay: false,
      })),
    ];
    return {
      name: user.name ?? email,
      email,
      items,
    };
  },
});
