/**
 * Department pages, Knowledge Hub side: the Hub documents that belong to a department (its
 * policies, procedures, templates and records) and who in the department still has policies
 * to read and acknowledge. Asked over the connection; falls back to the documents the Hub has
 * announced when the Hub cannot be reached.
 */
import { v } from "convex/values";
import { action, internalQuery } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import { getAuthUserId } from "@convex-dev/auth/server";
import { tierOfRole } from "./teamCalendar";
import { sameDept } from "../lib/calendar";

type HubDoc = { ref: string; title: string; status: string; version: string; category: string; requiresAck: boolean; needsSignature: boolean; reviewDate: string | null; outstanding: string[]; url: string };

export const context = internalQuery({
  args: { userId: v.id("users"), departmentId: v.id("departments") },
  handler: async (ctx, { userId, departmentId }) => {
    const user = await ctx.db.get(userId);
    const dept = await ctx.db.get(departmentId);
    if (!user || user.disabled || !dept) return null;
    const role = (user.gatherRole as string | undefined) ?? (user.role === "admin" ? "super_admin" : "pending");
    const tier = tierOfRole(role);
    const inDept = user.departmentId === departmentId || sameDept(user.department, dept.name);
    if (tier === "member" && !inDept) return null;
    const members = (await ctx.db.query("users").collect()).filter((u) => u.departmentId === departmentId && u.email && !u.disabled);
    const announced = (await ctx.db.query("hubDocuments").collect()).filter((d) => sameDept(d.department, dept.name));
    return { name: dept.name, members: members.map((m) => ({ email: m.email!.toLowerCase(), name: m.name ?? m.email! })), announced };
  },
});

export const documents = action({
  args: { departmentId: v.id("departments") },
  handler: async (ctx, { departmentId }): Promise<{ connected: boolean; department: string; members: { email: string; name: string }[]; documents: HubDoc[] } | null> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const c = await ctx.runQuery(internal.departmentHub.context, { userId: userId as Id<"users">, departmentId });
    if (!c) return null;
    const answer = (await ctx.runAction(internal.tgc.ask, { to: "hub", type: "department.documents", payload: { department: c.name, emails: c.members.map((m) => m.email) } })) as HubDoc[] | null;
    if (Array.isArray(answer)) return { connected: true, department: c.name, members: c.members, documents: answer };
    return {
      connected: false,
      department: c.name,
      members: c.members,
      documents: c.announced.map((d) => ({ ref: d.ref, title: d.title, status: "published", version: d.version ?? "", category: d.category ?? "", requiresAck: d.requiresAck, needsSignature: false, reviewDate: null, outstanding: [], url: d.url })),
    };
  },
});
