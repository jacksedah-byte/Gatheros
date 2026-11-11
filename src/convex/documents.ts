import { ConvexError, v } from "convex/values";
import {
  internalMutation,
  internalQuery,
  mutation,
  query,
} from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import {
  can,
  requireAccess,
  requireAdmin,
  requireMfa,
  requireViewer,
} from "./lib/access";
import { logAudit, notify } from "./lib/audit";
import { consumeRateLimit } from "./lib/rateLimit";
import { normalizeOperationsPolicy } from "./lib/operations";
import { randomToken, sha256Hex } from "./lib/tokens";

const DOCUMENT_KINDS = [
  "contract",
  "sponsor_agreement",
  "purchase_order",
  "invoice",
  "call_sheet",
  "brief",
  "letter",
] as const;

async function signingPolicy(ctx: MutationCtx) {
  const setting = await ctx.db
    .query("settings")
    .withIndex("by_key", (q) => q.eq("key", "operations_policy"))
    .first();
  return normalizeOperationsPolicy(setting?.value);
}

export const templateById = internalQuery({
  args: { id: v.id("documentTemplates") },
  handler: async (ctx, args) => await ctx.db.get(args.id),
});

export const recordGenerated = internalMutation({
  args: {
    templateId: v.id("documentTemplates"),
    name: v.string(),
    recordType: v.optional(v.string()),
    recordId: v.optional(v.string()),
    storageId: v.id("_storage"),
    version: v.number(),
    generatedBy: v.id("users"),
    generatedByName: v.string(),
  },
  handler: async (ctx, args) => {
    const id = await ctx.db.insert("generatedDocuments", {
      templateId: args.templateId,
      name: args.name,
      recordType: args.recordType,
      recordId: args.recordId,
      storageId: args.storageId,
      version: args.version,
      generatedBy: args.generatedBy,
      createdAt: Date.now(),
    });
    await logAudit(ctx, {
      action: "document_generated",
      entity: "generatedDocuments",
      entityId: id,
      summary: `${args.generatedByName} generated "${args.name}".`,
      userId: args.generatedBy,
      name: args.generatedByName,
    });
    return id;
  },
});

export const adminData = query({
  args: {},
  handler: async (ctx) => {
    await requireAccess(ctx, "admin", "read");
    const [templates, generated, signatures] = await Promise.all([
      ctx.db.query("documentTemplates").collect(),
      ctx.db.query("generatedDocuments").order("desc").take(80),
      ctx.db.query("signatureRequests").order("desc").take(80),
    ]);
    return { templates, generated, signatures };
  },
});

export const saveTemplate = mutation({
  args: {
    id: v.optional(v.id("documentTemplates")),
    name: v.string(),
    kind: v.string(),
    description: v.optional(v.string()),
    subject: v.string(),
    body: v.string(),
    active: v.boolean(),
  },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    if (
      !DOCUMENT_KINDS.includes(args.kind as (typeof DOCUMENT_KINDS)[number])
    ) {
      throw new ConvexError("Select a supported document type.");
    }
    if (!args.name.trim() || !args.subject.trim() || !args.body.trim()) {
      throw new ConvexError("Template name, subject and body are required.");
    }
    const now = Date.now();
    if (args.id) {
      const existing = await ctx.db.get(args.id);
      if (!existing) throw new ConvexError("Document template not found.");
      await ctx.db.patch(args.id, {
        name: args.name.trim(),
        kind: args.kind,
        description: args.description?.trim() || undefined,
        subject: args.subject.trim(),
        body: args.body,
        version: existing.version + 1,
        active: args.active,
        updatedAt: now,
      });
      await logAudit(ctx, {
        action: "document_template_updated",
        entity: "documentTemplates",
        entityId: args.id,
        summary: `Updated document template "${args.name}".`,
        userId: viewer.userId,
        name: viewer.name,
      });
      return args.id;
    }
    const id = await ctx.db.insert("documentTemplates", {
      name: args.name.trim(),
      kind: args.kind,
      description: args.description?.trim() || undefined,
      subject: args.subject.trim(),
      body: args.body,
      version: 1,
      active: args.active,
      createdAt: now,
      updatedAt: now,
      createdBy: viewer.userId,
    });
    await logAudit(ctx, {
      action: "document_template_created",
      entity: "documentTemplates",
      entityId: id,
      summary: `Created document template "${args.name}".`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return id;
  },
});

export const toggleTemplate = mutation({
  args: { id: v.id("documentTemplates") },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    const template = await ctx.db.get(args.id);
    if (!template) throw new ConvexError("Document template not found.");
    await ctx.db.patch(args.id, {
      active: !template.active,
      updatedAt: Date.now(),
    });
    return !template.active;
  },
});

export const generatedUrl = query({
  args: { id: v.id("generatedDocuments") },
  handler: async (ctx, args) => {
    const viewer = await requireViewer(ctx);
    const document = await ctx.db.get(args.id);
    if (!document) return null;
    const user = (await ctx.db.get(viewer.userId)) as {
      gatherRole?: string;
    } | null;
    const canReadAdmin = can(
      (user?.gatherRole ?? viewer.role) as never,
      "admin",
      "read",
    );
    if (document.generatedBy !== viewer.userId && !canReadAdmin) return null;
    return await ctx.storage.getUrl(document.storageId);
  },
});

export const createSignatureRequest = mutation({
  args: {
    documentId: v.id("generatedDocuments"),
    title: v.string(),
    signerName: v.string(),
    signerEmail: v.string(),
    expiresInDays: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    const document = await ctx.db.get(args.documentId);
    if (!document) throw new ConvexError("Generated document not found.");
    const signerEmail = args.signerEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(signerEmail)) {
      throw new ConvexError("Enter a valid signer email address.");
    }
    if (!args.title.trim() || !args.signerName.trim()) {
      throw new ConvexError("Signature title and signer name are required.");
    }
    const token = randomToken(32);
    const id = await ctx.db.insert("signatureRequests", {
      documentId: args.documentId,
      title: args.title.trim(),
      signerName: args.signerName.trim(),
      signerEmail,
      token,
      status: "sent",
      expiresAt:
        Date.now() +
        Math.max(1, Math.min(args.expiresInDays ?? 7, 30)) * 86_400_000,
      sentAt: Date.now(),
      createdBy: viewer.userId,
      createdAt: Date.now(),
    });
    await logAudit(ctx, {
      action: "signature_requested",
      entity: "signatureRequests",
      entityId: id,
      summary: `Requested signature from ${args.signerEmail} for "${args.title}".`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return { id, token };
  },
});

export const signingData = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const request = await ctx.db
      .query("signatureRequests")
      .withIndex("by_token", (q) => q.eq("token", args.token.trim()))
      .first();
    if (!request) return null;
    const document = await ctx.db.get(request.documentId);
    if (!document) return null;
    const expired =
      request.expiresAt < Date.now() && request.status !== "signed";
    // An expired or declined link keeps showing its status but no longer
    // hands out the file.
    const url =
      expired || request.status === "declined"
        ? null
        : await ctx.storage.getUrl(document.storageId);
    const branding = await ctx.db
      .query("settings")
      .withIndex("by_key", (q) => q.eq("key", "branding"))
      .first();
    const company = await ctx.db
      .query("settings")
      .withIndex("by_key", (q) => q.eq("key", "company"))
      .first();
    return {
      title: request.title,
      signerName: request.signerName,
      signerEmail: request.signerEmail,
      status: expired ? "expired" : request.status,
      expiresAt: request.expiresAt,
      signedAt: request.signedAt ?? null,
      signatureName: request.signatureName ?? null,
      documentUrl: url,
      documentName: document.name,
      companyName:
        (company?.value as { name?: string } | undefined)?.name ??
        (branding?.value as { companyName?: string } | undefined)
          ?.companyName ??
        "The Gathering & Co.",
      appName:
        (branding?.value as { appName?: string } | undefined)?.appName ??
        "GatherOS",
    };
  },
});

export const markViewed = mutation({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const token = args.token.trim();
    const request = await ctx.db
      .query("signatureRequests")
      .withIndex("by_token", (q) => q.eq("token", token))
      .first();
    if (!request || request.status !== "sent" || request.expiresAt < Date.now())
      return false;
    const policy = await signingPolicy(ctx);
    await consumeRateLimit(ctx, {
      key: `sign:view:${token}`,
      limit: policy.portalViewLimit,
      windowMs: policy.portalWindowMinutes * 60_000,
      message:
        "This signing link is receiving too many requests. Wait a few minutes and refresh.",
    });
    await ctx.db.patch(request._id, { status: "viewed", viewedAt: Date.now() });
    return true;
  },
});

export const signDocument = mutation({
  args: {
    token: v.string(),
    signatureName: v.string(),
    statement: v.string(),
    signerAgent: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const token = args.token.trim();
    const request = await ctx.db
      .query("signatureRequests")
      .withIndex("by_token", (q) => q.eq("token", token))
      .first();
    if (!request) throw new ConvexError("This signing link is not valid.");
    if (request.status === "signed")
      throw new ConvexError("This document has already been signed.");
    if (request.status === "declined")
      throw new ConvexError("This signing request was declined.");
    if (request.expiresAt < Date.now())
      throw new ConvexError("This signing link has expired.");
    const policy = await signingPolicy(ctx);
    await consumeRateLimit(ctx, {
      key: `sign:submit:${token}`,
      limit: policy.portalReplyLimit,
      windowMs: policy.portalWindowMinutes * 60_000,
      message: "Too many signing attempts. Wait a few minutes and try again.",
    });
    const signatureName = args.signatureName.trim().slice(0, 160);
    const statement = args.statement.trim().slice(0, 1_000);
    const signerAgent = args.signerAgent?.slice(0, 300);
    if (!signatureName) throw new ConvexError("Type your full name to sign.");
    if (!statement) throw new ConvexError("Confirm the signing statement.");
    const document = await ctx.db.get(request.documentId);
    if (!document)
      throw new ConvexError(
        "The document for this request is no longer available.",
      );
    const file = await ctx.db.system.get(document.storageId);
    const signedAt = Date.now();
    // The evidence hash ties the signature to the exact file that was shown:
    // regenerate or swap the PDF and the stored hash no longer matches.
    const evidenceHash = await sha256Hex(
      [
        request._id,
        request.token,
        file?.sha256 ?? "",
        signatureName,
        request.signerEmail,
        statement,
        signedAt,
        signerAgent ?? "",
      ].join("|"),
    );
    await ctx.db.patch(request._id, {
      status: "signed",
      signedAt,
      signatureName,
      signatureStatement: statement,
      signerAgent,
      evidenceHash,
      viewedAt: request.viewedAt ?? signedAt,
    });
    await logAudit(ctx, {
      action: "document_signed",
      entity: "signatureRequests",
      entityId: request._id,
      summary: `${request.signerEmail} signed "${request.title}".`,
    });
    return { signed: true, signedAt };
  },
});

export const declineDocument = mutation({
  args: { token: v.string(), reason: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const token = args.token.trim();
    const request = await ctx.db
      .query("signatureRequests")
      .withIndex("by_token", (q) => q.eq("token", token))
      .first();
    if (!request) throw new ConvexError("This signing link is not valid.");
    if (request.status === "signed")
      throw new ConvexError("This document has already been signed.");
    if (request.status === "declined")
      throw new ConvexError("This signing request was already declined.");
    if (request.expiresAt < Date.now())
      throw new ConvexError("This signing link has expired.");
    const policy = await signingPolicy(ctx);
    await consumeRateLimit(ctx, {
      key: `sign:decline:${token}`,
      limit: policy.portalReplyLimit,
      windowMs: policy.portalWindowMinutes * 60_000,
      message: "Too many signing attempts. Wait a few minutes and try again.",
    });
    await ctx.db.patch(request._id, {
      status: "declined",
      declinedAt: Date.now(),
      signatureStatement:
        args.reason?.trim().slice(0, 1_000) || "Declined by signer.",
    });
    await logAudit(ctx, {
      action: "document_declined",
      entity: "signatureRequests",
      entityId: request._id,
      summary: `${request.signerEmail} declined to sign "${request.title}".`,
    });
    if (request.createdBy) {
      await notify(ctx, {
        userId: request.createdBy,
        type: "signature_declined",
        title: `Signature declined: ${request.title}`,
        body:
          args.reason?.trim().slice(0, 180) ||
          `${request.signerName} declined to sign.`,
        link: "/controls",
        priority: "high",
      });
    }
    return true;
  },
});
