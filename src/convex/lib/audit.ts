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

async function queueEmail(
  ctx: MutationCtx,
  userId: string | undefined,
  priority: string,
  title: string,
  body: string | undefined,
  link: string | undefined,
  templateKey?: string,
) {
  if (!userId || !["high", "critical"].includes(priority)) return;
  const user = (await ctx.db.get(userId as never)) as {
    email?: string;
    name?: string;
  } | null;
  if (!user) return;
  const preference = await ctx.db
    .query("communicationPreferences")
    .withIndex("by_user", (q) => q.eq("userId", userId as never))
    .first();
  if (preference && !preference.email) return;
  if (!user.email) return;
  const foundTemplate = templateKey
    ? await ctx.db
        .query("communicationTemplates")
        .withIndex("by_key", (q) => q.eq("key", templateKey))
        .first()
    : null;
  const template =
    foundTemplate?.active && foundTemplate.channel === "email"
      ? foundTemplate
      : null;
  const message = body ?? title;
  const fill = (value: string) =>
    value
      .replace(/\{\{name\}\}/g, user.name ?? "there")
      .replace(/\{\{title\}\}/g, title)
      .replace(/\{\{body\}\}/g, message)
      .replace(/\{\{link\}\}/g, link ?? "");
  await ctx.db.insert("outboxMessages", {
    channel: "email",
    to: user.email,
    subject: template?.subject ? fill(template.subject) : title,
    body: `${template?.body ? fill(template.body) : message}${link ? `\n\nOpen in GatherOS: ${link}` : ""}`,
    status: "queued",
    userId: userId as never,
    templateKey: template?.key,
    attempts: 0,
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
  const priority = args.priority ?? "normal";
  const notificationId = await ctx.db.insert("notifications", {
    userId: args.userId as never,
    audienceRole: args.audienceRole,
    type: args.type,
    title: args.title,
    body: args.body,
    link: args.link,
    priority,
    createdAt: Date.now(),
  });
  if (args.userId) {
    await queueEmail(
      ctx,
      args.userId,
      priority,
      args.title,
      args.body,
      args.link,
      args.type,
    );
  } else if (args.audienceRole) {
    const recipients = await ctx.db
      .query("users")
      .collect()
      .then((users) =>
        users.filter(
          (user) =>
            (user as { gatherRole?: string }).gatherRole ===
              args.audienceRole && !(user as { disabled?: string }).disabled,
        ),
      );
    for (const user of recipients) {
      await queueEmail(
        ctx,
        user._id as string,
        priority,
        args.title,
        args.body,
        args.link,
        args.type,
      );
    }
  }
  return notificationId;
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
