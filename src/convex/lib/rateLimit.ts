import { ConvexError } from "convex/values";
import type { MutationCtx } from "../_generated/server";
import { rateLimitWindow } from "./operations";

export async function consumeRateLimit(
  ctx: MutationCtx,
  args: {
    key: string;
    limit: number;
    windowMs: number;
    message?: string;
  },
) {
  const now = Date.now();
  const windowStart = rateLimitWindow(now, args.windowMs);
  const existing = await ctx.db
    .query("rateLimits")
    .withIndex("by_key_window", (q) =>
      q.eq("key", args.key).eq("windowStart", windowStart),
    )
    .first();

  if (existing && existing.count >= args.limit) {
    throw new ConvexError(
      args.message ?? "Too many requests. Wait a moment and try again.",
    );
  }

  if (existing) {
    await ctx.db.patch(existing._id, {
      count: existing.count + 1,
      updatedAt: now,
    });
    return {
      remaining: Math.max(0, args.limit - existing.count - 1),
      resetAt: windowStart + args.windowMs,
    };
  }

  await ctx.db.insert("rateLimits", {
    key: args.key,
    windowStart,
    count: 1,
    updatedAt: now,
  });
  return {
    remaining: Math.max(0, args.limit - 1),
    resetAt: windowStart + args.windowMs,
  };
}
