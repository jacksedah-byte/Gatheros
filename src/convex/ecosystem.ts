/**
 * The ecosystem feed: one line per notable action reported by the connected systems
 * (Social Studio, the IP & Systems Vault, GATHER GROWTH, the People system…), newest first.
 */
import { v } from "convex/values";
import { query } from "./_generated/server";
import { getViewer } from "./lib/access";
import { systemLabel } from "./tgc";

/** Roles that see activity from across the company. */
const LEADERS = ["super_admin", "executive", "ops_manager", "marketing_manager"];

export const feed = query({
  args: { system: v.optional(v.string()), limit: v.optional(v.number()) },
  handler: async (ctx, { system, limit }) => {
    const viewer = await getViewer(ctx);
    if (!viewer) return null;
    if (!LEADERS.includes(viewer.role)) return null;
    const take = Math.min(Math.max(limit ?? 60, 1), 200);
    const rows = system
      ? await ctx.db.query("ecosystemFeed").withIndex("by_system", (q) => q.eq("system", system)).order("desc").take(take)
      : await ctx.db.query("ecosystemFeed").withIndex("by_received").order("desc").take(take);
    return rows.map((r) => ({ ...r, label: systemLabel(r.system) }));
  },
});
