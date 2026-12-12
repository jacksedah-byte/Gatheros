import { ConvexError, v } from "convex/values";
import { api } from "./_generated/api";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { internalQuery, mutation, query } from "./_generated/server";
import {
  capabilities,
  requireAccess,
  requireAdmin,
  requireMfa,
} from "./lib/access";
import { isFounderAdminEmail } from "./lib/admins";
import { logAudit, notify } from "./lib/audit";
import { consumeRateLimit } from "./lib/rateLimit";
import {
  ACCESS_SCOPES,
  GATHER_ROLES,
  type GatherRole,
} from "./schema";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DAY = 86_400_000;
const DEFAULT_INVITE_DAYS = 30;

/** Domains an administrator allows for new invitations, when the list is set. */
async function allowedDomains(ctx: QueryCtx | MutationCtx) {
  const policy = await ctx.db
    .query("settings")
    .withIndex("by_key", (q) => q.eq("key", "access_policy"))
    .first();
  const value = (policy?.value ?? {}) as { allowedDomains?: unknown };
  if (!Array.isArray(value.allowedDomains)) return [];
  return value.allowedDomains
    .map((domain) => String(domain).trim().toLowerCase())
    .filter(Boolean);
}

async function requireAllowedDomain(ctx: MutationCtx, email: string) {
  const domains = await allowedDomains(ctx);
  if (!domains.length) return;
  const domain = email.split("@")[1] ?? "";
  if (!domains.includes(domain)) {
    throw new ConvexError(
      `This workspace only invites addresses at ${domains.join(", ")}.`,
    );
  }
}

function inviteExpiry(days: number | undefined) {
  const span = Math.min(Math.max(days ?? DEFAULT_INVITE_DAYS, 1), 365);
  return Date.now() + span * DAY;
}

export const ACCESS_REQUEST_STATUSES = [
  "pending",
  "approved",
  "rejected",
] as const;

function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

function requireEmail(value: string) {
  const email = normalizeEmail(value);
  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    throw new ConvexError("Enter a valid email address.");
  }
  return email;
}

function requireRole(value: string): GatherRole {
  if (!(GATHER_ROLES as readonly string[]).includes(value) || value === "pending") {
    throw new ConvexError("Choose a valid workspace role.");
  }
  return value as GatherRole;
}

function requireScope(value: string) {
  if (!(ACCESS_SCOPES as readonly string[]).includes(value)) {
    throw new ConvexError("Choose a valid access scope.");
  }
  return value;
}

async function findUserByEmail(ctx: QueryCtx | MutationCtx, email: string) {
  return await ctx.db
    .query("users")
    .withIndex("email", (q) => q.eq("email", email))
    .first();
}

async function findRequestByEmail(ctx: QueryCtx | MutationCtx, email: string) {
  return await ctx.db
    .query("accessRequests")
    .withIndex("by_email", (q) => q.eq("email", email))
    .first();
}

async function validateDepartment(
  ctx: QueryCtx | MutationCtx,
  departmentId?: string,
) {
  if (!departmentId) return undefined;
  const normalized = ctx.db.normalizeId("departments", departmentId);
  if (!normalized || !(await ctx.db.get(normalized))) {
    throw new ConvexError("Choose a valid department.");
  }
  return normalized as string;
}

async function notifyRequester(
  ctx: MutationCtx,
  args: {
    user: { _id: string; name?: string | null; email?: string | null } | null;
    approved: boolean;
    role?: string;
    reason?: string;
  },
) {
  if (!args.user) return;
  const role = args.role ? capabilities(args.role as GatherRole).label : null;
  await notify(ctx, {
    userId: args.user._id as never,
    type: args.approved ? "access_approved" : "access_rejected",
    title: args.approved ? "Workspace access approved" : "Workspace access declined",
    body: args.approved
      ? `Your access has been approved as ${role ?? "a team member"}. Sign in again to open your workspace.`
      : (args.reason?.trim() ||
        "A super administrator declined this access request. Contact them if you believe this is a mistake."),
    link: args.approved ? "/dashboard" : "/auth",
    priority: "high",
  });
}

/**
 * Called by the email provider before a sign-in code is sent. Keeping this in
 * an internal query means the public HTTP bridge can decide whether the
 * address is allowed without exposing the directory.
 */
export const checkEmail = internalQuery({
  args: { email: v.string() },
  handler: async (ctx, args) => {
    const email = normalizeEmail(args.email);
    if (!EMAIL_PATTERN.test(email)) return { allowed: false, status: "invalid" };

    const user = await findUserByEmail(ctx, email);
    const request = await findRequestByEmail(ctx, email);

    if (user?.disabled) return { allowed: false, status: "disabled" };
    // The founder addresses are named in lib/admins.ts, so they never wait for
    // an approval that only they could give.
    if (isFounderAdminEmail(email)) return { allowed: true, status: "admin" };
    if (user?.gatherRole && user.gatherRole !== "pending") {
      return { allowed: true, status: "active" };
    }
    if (request?.status === "approved") {
      // An invite that was never used can expire. The person then needs a new
      // invite before another sign-in code is issued.
      if (request.expiresAt && request.expiresAt < Date.now()) {
        return { allowed: false, status: "expired" };
      }
      return { allowed: true, status: "approved" };
    }
    if (request?.status === "revoked") {
      return { allowed: false, status: "revoked" };
    }
    if (request?.status === "rejected") {
      return { allowed: false, status: "rejected" };
    }
    if (request?.status === "pending") {
      // Existing accounts may sign in to see the waiting screen. A brand-new
      // address waits for approval before it receives a code.
      return { allowed: Boolean(user), status: "pending" };
    }

    // Preserve first-run setup on a fresh deployment. Once there is more than
    // one account, a missing super administrator is a repair job, not an open
    // invitation for the next email address that arrives.
    const emailUsers = await ctx.db
      .query("users")
      .collect()
      .then((rows) => rows.filter((row) => row.email && !row.isAnonymous));
    if (emailUsers.length === 0) {
      return { allowed: true, status: "bootstrap" };
    }

    return { allowed: false, status: "none" };
  },
});

/**
 * Public request path. A visitor can ask for access without receiving a code.
 * Super administrators see the request in CMS → Access and in Notifications.
 */
export const requestAccess = mutation({
  args: {
    email: v.string(),
    name: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const email = requireEmail(args.email);
    const name = args.name?.trim().slice(0, 100) || undefined;

    await consumeRateLimit(ctx, {
      key: `access_request:${email}`,
      limit: 3,
      windowMs: DAY,
      message: "Too many access requests for this email. Try again tomorrow.",
    });
    await consumeRateLimit(ctx, {
      key: "access_request:global",
      limit: 30,
      windowMs: 3_600_000,
      message: "Too many access requests right now. Try again later.",
    });

    const user = await findUserByEmail(ctx, email);
    if (user?.gatherRole && user.gatherRole !== "pending" && !user.disabled) {
      return { status: "active" as const };
    }
    if (user?.disabled) {
      throw new ConvexError(
        "This account is disabled. Contact a super administrator.",
      );
    }
    if (isFounderAdminEmail(email)) return { status: "active" as const };

    const existing = await findRequestByEmail(ctx, email);
    if (existing?.status === "approved") {
      return { status: "approved" as const };
    }
    if (existing?.status === "pending") {
      return { status: "pending" as const };
    }

    const now = Date.now();
    if (existing) {
      await ctx.db.patch(existing._id, {
        name: name ?? existing.name,
        status: "pending",
        userId: user?._id,
        requestedAt: now,
        reviewedBy: undefined,
        reviewedAt: undefined,
        note: undefined,
        lastNotifiedAt: now,
      });
    } else {
      await ctx.db.insert("accessRequests", {
        email,
        name,
        status: "pending",
        userId: user?._id,
        requestedAt: now,
        lastNotifiedAt: now,
      });
    }

    await notify(ctx, {
      audienceRole: "super_admin",
      type: "access_request",
      title: "New access request",
      body: `${name ?? email} is asking for workspace access. Review the request, assign a role and scope, then approve or decline it. No sign-in code is sent before approval.`,
      link: "/cms?tab=access",
      priority: "high",
    });
    await logAudit(ctx, {
      action: "access_requested",
      entity: "accessRequests",
      entityId: email,
      summary: `${name ?? email} requested workspace access.`,
      name: name ?? email,
    });

    return { status: "pending" as const };
  },
});

export const listAccessRequests = query({
  args: {},
  handler: async (ctx) => {
    await requireAccess(ctx, "admin", "read");
    const [requests, users] = await Promise.all([
      ctx.db.query("accessRequests").order("desc").take(200),
      ctx.db.query("users").collect(),
    ]);
    const byEmail = new Map(
      users
        .filter((user) => user.email)
        .map((user) => [String(user.email).toLowerCase(), user]),
    );
    return requests.map((request) => {
      const user = byEmail.get(request.email);
      return {
        ...request,
        userExists: Boolean(user),
        accountRole: (user?.gatherRole as string | undefined) ?? null,
        accountDisabled: Boolean(user?.disabled),
      };
    });
  },
});

/** Pre-approve an email so the person receives a code before their first sign-in. */
export const inviteAccess = mutation({
  args: {
    email: v.string(),
    name: v.optional(v.string()),
    role: v.string(),
    accessScope: v.string(),
    departmentId: v.optional(v.string()),
    note: v.optional(v.string()),
    expiresInDays: v.optional(v.number()),
    sendEmail: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    const email = requireEmail(args.email);
    await requireAllowedDomain(ctx, email);
    const role = requireRole(args.role);
    const accessScope = requireScope(args.accessScope);
    const departmentId = await validateDepartment(ctx, args.departmentId);
    if (accessScope === "department" && !departmentId) {
      throw new ConvexError(
        "Choose a department for department-scoped access.",
      );
    }
    const name = args.name?.trim().slice(0, 100) || undefined;
    const note = args.note?.trim().slice(0, 500) || undefined;
    const user = await findUserByEmail(ctx, email);
    if (user && user._id === viewer.userId) {
      throw new ConvexError("You cannot change your own access here.");
    }

    const now = Date.now();
    const existing = await findRequestByEmail(ctx, email);
    const values = {
      email,
      name: name ?? existing?.name,
      status: "approved",
      role,
      accessScope,
      departmentId,
      note,
      userId: user?._id,
      requestedAt: existing?.requestedAt ?? now,
      reviewedBy: viewer.userId,
      reviewedAt: now,
      lastNotifiedAt: now,
      expiresAt: inviteExpiry(args.expiresInDays),
      revokedAt: undefined,
      revokedBy: undefined,
    } as const;
    if (existing) await ctx.db.patch(existing._id, values);
    else await ctx.db.insert("accessRequests", values);

    if (user) {
      await ctx.db.patch(user._id, {
        gatherRole: role as never,
        accessScope: accessScope as never,
        departmentId: departmentId as never,
        accessReviewedAt: now,
      });
      await notifyRequester(ctx, { user, approved: true, role });
    }

    await logAudit(ctx, {
      action: "access_approved",
      entity: "accessRequests",
      entityId: email,
      summary: `${email} was pre-approved as ${capabilities(role).label} with ${accessScope} scope by ${viewer.name}.`,
      userId: viewer.userId,
      name: viewer.name,
    });

    // The invite is only useful when the person receives it. The queued email
    // leaves from the official workspace sender through the delivery queue.
    if (args.sendEmail !== false) {
      const siteUrl = (
        process.env.SITE_URL ?? "https://thegatheringandco.online"
      ).replace(/\/$/, "");
      await ctx.db.insert("outboxMessages", {
        channel: "email",
        to: email,
        subject: "You are invited to GatherOS",
        body: [
          `Hello${name ? ` ${name}` : ""},`,
          `${viewer.name} invited you to GatherOS, the internal workspace of The Gathering & Co.`,
          `Your access is approved as ${capabilities(role).label}.`,
          `Sign in at ${siteUrl}/auth with this email address. GatherOS will email you a one-time sign-in code.`,
          "If you were not expecting this invitation, ignore this email.",
        ].join("\n\n"),
        status: "queued",
        userId: user?._id as never,
        templateKey: "access_invite",
        attempts: 0,
        createdAt: now,
        createdBy: viewer.userId as never,
      });
    }
    return true;
  },
});

export const approveAccess = mutation({
  args: {
    requestId: v.id("accessRequests"),
    role: v.string(),
    accessScope: v.string(),
    departmentId: v.optional(v.string()),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    const request = await ctx.db.get(args.requestId);
    if (!request) throw new ConvexError("Access request not found.");
    if (request.status !== "pending") {
      throw new ConvexError("This access request has already been reviewed.");
    }
    const role = requireRole(args.role);
    const accessScope = requireScope(args.accessScope);
    const departmentId = await validateDepartment(ctx, args.departmentId);
    if (accessScope === "department" && !departmentId) {
      throw new ConvexError(
        "Choose a department for department-scoped access.",
      );
    }
    const note = args.note?.trim().slice(0, 500) || undefined;
    const user = await findUserByEmail(ctx, request.email);
    if (user && user._id === viewer.userId) {
      throw new ConvexError("You cannot change your own access here.");
    }
    const now = Date.now();

    await ctx.db.patch(request._id, {
      status: "approved",
      role,
      accessScope,
      departmentId,
      note,
      userId: user?._id,
      reviewedBy: viewer.userId,
      reviewedAt: now,
    });
    if (user) {
      await ctx.db.patch(user._id, {
        gatherRole: role as never,
        accessScope: accessScope as never,
        departmentId: departmentId as never,
        accessReviewedAt: now,
      });
      await notifyRequester(ctx, { user, approved: true, role });
    }

    await logAudit(ctx, {
      action: "access_approved",
      entity: "accessRequests",
      entityId: request._id,
      summary: `${request.email} approved as ${capabilities(role).label} with ${accessScope} scope by ${viewer.name}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return true;
  },
});

export const rejectAccess = mutation({
  args: {
    requestId: v.id("accessRequests"),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    const request = await ctx.db.get(args.requestId);
    if (!request) throw new ConvexError("Access request not found.");
    if (request.status !== "pending") {
      throw new ConvexError("This access request has already been reviewed.");
    }
    const note = args.note?.trim().slice(0, 500) || undefined;
    const now = Date.now();
    await ctx.db.patch(request._id, {
      status: "rejected",
      note,
      reviewedBy: viewer.userId,
      reviewedAt: now,
    });
    const user = await findUserByEmail(ctx, request.email);
    if (user) {
      await notifyRequester(ctx, { user, approved: false, reason: note });
    }
    await logAudit(ctx, {
      action: "access_rejected",
      entity: "accessRequests",
      entityId: request._id,
      summary: `${request.email} access request declined by ${viewer.name}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return true;
  },
});

/** Domains the workspace allows on new invitations. Empty means any domain. */
export const accessPolicy = query({
  args: {},
  handler: async (ctx) => {
    await requireAccess(ctx, "admin", "read");
    return { allowedDomains: await allowedDomains(ctx) };
  },
});

export const setAccessPolicy = mutation({
  args: { allowedDomains: v.array(v.string()) },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    const domains = args.allowedDomains
      .map((domain) => domain.trim().toLowerCase().replace(/^@/, ""))
      .filter(Boolean)
      .slice(0, 20);
    const invalid = domains.find(
      (domain) => !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain),
    );
    if (invalid) {
      throw new ConvexError(`"${invalid}" is not a valid email domain.`);
    }
    const existing = await ctx.db
      .query("settings")
      .withIndex("by_key", (q) => q.eq("key", "access_policy"))
      .first();
    const value = {
      ...((existing?.value ?? {}) as Record<string, unknown>),
      allowedDomains: domains,
    };
    if (existing) {
      await ctx.db.patch(existing._id, { value, updatedAt: Date.now() });
    } else {
      await ctx.db.insert("settings", {
        key: "access_policy",
        value,
        updatedAt: Date.now(),
      });
    }
    await logAudit(ctx, {
      action: "access_policy_updated",
      entity: "settings",
      entityId: "access_policy",
      summary: domains.length
        ? `Invitation domains set to ${domains.join(", ")} by ${viewer.name}.`
        : `Invitation domain limit cleared by ${viewer.name}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return domains;
  },
});

/** Invite many addresses at once from a pasted list. */
export const bulkInvite = mutation({
  args: {
    emails: v.string(),
    role: v.string(),
    accessScope: v.string(),
    departmentId: v.optional(v.string()),
    note: v.optional(v.string()),
    expiresInDays: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    const rows = args.emails
      .split(/[\s,;]+/)
      .map((row) => row.trim().toLowerCase())
      .filter(Boolean);
    const unique = [...new Set(rows)].slice(0, 50);
    if (!unique.length) {
      throw new ConvexError("Paste at least one email address.");
    }
    const failed: { email: string; error: string }[] = [];
    let invited = 0;
    for (const email of unique) {
      try {
        await ctx.runMutation(api.access.inviteAccess, {
          email,
          role: args.role,
          accessScope: args.accessScope,
          departmentId: args.departmentId,
          note: args.note,
          expiresInDays: args.expiresInDays,
        });
        invited += 1;
      } catch (error) {
        failed.push({
          email,
          error:
            error instanceof Error ? error.message : "Could not invite this address.",
        });
      }
    }
    return { invited, failed };
  },
});

/** Queue the invite email again for an approved address. */
export const resendInvite = mutation({
  args: { requestId: v.id("accessRequests") },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    const request = await ctx.db.get(args.requestId);
    if (!request) throw new ConvexError("Invite not found.");
    if (request.status !== "approved") {
      throw new ConvexError("Only an approved invite can be sent again.");
    }
    const siteUrl = (
      process.env.SITE_URL ?? "https://thegatheringandco.online"
    ).replace(/\/$/, "");
    const user = await findUserByEmail(ctx, request.email);
    const roleLabel = request.role
      ? capabilities(request.role as GatherRole).label
      : "team member";
    await ctx.db.insert("outboxMessages", {
      channel: "email",
      to: request.email,
      subject: "You are invited to GatherOS",
      body: [
        `Hello${request.name ? ` ${request.name}` : ""},`,
        `${viewer.name} sent your GatherOS invitation again.`,
        `Your access is approved as ${roleLabel}.`,
        `Sign in at ${siteUrl}/auth with this email address. GatherOS will email you a one-time sign-in code.`,
        "If you were not expecting this invitation, ignore this email.",
      ].join("\n\n"),
      status: "queued",
      userId: user?._id as never,
      templateKey: "access_invite",
      attempts: 0,
      createdAt: Date.now(),
      createdBy: viewer.userId as never,
    });
    await ctx.db.patch(args.requestId, {
      lastNotifiedAt: Date.now(),
      expiresAt: request.expiresAt ?? inviteExpiry(undefined),
    });
    await logAudit(ctx, {
      action: "access_invite_resent",
      entity: "accessRequests",
      entityId: args.requestId,
      summary: `Invite email sent again to ${request.email} by ${viewer.name}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return true;
  },
});

/** Close an invite so the address can no longer sign in with it. */
export const revokeInvite = mutation({
  args: { requestId: v.id("accessRequests") },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    const request = await ctx.db.get(args.requestId);
    if (!request) throw new ConvexError("Invite not found.");
    if (request.status === "revoked") return true;
    await ctx.db.patch(args.requestId, {
      status: "revoked",
      revokedAt: Date.now(),
      revokedBy: viewer.userId,
    });
    const user = await findUserByEmail(ctx, request.email);
    if (user) {
      await notify(ctx, {
        userId: user._id as never,
        type: "access_revoked",
        title: "Your workspace invitation was withdrawn",
        body: "A super administrator withdrew the invitation. Contact them if you believe this is a mistake.",
        link: "/auth",
        priority: "high",
      });
    }
    await logAudit(ctx, {
      action: "access_revoked",
      entity: "accessRequests",
      entityId: args.requestId,
      summary: `Invitation for ${request.email} withdrawn by ${viewer.name}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return true;
  },
});
