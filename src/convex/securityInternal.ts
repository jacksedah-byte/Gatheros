import { v } from "convex/values";
import { internalMutation, internalQuery, query } from "./_generated/server";
import { getAuthSessionId } from "@convex-dev/auth/server";
import { ACCOUNT_WIDE, requireViewer } from "./lib/access";
import { consumeRateLimit } from "./lib/rateLimit";

export const getFactor = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("mfaFactors")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .first();
  },
});

export const getUser = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => await ctx.db.get(args.userId),
});

export const saveFactor = internalMutation({
  args: { userId: v.id("users"), secret: v.string() },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("mfaFactors")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .first();
    if (existing) {
      await ctx.db.patch(existing._id, {
        secret: args.secret,
        confirmedAt: undefined,
      });
      return existing._id;
    }
    return await ctx.db.insert("mfaFactors", {
      userId: args.userId,
      secret: args.secret,
      createdAt: Date.now(),
    });
  },
});

export const markFactorConfirmed = internalMutation({
  args: { factorId: v.id("mfaFactors"), counter: v.number() },
  handler: async (ctx, args) => {
    const factor = await ctx.db.get(args.factorId);
    if (!factor) return;
    await ctx.db.patch(args.factorId, {
      confirmedAt: factor.confirmedAt ?? Date.now(),
      lastUsedAt: Date.now(),
      lastCounter: args.counter,
    });
  },
});

export const countAttempt = internalMutation({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    await consumeRateLimit(ctx, {
      key: `mfa:${args.userId}`,
      limit: 5,
      windowMs: 5 * 60_000,
      message:
        "Too many authenticator attempts. Wait five minutes and try again.",
    });
  },
});

export const createSession = internalMutation({
  args: { userId: v.id("users"), token: v.string() },
  handler: async (ctx, args) => {
    await ctx.db.insert("mfaSessions", {
      userId: args.userId,
      token: args.token,
      expiresAt: Date.now() + 30 * 60_000,
      createdAt: Date.now(),
    });
  },
});

export const status = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireViewer(ctx);
    const factor = await ctx.db
      .query("mfaFactors")
      .withIndex("by_user", (q) => q.eq("userId", viewer.userId))
      .first();
    const sessions = await ctx.db
      .query("mfaSessions")
      .withIndex("by_user", (q) => q.eq("userId", viewer.userId))
      .collect();
    const current = (await getAuthSessionId(ctx)) ?? ACCOUNT_WIDE;
    const mine = sessions.filter((session) => session.token === current);
    const policy = await ctx.db
      .query("settings")
      .withIndex("by_key", (q) => q.eq("key", "security_policy"))
      .first();
    return {
      enrolled: Boolean(factor?.confirmedAt),
      activeSession: mine.some((session) => session.expiresAt > Date.now()),
      sessionExpiresAt: mine.reduce(
        (max, session) => Math.max(max, session.expiresAt),
        0,
      ),
      requireMfaForPrivileged: Boolean(
        (policy?.value as { requireMfaForPrivileged?: boolean } | undefined)
          ?.requireMfaForPrivileged,
      ),
    };
  },
});
