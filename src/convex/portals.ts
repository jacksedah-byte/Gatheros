import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import { can, requireAccess, requireMfa } from "./lib/access";
import { logAudit, notify } from "./lib/audit";
import { consumeRateLimit } from "./lib/rateLimit";
import { normalizeOperationsPolicy } from "./lib/operations";
import { randomToken } from "./lib/tokens";

const DAY = 86_400_000;
const CLIENT_SECTIONS = [
  "project",
  "milestones",
  "invoices",
  "documents",
  "messages",
] as const;
const SUPPLIER_SECTIONS = ["orders", "documents", "messages"] as const;
const INTERNAL_ORDER_STATES = ["draft", "pending_approval"];
const CLIENT_VISIBLE_INVOICES = ["issued", "partially_paid", "paid", "overdue"];

function portalUrl(token: string) {
  const base = process.env.SITE_URL?.replace(/\/$/, "");
  return base ? `${base}/portal/${token}` : `/portal/${token}`;
}

function isLive(link: { status: string; expiresAt: number }) {
  return link.status === "active" && link.expiresAt > Date.now();
}

async function portalPolicy(ctx: MutationCtx) {
  const setting = await ctx.db
    .query("settings")
    .withIndex("by_key", (q) => q.eq("key", "operations_policy"))
    .first();
  return normalizeOperationsPolicy(setting?.value);
}

function portalRateWindow(policy: Awaited<ReturnType<typeof portalPolicy>>) {
  return policy.portalWindowMinutes * 60_000;
}

export const portalAdminData = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireAccess(ctx, "portals", "read");
    const [links, organisations, projects, events, suppliers] =
      await Promise.all([
        ctx.db.query("portalLinks").order("desc").take(60),
        ctx.db.query("organisations").order("asc").take(200),
        ctx.db.query("projects").order("desc").take(200),
        ctx.db.query("events").order("desc").take(200),
        ctx.db.query("suppliers").order("asc").take(200),
      ]);

    const enriched = await Promise.all(
      links.map(async (link) => {
        const [messages, logs, orders] = await Promise.all([
          ctx.db
            .query("portalMessages")
            .withIndex("by_link", (q) => q.eq("linkId", link._id))
            .order("asc")
            .take(120),
          ctx.db
            .query("portalAccessLogs")
            .withIndex("by_link", (q) => q.eq("linkId", link._id))
            .order("desc")
            .take(30),
          link.supplierId
            ? ctx.db
                .query("purchaseOrders")
                .withIndex("by_supplier", (q) =>
                  q.eq("supplierId", link.supplierId!),
                )
                .order("desc")
                .take(30)
            : Promise.resolve([]),
        ]);
        const project = link.projectId
          ? projects.find((row) => row._id === link.projectId)
          : null;
        const event = link.eventId
          ? events.find((row) => row._id === link.eventId)
          : null;
        const organisation = link.organisationId
          ? organisations.find((row) => row._id === link.organisationId)
          : null;
        const supplier = link.supplierId
          ? suppliers.find((row) => row._id === link.supplierId)
          : null;
        const targetLabel = project
          ? `${project.code} · ${project.name}`
          : event
            ? `${event.code} · ${event.title}`
            : organisation
              ? organisation.name
              : supplier
                ? supplier.name
                : "Workspace";
        return {
          ...link,
          targetLabel,
          messages,
          logs,
          orders,
          pendingResponses: orders.filter((order) => !order.supplierResponse)
            .length,
          lastMessage: messages[messages.length - 1] ?? null,
          live: isLive(link),
        };
      }),
    );

    return {
      links: enriched,
      canManage: can(viewer.role, "portals", "write"),
      lookups: {
        organisations: organisations.map((row) => ({
          _id: row._id,
          name: row.name,
          type: row.type,
        })),
        projects: projects.map((row) => ({
          _id: row._id,
          label: `${row.code} · ${row.name}`,
          organisationId: row.organisationId ?? null,
        })),
        events: events.map((row) => ({
          _id: row._id,
          label: `${row.code} · ${row.title}`,
          organisationId: row.organisationId ?? null,
        })),
        suppliers: suppliers.map((row) => ({ _id: row._id, name: row.name })),
      },
      sectionOptions: {
        client: [...CLIENT_SECTIONS],
        supplier: [...SUPPLIER_SECTIONS],
      },
    };
  },
});

export const createPortalLink = mutation({
  args: {
    kind: v.union(v.literal("client"), v.literal("supplier")),
    label: v.string(),
    audienceName: v.optional(v.string()),
    audienceEmail: v.optional(v.string()),
    organisationId: v.optional(v.id("organisations")),
    projectId: v.optional(v.id("projects")),
    eventId: v.optional(v.id("events")),
    supplierId: v.optional(v.id("suppliers")),
    sections: v.array(v.string()),
    expiresInDays: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const viewer = await requireAccess(ctx, "portals", "write");
    await requireMfa(ctx, viewer);
    const label = args.label.trim();
    if (!label) throw new ConvexError("Give this portal link a clear label.");
    const allowed =
      args.kind === "client" ? [...CLIENT_SECTIONS] : [...SUPPLIER_SECTIONS];
    const sections = [
      ...new Set(
        args.sections.filter((section) => allowed.includes(section as never)),
      ),
    ];
    if (!sections.length)
      throw new ConvexError("Select at least one section to share.");
    if (args.kind === "supplier") {
      if (!args.supplierId)
        throw new ConvexError("Choose the supplier who can use this portal.");
      const supplier = await ctx.db.get(args.supplierId);
      if (!supplier) throw new ConvexError("Supplier not found.");
    } else if (!args.organisationId && !args.projectId && !args.eventId) {
      throw new ConvexError(
        "Choose the client organisation, project or event this portal covers.",
      );
    }

    if (args.organisationId && !(await ctx.db.get(args.organisationId))) {
      throw new ConvexError("Organisation not found.");
    }
    if (args.projectId && !(await ctx.db.get(args.projectId))) {
      throw new ConvexError("Project not found.");
    }
    if (args.eventId && !(await ctx.db.get(args.eventId))) {
      throw new ConvexError("Event not found.");
    }
    const email = args.audienceEmail?.trim().toLowerCase() || undefined;
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new ConvexError(
        "Enter a valid email address for the portal contact.",
      );
    }
    const now = Date.now();
    const token = randomToken();
    const policy = await portalPolicy(ctx);
    const requestedDays = args.expiresInDays ?? policy.portalLinkDays;
    const expiresAt = now + Math.max(1, Math.min(requestedDays, 365)) * DAY;
    const id = await ctx.db.insert("portalLinks", {
      token,
      kind: args.kind,
      label,
      audienceName: args.audienceName?.trim() || undefined,
      audienceEmail: email,
      organisationId: args.organisationId,
      projectId: args.projectId,
      eventId: args.eventId,
      supplierId: args.supplierId,
      sections,
      status: "active",
      expiresAt,
      viewCount: 0,
      createdBy: viewer.userId,
      createdAt: now,
    });
    await ctx.db.insert("portalAccessLogs", {
      linkId: id,
      action: "created",
      detail: `Created by ${viewer.name}`,
      createdAt: now,
    });
    await logAudit(ctx, {
      action: "portal_created",
      entity: "portalLinks",
      entityId: id,
      summary: `${viewer.name} created a ${args.kind} portal "${label}".`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return { id, token, url: portalUrl(token) };
  },
});

export const revokePortalLink = mutation({
  args: { id: v.id("portalLinks") },
  handler: async (ctx, args) => {
    const viewer = await requireAccess(ctx, "portals", "write");
    await requireMfa(ctx, viewer);
    const link = await ctx.db.get(args.id);
    if (!link) throw new ConvexError("Portal link not found.");
    if (link.status === "revoked") return true;
    await ctx.db.patch(args.id, {
      status: "revoked",
      revokedAt: Date.now(),
      revokedBy: viewer.userId,
    });
    await ctx.db.insert("portalAccessLogs", {
      linkId: args.id,
      action: "revoked",
      detail: `Revoked by ${viewer.name}`,
      createdAt: Date.now(),
    });
    await logAudit(ctx, {
      action: "portal_revoked",
      entity: "portalLinks",
      entityId: args.id,
      summary: `${viewer.name} revoked the ${link.kind} portal "${link.label}".`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return true;
  },
});

export const extendPortalLink = mutation({
  args: { id: v.id("portalLinks"), days: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const viewer = await requireAccess(ctx, "portals", "write");
    const link = await ctx.db.get(args.id);
    if (!link) throw new ConvexError("Portal link not found.");
    if (link.status !== "active")
      throw new ConvexError(
        "Reactivate is not available for a revoked link. Create a new link.",
      );
    const days = Math.max(1, Math.min(args.days ?? 30, 120));
    const expiresAt = Math.max(link.expiresAt, Date.now()) + days * DAY;
    await ctx.db.patch(args.id, { expiresAt });
    await ctx.db.insert("portalAccessLogs", {
      linkId: args.id,
      action: "extended",
      detail: `Extended by ${days} days by ${viewer.name}`,
      createdAt: Date.now(),
    });
    await logAudit(ctx, {
      action: "portal_extended",
      entity: "portalLinks",
      entityId: args.id,
      summary: `${viewer.name} extended the ${link.kind} portal "${link.label}" by ${days} days.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return expiresAt;
  },
});

export const sendPortalInvite = mutation({
  args: { id: v.id("portalLinks") },
  handler: async (ctx, args) => {
    const viewer = await requireAccess(ctx, "portals", "write");
    const link = await ctx.db.get(args.id);
    if (!link) throw new ConvexError("Portal link not found.");
    if (!isLive(link)) throw new ConvexError("This portal link is not active.");
    if (!link.audienceEmail)
      throw new ConvexError(
        "Add a portal contact email before sending an invitation.",
      );
    const url = portalUrl(link.token);
    await ctx.db.insert("outboxMessages", {
      channel: "email",
      to: link.audienceEmail,
      subject: `${link.label} · secure ${link.kind} portal`,
      body: `Hello ${link.audienceName ?? "there"},\n\n${viewer.name} has shared a secure ${link.kind} portal with you.\n\nOpen your portal: ${url}\n\nThis private link expires on ${new Date(link.expiresAt).toLocaleDateString("en-KE")}. Please do not forward it.`,
      status: "queued",
      provider: "resend",
      templateKey: "portal_invite",
      userId: link.createdBy,
      attempts: 0,
      createdAt: Date.now(),
    });
    await ctx.db.insert("portalAccessLogs", {
      linkId: args.id,
      action: "invited",
      detail: `Invitation queued for ${link.audienceEmail}`,
      createdAt: Date.now(),
    });
    await logAudit(ctx, {
      action: "portal_invited",
      entity: "portalLinks",
      entityId: args.id,
      summary: `${viewer.name} queued a portal invitation to ${link.audienceEmail}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return { queued: true, url };
  },
});

export const postInternalPortalMessage = mutation({
  args: { linkId: v.id("portalLinks"), body: v.string() },
  handler: async (ctx, args) => {
    const viewer = await requireAccess(ctx, "portals", "write");
    const link = await ctx.db.get(args.linkId);
    if (!link) throw new ConvexError("Portal link not found.");
    const body = args.body.trim();
    if (body.length < 2) throw new ConvexError("Write a message first.");
    if (body.length > 4_000)
      throw new ConvexError("Keep portal messages under 4,000 characters.");
    const id = await ctx.db.insert("portalMessages", {
      linkId: args.linkId,
      authorType: "internal",
      authorName: viewer.name,
      body,
      createdAt: Date.now(),
    });
    await ctx.db.insert("portalAccessLogs", {
      linkId: args.linkId,
      action: "internal_message",
      detail: `Message posted by ${viewer.name}`,
      createdAt: Date.now(),
    });
    await logAudit(ctx, {
      action: "portal_message",
      entity: "portalLinks",
      entityId: args.linkId,
      summary: `${viewer.name} posted an update to the ${link.kind} portal "${link.label}".`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return id;
  },
});

export const publicPortal = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const token = args.token.trim();
    if (!token) return { state: "invalid" as const };
    const link = await ctx.db
      .query("portalLinks")
      .withIndex("by_token", (q) => q.eq("token", token))
      .first();
    if (!link) return { state: "invalid" as const };
    if (link.status !== "active")
      return { state: "revoked" as const, kind: link.kind };
    if (link.expiresAt < Date.now())
      return { state: "expired" as const, kind: link.kind };

    const [branding, company] = await Promise.all([
      ctx.db
        .query("settings")
        .withIndex("by_key", (q) => q.eq("key", "branding"))
        .first(),
      ctx.db
        .query("settings")
        .withIndex("by_key", (q) => q.eq("key", "company"))
        .first(),
    ]);
    const companyName =
      (company?.value as { name?: string } | undefined)?.name ??
      (branding?.value as { companyName?: string } | undefined)?.companyName ??
      "The Gathering & Co.";
    const appName =
      (branding?.value as { appName?: string } | undefined)?.appName ??
      "GatherOS";

    const organisation = link.organisationId
      ? await ctx.db.get(link.organisationId)
      : null;
    const project = link.projectId ? await ctx.db.get(link.projectId) : null;
    const event = link.eventId ? await ctx.db.get(link.eventId) : null;
    const supplier = link.supplierId ? await ctx.db.get(link.supplierId) : null;
    const venue = event?.venueId ? await ctx.db.get(event.venueId) : null;

    const milestones =
      link.sections.includes("milestones") && (project || event)
        ? (
            await (project
              ? ctx.db
                  .query("milestones")
                  .withIndex("by_project", (q) =>
                    q.eq("projectId", project._id),
                  )
                  .collect()
              : ctx.db
                  .query("milestones")
                  .withIndex("by_event", (q) => q.eq("eventId", event!._id))
                  .collect())
          )
            .filter((row) => !(row as { trashedAt?: number }).trashedAt)
            .sort((a, b) => a.dueDate - b.dueDate)
            .slice(0, 12)
            .map((row) => ({
              title: row.title,
              dueDate: row.dueDate,
              status: row.status,
            }))
        : [];

    const invoices: {
      number: string;
      issueDate: number;
      dueDate: number;
      total: number;
      amountPaid: number;
      status: string;
      currency: string;
      lineItems: { description: string; quantity: number; unitPrice: number }[];
    }[] = [];
    if (
      link.sections.includes("invoices") &&
      (project || event || organisation)
    ) {
      const rows = project
        ? await ctx.db
            .query("invoices")
            .withIndex("by_project", (q) => q.eq("projectId", project._id))
            .collect()
        : event
          ? await ctx.db
              .query("invoices")
              .withIndex("by_event", (q) => q.eq("eventId", event._id))
              .collect()
          : await ctx.db
              .query("invoices")
              .withIndex("by_org", (q) =>
                q.eq("organisationId", organisation!._id),
              )
              .collect();
      for (const invoice of rows) {
        // Clients see what has actually been billed, not drafts, invoices
        // still in approval, cancelled ones or anything in the recycle bin.
        if (!CLIENT_VISIBLE_INVOICES.includes(invoice.status)) continue;
        if ((invoice as { trashedAt?: number }).trashedAt) continue;
        invoices.push({
          number: invoice.number,
          issueDate: invoice.issueDate,
          dueDate: invoice.dueDate,
          total: invoice.total,
          amountPaid: invoice.amountPaid,
          status: invoice.status,
          currency: invoice.currency,
          lineItems: invoice.lineItems.map((line) => ({
            description: line.description,
            quantity: line.quantity,
            unitPrice: line.unitPrice,
          })),
        });
      }
    }
    invoices.sort((a, b) => b.issueDate - a.issueDate);

    const documents: {
      name: string;
      category: string;
      createdAt: number;
      url: string | null;
    }[] = [];
    if (link.sections.includes("documents")) {
      const generated = await ctx.db
        .query("generatedDocuments")
        .order("desc")
        .take(100);
      for (const row of generated) {
        const matches = project
          ? row.recordType === "projects" &&
            row.recordId === String(project._id)
          : event
            ? row.recordType === "events" && row.recordId === String(event._id)
            : false;
        if (!matches) continue;
        documents.push({
          name: row.name,
          category: "Generated document",
          createdAt: row.createdAt,
          url: await ctx.storage.getUrl(row.storageId),
        });
      }
      const contracts = project
        ? await ctx.db.query("contracts").collect()
        : [];
      for (const contract of contracts) {
        if (contract.projectId !== project!._id || !contract.documentId)
          continue;
        if ((contract as { trashedAt?: number }).trashedAt) continue;
        const document = await ctx.db.get(contract.documentId);
        if (!document || document.confidential) continue;
        if ((document as { trashedAt?: number }).trashedAt) continue;
        documents.push({
          name: document.name,
          category: "Contract",
          createdAt: document.createdAt,
          url: document.storageId
            ? await ctx.storage.getUrl(document.storageId)
            : (document.externalUrl ?? null),
        });
      }
    }

    const messages = link.sections.includes("messages")
      ? await ctx.db
          .query("portalMessages")
          .withIndex("by_link", (q) => q.eq("linkId", link._id))
          .order("asc")
          .take(150)
      : [];

    const orders =
      link.kind === "supplier" && supplier && link.sections.includes("orders")
        ? (
            await ctx.db
              .query("purchaseOrders")
              .withIndex("by_supplier", (q) => q.eq("supplierId", supplier._id))
              .order("desc")
              .take(50)
          )
            .filter(
              (order) =>
                !INTERNAL_ORDER_STATES.includes(order.status) &&
                !(order as { trashedAt?: number }).trashedAt,
            )
            .map((order) => ({
              _id: order._id,
              ref: order.ref,
              total: order.total,
              currency: order.currency,
              status: order.status,
              issueDate: order.issueDate,
              deliveryDate: order.deliveryDate ?? null,
              supplierResponse: order.supplierResponse ?? null,
              supplierResponseNote: order.supplierResponseNote ?? null,
              supplierRespondedAt: order.supplierRespondedAt ?? null,
            }))
        : [];

    return {
      state: "active" as const,
      kind: link.kind,
      label: link.label,
      audienceName: link.audienceName ?? null,
      expiresAt: link.expiresAt,
      sections: link.sections,
      companyName,
      appName,
      createdAt: link.createdAt,
      organisation: organisation
        ? {
            name: organisation.name,
            industry: organisation.industry ?? null,
            website: organisation.website ?? null,
            location:
              [organisation.county, organisation.country]
                .filter(Boolean)
                .join(", ") || null,
          }
        : null,
      project: project
        ? {
            code: project.code,
            name: project.name,
            status: project.status,
            health: project.health,
            description: project.description ?? null,
            startDate: project.startDate ?? null,
            endDate: project.endDate ?? null,
          }
        : null,
      event: event
        ? {
            code: event.code,
            title: event.title,
            status: event.status,
            description: event.description ?? null,
            startDate: event.startDate,
            endDate: event.endDate,
            venue: venue?.name ?? null,
            expectedAttendance: event.expectedAttendance ?? null,
          }
        : null,
      supplier: supplier
        ? {
            name: supplier.name,
            location: supplier.location ?? null,
            contactName: supplier.contactName ?? null,
            email: supplier.email ?? null,
            phone: supplier.phone ?? null,
            paymentTerms: supplier.paymentTerms ?? null,
          }
        : null,
      milestones,
      invoices,
      documents,
      orders,
      messages: messages.map((message) => ({
        _id: message._id,
        authorType: message.authorType,
        authorName: message.authorName,
        body: message.body,
        createdAt: message.createdAt,
      })),
    };
  },
});

export const markPortalViewed = mutation({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const token = args.token.trim();
    const link = await ctx.db
      .query("portalLinks")
      .withIndex("by_token", (q) => q.eq("token", token))
      .first();
    if (!link || !isLive(link)) return false;
    const policy = await portalPolicy(ctx);
    await consumeRateLimit(ctx, {
      key: `portal:view:${token}`,
      limit: policy.portalViewLimit,
      windowMs: portalRateWindow(policy),
      message:
        "This portal is receiving too many requests. Wait a few minutes and refresh.",
    });
    await ctx.db.patch(link._id, {
      viewCount: link.viewCount + 1,
      lastViewedAt: Date.now(),
    });
    await ctx.db.insert("portalAccessLogs", {
      linkId: link._id,
      action: "viewed",
      detail: "Portal opened",
      createdAt: Date.now(),
    });
    return true;
  },
});

export const postPortalReply = mutation({
  args: { token: v.string(), authorName: v.string(), body: v.string() },
  handler: async (ctx, args) => {
    const token = args.token.trim();
    const link = await ctx.db
      .query("portalLinks")
      .withIndex("by_token", (q) => q.eq("token", token))
      .first();
    if (!link || !isLive(link) || !link.sections.includes("messages")) {
      throw new ConvexError("This portal link is no longer available.");
    }
    const policy = await portalPolicy(ctx);
    await consumeRateLimit(ctx, {
      key: `portal:message:${token}`,
      limit: policy.portalReplyLimit,
      windowMs: portalRateWindow(policy),
      message: "Too many messages. Wait a few minutes before sending another.",
    });
    const authorName = args.authorName.trim().slice(0, 120);
    const body = args.body.trim();
    if (!authorName) throw new ConvexError("Enter your name.");
    if (body.length < 2) throw new ConvexError("Write a message first.");
    if (body.length > 4_000)
      throw new ConvexError("Keep messages under 4,000 characters.");
    const id = await ctx.db.insert("portalMessages", {
      linkId: link._id,
      authorType: "external",
      authorName,
      body,
      createdAt: Date.now(),
    });
    await ctx.db.insert("portalAccessLogs", {
      linkId: link._id,
      action: "external_message",
      detail: `Message from ${authorName}`,
      createdAt: Date.now(),
    });
    if (link.createdBy) {
      await notify(ctx, {
        userId: link.createdBy,
        type: "portal_message",
        title: `New message on ${link.label}`,
        body: `${authorName}: ${body.slice(0, 180)}`,
        link: `/portals?link=${link._id}`,
        priority: "high",
      });
    }
    await logAudit(ctx, {
      action: "portal_external_message",
      entity: "portalLinks",
      entityId: link._id,
      summary: `${authorName} replied on the ${link.kind} portal "${link.label}".`,
    });
    return id;
  },
});

export const respondToOrder = mutation({
  args: {
    token: v.string(),
    orderId: v.id("purchaseOrders"),
    decision: v.union(v.literal("confirmed"), v.literal("issue")),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const token = args.token.trim();
    const link = await ctx.db
      .query("portalLinks")
      .withIndex("by_token", (q) => q.eq("token", token))
      .first();
    if (
      !link ||
      !isLive(link) ||
      link.kind !== "supplier" ||
      !link.supplierId ||
      !link.sections.includes("orders")
    ) {
      throw new ConvexError("This supplier portal is no longer available.");
    }
    const policy = await portalPolicy(ctx);
    await consumeRateLimit(ctx, {
      key: `portal:order:${token}`,
      limit: policy.portalReplyLimit,
      windowMs: portalRateWindow(policy),
      message: "Too many order updates. Wait a few minutes and try again.",
    });
    const order = await ctx.db.get(args.orderId);
    if (!order) throw new ConvexError("Purchase order not found.");
    if (order.supplierId !== link.supplierId) {
      throw new ConvexError(
        "This purchase order does not belong to your organisation.",
      );
    }
    if (INTERNAL_ORDER_STATES.includes(order.status)) {
      throw new ConvexError("This purchase order has not been issued yet.");
    }
    if (["cancelled", "delivered"].includes(order.status)) {
      throw new ConvexError("This order is already closed.");
    }
    const note = args.note?.trim().slice(0, 1_500) || undefined;
    if (args.decision === "issue" && !note) {
      throw new ConvexError("Tell the buyer what needs attention.");
    }
    const actor = link.audienceName?.trim() || "Supplier contact";
    await ctx.db.patch(args.orderId, {
      supplierResponse: args.decision,
      supplierResponseNote: note,
      supplierRespondedAt: Date.now(),
      supplierRespondedBy: actor,
    });
    await ctx.db.insert("portalAccessLogs", {
      linkId: link._id,
      action: args.decision === "confirmed" ? "order_confirmed" : "order_issue",
      detail: `${order.ref} · ${note ?? "Confirmed by supplier"}`,
      createdAt: Date.now(),
    });
    if (link.createdBy) {
      await notify(ctx, {
        userId: link.createdBy,
        type: "portal_order_response",
        title:
          args.decision === "confirmed"
            ? `${order.ref} confirmed by supplier`
            : `${order.ref} needs attention`,
        body: note ?? `${actor} confirmed the purchase order.`,
        link: "/procurement",
        priority: args.decision === "issue" ? "critical" : "normal",
      });
    }
    await notify(ctx, {
      audienceRole: "procurement_officer",
      type: "portal_order_response",
      title:
        args.decision === "confirmed"
          ? `${order.ref} confirmed by supplier`
          : `${order.ref} needs attention`,
      body: note ?? `${actor} confirmed the purchase order.`,
      link: "/procurement",
      priority: args.decision === "issue" ? "critical" : "normal",
    });
    await logAudit(ctx, {
      action: "portal_order_response",
      entity: "purchaseOrders",
      entityId: args.orderId,
      summary: `${actor} ${args.decision === "confirmed" ? "confirmed" : "flagged an issue on"} ${order.ref} through the supplier portal.`,
    });
    return true;
  },
});
