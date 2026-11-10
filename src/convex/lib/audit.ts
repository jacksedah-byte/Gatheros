import type { MutationCtx } from "../_generated/server";

type Actor = { userId?: string; name?: string };

export async function logActivity(
  ctx: MutationCtx,
  args: {
    recordType: string;
    recordId: string;
    type: string;
    summary: string;
    metadata?: string;
  } & Actor,
) {
  await ctx.db.insert("activities", {
    recordType: args.recordType,
    recordId: args.recordId,
    type: args.type,
    summary: args.summary,
    actorId: args.userId as never,
    actorName: args.name,
    metadata: args.metadata,
    createdAt: Date.now(),
  });
}

export async function logAudit(
  ctx: MutationCtx,
  args: {
    action: string;
    entity: string;
    entityId?: string;
    summary: string;
  } & Actor,
) {
  await ctx.db.insert("auditLogs", {
    actorId: args.userId as never,
    actorName: args.name ?? "System",
    action: args.action,
    entity: args.entity,
    entityId: args.entityId,
    summary: args.summary,
    createdAt: Date.now(),
  });
}

export async function notify(
  ctx: MutationCtx,
  args: {
    userId?: string;
    audienceRole?: string;
    type: string;
    title: string;
    body?: string;
    link?: string;
    priority?: "low" | "normal" | "high" | "critical";
  },
) {
  await ctx.db.insert("notifications", {
    userId: args.userId as never,
    audienceRole: args.audienceRole,
    type: args.type,
    title: args.title,
    body: args.body,
    link: args.link,
    priority: args.priority ?? "normal",
    createdAt: Date.now(),
  });
}

export async function nextRef(
  ctx: MutationCtx,
  table: string,
  prefix: string,
  width = 4,
) {
  const docs = await ctx.db.query(table as never).collect();
  return `${prefix}-${String(docs.length + 1).padStart(width, "0")}`;
}

export function money(value: number | undefined | null) {
  if (typeof value !== "number" || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: 0,
  }).format(value);
}
