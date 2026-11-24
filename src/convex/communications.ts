import { ConvexError, v } from "convex/values";
import {
  internalMutation,
  internalQuery,
  mutation,
  query,
} from "./_generated/server";
import {
  requireAccess,
  requireAdmin,
  requireMfa,
  requireViewer,
} from "./lib/access";
import { logAudit } from "./lib/audit";

const CHANNELS = ["email", "sms", "whatsapp"] as const;

export const myPreferences = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireViewer(ctx);
    const preference = await ctx.db
      .query("communicationPreferences")
      .withIndex("by_user", (q) => q.eq("userId", viewer.userId))
      .first();
    return (
      preference ?? {
        email: true,
        sms: false,
        whatsapp: false,
        highPriorityOnly: true,
        inApp: true,
        dailyDigest: false,
      }
    );
  },
});

export const updatePreferences = mutation({
  args: {
    email: v.boolean(),
    sms: v.boolean(),
    whatsapp: v.boolean(),
    highPriorityOnly: v.boolean(),
    inApp: v.optional(v.boolean()),
    dailyDigest: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const viewer = await requireViewer(ctx);
    const existing = await ctx.db
      .query("communicationPreferences")
      .withIndex("by_user", (q) => q.eq("userId", viewer.userId))
      .first();
    const value = {
      ...args,
      inApp: args.inApp ?? existing?.inApp ?? true,
      dailyDigest: args.dailyDigest ?? existing?.dailyDigest ?? false,
      updatedAt: Date.now(),
    };
    if (existing) await ctx.db.patch(existing._id, value);
    else
      await ctx.db.insert("communicationPreferences", {
        userId: viewer.userId,
        ...value,
      });
    await logAudit(ctx, {
      action: "communication_preferences",
      entity: "users",
      entityId: viewer.userId,
      summary: `${viewer.name} updated their notification delivery preferences.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return true;
  },
});

export const adminData = query({
  args: {},
  handler: async (ctx) => {
    await requireAccess(ctx, "admin", "read");
    const [templates, outbox, users, preferences] = await Promise.all([
      ctx.db.query("communicationTemplates").collect(),
      ctx.db.query("outboxMessages").order("desc").take(80),
      ctx.db.query("users").collect(),
      ctx.db.query("communicationPreferences").collect(),
    ]);
    return {
      templates,
      outbox,
      users: users.map((user) => ({
        _id: user._id,
        name: user.name ?? user.email ?? "Team member",
        email: user.email ?? null,
        phone: (user as { phone?: string }).phone ?? null,
        disabled: Boolean((user as { disabled?: string }).disabled),
        preference: preferences.find((row) => row.userId === user._id) ?? null,
      })),
      channels: CHANNELS,
    };
  },
});

export const saveTemplate = mutation({
  args: {
    id: v.optional(v.id("communicationTemplates")),
    name: v.string(),
    key: v.string(),
    channel: v.string(),
    subject: v.optional(v.string()),
    body: v.string(),
    active: v.boolean(),
  },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    const name = args.name.trim();
    const key = args.key
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, "_");
    if (!name || !key)
      throw new ConvexError("Template name and key are required.");
    if (!CHANNELS.includes(args.channel as (typeof CHANNELS)[number])) {
      throw new ConvexError("Unknown communication channel.");
    }
    if (!args.body.trim()) throw new ConvexError("Template body is required.");
    const now = Date.now();
    if (args.id) {
      const existing = await ctx.db.get(args.id);
      if (!existing) throw new ConvexError("Template not found.");
      await ctx.db.patch(args.id, {
        name,
        key,
        channel: args.channel,
        subject: args.subject,
        body: args.body,
        active: args.active,
        updatedAt: now,
      });
      await logAudit(ctx, {
        action: "communication_template_updated",
        entity: "communicationTemplates",
        entityId: args.id,
        summary: `Updated communication template "${name}".`,
        userId: viewer.userId,
        name: viewer.name,
      });
      return args.id;
    }
    const id = await ctx.db.insert("communicationTemplates", {
      name,
      key,
      channel: args.channel,
      subject: args.subject,
      body: args.body,
      active: args.active,
      createdAt: now,
      updatedAt: now,
      createdBy: viewer.userId,
    });
    await logAudit(ctx, {
      action: "communication_template_created",
      entity: "communicationTemplates",
      entityId: id,
      summary: `Created communication template "${name}".`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return id;
  },
});

export const toggleTemplate = mutation({
  args: { id: v.id("communicationTemplates") },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    const template = await ctx.db.get(args.id);
    if (!template) throw new ConvexError("Template not found.");
    await ctx.db.patch(args.id, {
      active: !template.active,
      updatedAt: Date.now(),
    });
    return !template.active;
  },
});

export const queueMessage = mutation({
  args: {
    channel: v.string(),
    to: v.string(),
    subject: v.optional(v.string()),
    body: v.string(),
    userId: v.optional(v.id("users")),
  },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    if (!CHANNELS.includes(args.channel as (typeof CHANNELS)[number])) {
      throw new ConvexError("Select a supported channel.");
    }
    if (!args.to.trim() || !args.body.trim()) {
      throw new ConvexError("Recipient and message body are required.");
    }
    const id = await ctx.db.insert("outboxMessages", {
      channel: args.channel,
      to: args.to.trim(),
      subject: args.subject?.trim() || undefined,
      body: args.body.trim(),
      status: "queued",
      userId: args.userId,
      attempts: 0,
      createdAt: Date.now(),
      createdBy: viewer.userId,
    });
    await logAudit(ctx, {
      action: "communication_queued",
      entity: "outboxMessages",
      entityId: id,
      summary: `Queued ${args.channel} message to ${args.to}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return id;
  },
});

export const retryMessage = mutation({
  args: { id: v.id("outboxMessages") },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    const message = await ctx.db.get(args.id);
    if (!message) throw new ConvexError("Message not found.");
    if (message.status === "sent")
      throw new ConvexError("This message was already sent.");
    await ctx.db.patch(args.id, {
      status: "queued",
      error: undefined,
      attempts: 0,
    });
    return true;
  },
});

export const queuedMessages = internalQuery({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const queued = await ctx.db
      .query("outboxMessages")
      .withIndex("by_status", (q) => q.eq("status", "queued"))
      .take(Math.min(args.limit ?? 20, 50));
    return queued;
  },
});

export const markSending = internalMutation({
  args: { id: v.id("outboxMessages") },
  handler: async (ctx, args) => {
    const message = await ctx.db.get(args.id);
    if (!message) return;
    await ctx.db.patch(args.id, {
      status: "sending",
      attempts: message.attempts + 1,
    });
  },
});

export const markSent = internalMutation({
  args: {
    id: v.id("outboxMessages"),
    provider: v.string(),
    providerMessageId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, {
      status: "sent",
      provider: args.provider,
      providerMessageId: args.providerMessageId,
      sentAt: Date.now(),
      error: undefined,
    });
  },
});

export const markFailed = internalMutation({
  args: { id: v.id("outboxMessages"), status: v.string(), error: v.string() },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, {
      status: args.status,
      error: args.error,
      provider: undefined,
    });
  },
});
