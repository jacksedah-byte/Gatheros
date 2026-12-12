import { v } from "convex/values";
import { ConvexError } from "convex/values";
import {
  internalMutation,
  mutation,
  query,
  type QueryCtx,
} from "./_generated/server";
import {
  can,
  capabilities,
  requireAccess,
  requireAccount,
  requireAdmin,
  requireMfa,
  requireViewer,
} from "./lib/access";
import { logAudit, notify } from "./lib/audit";
import { recordAllows } from "./lib/scope";
import { GATHER_ROLES, type GatherRole } from "./schema";
import { canDecideApprovalStep } from "./workflows";

const APPROVAL_MODULES: Record<
  string,
  "finance" | "procurement" | "bd" | "contracts" | "events"
> = {
  invoices: "finance",
  expenses: "finance",
  purchaseOrders: "procurement",
  proposals: "bd",
  contracts: "contracts",
};

export const myAccess = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireAccount(ctx);
    return {
      userId: viewer.userId,
      name: viewer.name,
      email: viewer.user.email ?? null,
      ...capabilities(viewer.role),
    };
  },
});

export const myProfile = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireAccount(ctx);
    const user = await ctx.db.get(viewer.userId);
    if (!user) throw new ConvexError("Your account could not be found.");
    const departmentId = (user as { departmentId?: string }).departmentId;
    const normalizedDepartmentId = departmentId
      ? ctx.db.normalizeId("departments", departmentId)
      : null;
    const department = normalizedDepartmentId
      ? await ctx.db.get(normalizedDepartmentId)
      : null;
    const imageUrl = user.imageStorageId
      ? await ctx.storage.getUrl(user.imageStorageId)
      : null;
    return {
      name: user.name ?? viewer.name,
      email: user.email ?? null,
      imageUrl: imageUrl ?? user.image ?? null,
      title: user.title ?? null,
      department: department?.name ?? user.department ?? null,
      departmentRole:
        (user as { departmentRole?: string }).departmentRole ?? null,
      departmentTitle:
        (user as { departmentTitle?: string }).departmentTitle ?? null,
      phone: user.phone ?? null,
    };
  },
});

export const updateProfile = mutation({
  args: {
    name: v.string(),
    title: v.optional(v.string()),
    phone: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const viewer = await requireViewer(ctx);
    const name = args.name.trim();
    if (!name) throw new ConvexError("Your name cannot be empty.");
    if (name.length > 100) throw new ConvexError("Your name is too long.");
    const title = args.title?.trim() || undefined;
    const phone = args.phone?.trim() || undefined;
    if ([title, phone].some((value) => value && value.length > 120)) {
      throw new ConvexError("Profile fields must be 120 characters or fewer.");
    }
    await ctx.db.patch(viewer.userId, { name, title, phone });
    await logAudit(ctx, {
      action: "profile_update",
      entity: "users",
      entityId: viewer.userId,
      summary: `${name} updated their own profile.`,
      userId: viewer.userId,
      name,
    });
    return { name, title: title ?? null, phone: phone ?? null };
  },
});

export const users = query({
  args: {},
  handler: async (ctx) => {
    await requireAccess(ctx, "admin", "read");
    const [users, departments] = await Promise.all([
      ctx.db.query("users").collect(),
      ctx.db.query("departments").collect(),
    ]);
    const nameOf = new Map(
      users.map((u) => [u._id as string, u.name ?? u.email ?? "Team member"]),
    );
    return await Promise.all(users.map(async (u) => {
      const departmentId =
        (u as { departmentId?: string }).departmentId ?? null;
      return {
        _id: u._id,
        name: u.name ?? "Unnamed user",
        preferredName: u.preferredName ?? null,
        email: u.email ?? null,
        imageUrl: u.imageStorageId
          ? await ctx.storage.getUrl(u.imageStorageId)
          : (u.image ?? null),
        role: (u as { gatherRole?: string }).gatherRole ?? "pending",
        title: u.title ?? null,
        phone: u.phone ?? null,
        departmentId,
        departmentName: departmentId
          ? (departments.find((d) => d._id === departmentId)?.name ?? null)
          : null,
        departmentRole:
          (u as { departmentRole?: string }).departmentRole ?? null,
        departmentTitle:
          (u as { departmentTitle?: string }).departmentTitle ?? null,
        accessScope: (u as { accessScope?: string }).accessScope ?? null,
        disabled: u.disabled ?? null,
        startDate: u.startDate ?? null,
        leaveDate: u.leaveDate ?? null,
        managerName: u.managerId
          ? (nameOf.get(u.managerId as string) ?? null)
          : null,
        lastSeenAt: (u as { lastSeenAt?: number }).lastSeenAt ?? null,
        isAnonymous: u.isAnonymous ?? false,
      };
    }));
  },
});

export const directory = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireViewer(ctx);
    const canSeeEmail = can(viewer.role, "admin", "read");
    const users = await ctx.db.query("users").collect();
    return await Promise.all(
      users.map(async (u) => ({
        _id: u._id,
        name: u.name ?? u.email?.split("@")[0] ?? "Team member",
        imageUrl: u.imageStorageId
          ? await ctx.storage.getUrl(u.imageStorageId)
          : (u.image ?? null),
        // Assignee pickers only need names. Email addresses are personal data and
        // are limited to roles that can administer the user directory.
        email: canSeeEmail ? (u.email ?? null) : null,
      })),
    );
  },
});

export const approvals = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireViewer(ctx);
    const rows = await ctx.db.query("approvals").order("desc").take(100);
    const visible = rows.filter((row) => {
      const moduleName = APPROVAL_MODULES[row.recordType];
      return Boolean(moduleName && can(viewer.role, moduleName, "read"));
    });
    return await Promise.all(
      visible.map(async (row) => {
        const moduleName = APPROVAL_MODULES[row.recordType];
        const current = row.steps?.[row.currentStep ?? 0];
        const allowed = current
          ? await canDecideApprovalStep(ctx, {
              viewerId: viewer.userId,
              viewerRole: viewer.role,
              step: current,
            })
          : Boolean(moduleName && can(viewer.role, moduleName, "write"));
        return {
          ...row,
          canDecide: allowed && row.requestedBy !== viewer.userId,
          currentLabel: current?.label ?? "Approval",
          currentStepNumber: (row.currentStep ?? 0) + 1,
          stepCount: row.steps?.length ?? 1,
        };
      }),
    );
  },
});

export const auditLogs = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    await requireAccess(ctx, "admin", "read");
    return await ctx.db
      .query("auditLogs")
      .order("desc")
      .take(Math.min(args.limit ?? 80, 200));
  },
});

export const automationRules = query({
  args: {},
  handler: async (ctx) => {
    await requireAccess(ctx, "admin", "read");
    const rules = await ctx.db.query("automationRules").collect();
    const executions = await ctx.db
      .query("automationExecutions")
      .order("desc")
      .take(40);
    return { rules, executions };
  },
});

export const toggleAutomation = mutation({
  args: { ruleId: v.id("automationRules") },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    const rule = await ctx.db.get(args.ruleId);
    if (!rule) throw new ConvexError("Automation rule not found.");
    await ctx.db.patch(args.ruleId, { enabled: !rule.enabled });
    await logAudit(ctx, {
      action: "automation_toggle",
      entity: "automationRules",
      entityId: args.ruleId,
      summary: `${rule.name} ${rule.enabled ? "disabled" : "enabled"} by ${viewer.name}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return !rule.enabled;
  },
});

export const settings = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireViewer(ctx);
    const rows = await ctx.db.query("settings").collect();
    const all = can(viewer.role, "admin", "read");
    return rows.filter(
      (r) =>
        !r.key.startsWith("demo_") && (all || SHARED_SETTINGS.includes(r.key)),
    );
  },
});

const GENERAL_SETTINGS = ["company", "approval_thresholds", "workspace_mode"];
// Readable by any member; everything else is for administrators.
const SHARED_SETTINGS = [
  "company",
  "branding",
  "approval_thresholds",
  "workspace_mode",
];

const BRAND_ASSET_KEYS = {
  logo: "logoStorageId",
  favicon: "faviconStorageId",
  icon: "iconStorageId",
} as const;

async function readBranding(ctx: QueryCtx) {
  const row = await ctx.db
    .query("settings")
    .withIndex("by_key", (q) => q.eq("key", "branding"))
    .first();
  const value = (row?.value ?? {}) as Record<string, unknown>;
  const companyRow = await ctx.db
    .query("settings")
    .withIndex("by_key", (q) => q.eq("key", "company"))
    .first();
  const company = (companyRow?.value ?? {}) as Record<string, unknown>;
  const assetUrl = async (key: string) => {
    const id = value[key];
    if (typeof id !== "string") return null;
    try {
      return await ctx.storage.getUrl(id);
    } catch {
      return null;
    }
  };
  const studioAssetUrl = async (slot: string) => {
    const row = await ctx.db
      .query("studioAssets")
      .withIndex("by_slot", (q) => q.eq("slot", slot))
      .order("desc")
      .first();
    if (!row) return null;
    try {
      return await ctx.storage.getUrl(row.storageId);
    } catch {
      return null;
    }
  };
  const [
    primaryLogo,
    circularLogo,
    reversedLogo,
    favicon32,
    appleTouch,
    icon192,
    icon512,
    maskable512,
    emailHeader,
    socialShare,
  ] = await Promise.all([
    studioAssetUrl("primary_logo"),
    studioAssetUrl("circular_logo"),
    studioAssetUrl("reversed_logo"),
    studioAssetUrl("favicon_32"),
    studioAssetUrl("apple_touch_180"),
    studioAssetUrl("icon_192"),
    studioAssetUrl("icon_512"),
    studioAssetUrl("icon_maskable_512"),
    studioAssetUrl("email_header"),
    studioAssetUrl("social_share"),
  ]);
  return {
    appName:
      typeof value.appName === "string" && value.appName.trim()
        ? value.appName
        : "GatherOS",
    companyName:
      typeof value.companyName === "string" && value.companyName.trim()
        ? value.companyName
        : typeof company.name === "string" && company.name.trim()
          ? company.name
          : "The Gathering & Co.",
    tagline:
      typeof value.tagline === "string" && value.tagline.trim()
        ? value.tagline
        : "Enterprise operations & event management",
    logoUrl: primaryLogo ?? (await assetUrl("logoStorageId")),
    faviconUrl: favicon32 ?? (await assetUrl("faviconStorageId")),
    iconUrl: icon512 ?? (await assetUrl("iconStorageId")),
    primaryLogoUrl: primaryLogo,
    circularLogoUrl: circularLogo,
    reversedLogoUrl: reversedLogo,
    favicon32Url: favicon32,
    appleTouchUrl: appleTouch,
    icon192Url: icon192,
    icon512Url: icon512,
    maskable512Url: maskable512,
    emailHeaderUrl: emailHeader,
    socialShareUrl: socialShare,
    updatedAt: typeof row?.updatedAt === "number" ? row.updatedAt : null,
  };
}

/** Public identity only — no records, permissions or sensitive settings. */
export const publicBranding = query({
  args: {},
  handler: async (ctx) => await readBranding(ctx),
});

export const updateBranding = mutation({
  args: {
    appName: v.string(),
    companyName: v.optional(v.string()),
    tagline: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    const appName = args.appName.trim();
    if (!appName) throw new ConvexError("Application name is required.");
    if (appName.length > 60)
      throw new ConvexError("Application name must be 60 characters or fewer.");
    const companyName = (args.companyName ?? "The Gathering & Co.").trim();
    const tagline = (args.tagline ?? "").trim();
    if (companyName.length > 80)
      throw new ConvexError("Company name must be 80 characters or fewer.");
    if (tagline.length > 120)
      throw new ConvexError("Tagline must be 120 characters or fewer.");

    const existing = await ctx.db
      .query("settings")
      .withIndex("by_key", (q) => q.eq("key", "branding"))
      .first();
    const next = {
      ...((existing?.value as Record<string, unknown> | undefined) ?? {}),
      appName,
      companyName,
      tagline,
    };
    if (existing) {
      await ctx.db.patch(existing._id, { value: next, updatedAt: Date.now() });
    } else {
      await ctx.db.insert("settings", {
        key: "branding",
        value: next,
        updatedAt: Date.now(),
      });
    }
    await logAudit(ctx, {
      action: "branding_updated",
      entity: "settings",
      entityId: "branding",
      summary: `Workspace branding updated by ${viewer.name}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return await readBranding(ctx);
  },
});

export const generateBrandUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

export const setBrandAsset = mutation({
  args: {
    kind: v.union(v.literal("logo"), v.literal("favicon"), v.literal("icon")),
    storageId: v.union(v.id("_storage"), v.null()),
  },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    if (args.storageId) {
      const metadata = await ctx.db.system.get("_storage", args.storageId);
      if (!metadata) {
        throw new ConvexError(
          "The uploaded image could not be found. Upload it again.",
        );
      }
      if (!metadata.contentType?.startsWith("image/")) {
        await ctx.storage.delete(args.storageId);
        throw new ConvexError(
          "Brand assets must be image files (SVG, PNG, JPEG or WebP).",
        );
      }
      if (metadata.size > 2 * 1024 * 1024) {
        await ctx.storage.delete(args.storageId);
        throw new ConvexError("Brand images must be 2 MB or smaller.");
      }
    }
    const existing = await ctx.db
      .query("settings")
      .withIndex("by_key", (q) => q.eq("key", "branding"))
      .first();
    const previous = (existing?.value ?? {}) as Record<string, unknown>;
    const field = BRAND_ASSET_KEYS[args.kind];
    const next = { ...previous };
    if (args.storageId) next[field] = args.storageId;
    else delete next[field];
    if (existing) {
      await ctx.db.patch(existing._id, { value: next, updatedAt: Date.now() });
    } else {
      await ctx.db.insert("settings", {
        key: "branding",
        value: next,
        updatedAt: Date.now(),
      });
    }
    const previousId = previous[field];
    const stillReferenced =
      previousId === args.storageId ||
      Object.entries(next).some(
        ([key, value]) => key !== field && value === previousId,
      );
    if (typeof previousId === "string" && !stillReferenced) {
      try {
        await ctx.storage.delete(previousId as never);
      } catch {
        // The previous file may already have been removed; the new brand asset is still valid.
      }
    }
    await logAudit(ctx, {
      action: args.storageId
        ? "branding_asset_uploaded"
        : "branding_asset_reset",
      entity: "settings",
      entityId: "branding",
      summary: `${args.kind} ${args.storageId ? "updated" : "reset to default"} by ${viewer.name}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return await readBranding(ctx);
  },
});

const AVATAR_MAX_BYTES = 5 * 1024 * 1024;

/** A short-lived upload URL for the signed-in user's profile photo. */
export const createAvatarUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireViewer(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

/** Store a profile photo for the signed-in user. */
export const setAvatar = mutation({
  args: { storageId: v.id("_storage") },
  handler: async (ctx, args) => {
    const viewer = await requireViewer(ctx);
    const user = await ctx.db.get(viewer.userId);
    if (!user) throw new ConvexError("Your account could not be found.");
    const metadata = await ctx.db.system.get("_storage", args.storageId);
    if (!metadata) {
      throw new ConvexError("The uploaded photo could not be found. Try again.");
    }
    if (!metadata.contentType?.startsWith("image/")) {
      await ctx.storage.delete(args.storageId);
      throw new ConvexError("Profile photos must be JPG, PNG, WebP or GIF files.");
    }
    if (metadata.size > AVATAR_MAX_BYTES) {
      await ctx.storage.delete(args.storageId);
      throw new ConvexError("Profile photos must be 5 MB or smaller.");
    }
    const previous = (user as { imageStorageId?: string }).imageStorageId;
    const url = await ctx.storage.getUrl(args.storageId);
    await ctx.db.patch(viewer.userId, {
      imageStorageId: args.storageId,
      image: url ?? undefined,
    });
    if (previous && previous !== args.storageId) {
      try {
        await ctx.storage.delete(previous as never);
      } catch {
        // The older file may already be gone; the new photo is still valid.
      }
    }
    await logAudit(ctx, {
      action: "avatar_updated",
      entity: "users",
      entityId: viewer.userId,
      summary: `${viewer.name} updated their profile photo.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return { imageUrl: url };
  },
});

/** Remove the signed-in user's profile photo. */
export const removeAvatar = mutation({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireViewer(ctx);
    const user = await ctx.db.get(viewer.userId);
    if (!user) throw new ConvexError("Your account could not be found.");
    const previous = (user as { imageStorageId?: string }).imageStorageId;
    await ctx.db.patch(viewer.userId, {
      imageStorageId: undefined,
      image: undefined,
    });
    if (previous) {
      try {
        await ctx.storage.delete(previous as never);
      } catch {
        // Already removed.
      }
    }
    await logAudit(ctx, {
      action: "avatar_removed",
      entity: "users",
      entityId: viewer.userId,
      summary: `${viewer.name} removed their profile photo.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return true;
  },
});

export const setUserRole = mutation({
  args: { userId: v.id("users"), role: v.string() },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    if (!(GATHER_ROLES as readonly string[]).includes(args.role)) {
      throw new ConvexError("Unknown role.");
    }
    if (args.userId === viewer.userId) {
      throw new ConvexError(
        "You cannot change your own role. Ask another administrator.",
      );
    }
    const target = await ctx.db.get(args.userId);
    if (!target) throw new ConvexError("User not found.");
    if (target.isAnonymous && args.role === "super_admin") {
      throw new ConvexError(
        "Anonymous evaluation users cannot be made super administrators. Sign in with a verified email first.",
      );
    }
    await ctx.db.patch(args.userId, { gatherRole: args.role as never });
    await notify(ctx, {
      userId: args.userId as string,
      type: "access_role",
      title: "Your access role changed",
      body: `Your workspace role is now ${capabilities(args.role as GatherRole).label}. Open your position to review what the role can access.`,
      link: "/notifications",
      priority: "high",
    });
    await logAudit(ctx, {
      action: "role_changed",
      entity: "users",
      entityId: args.userId,
      summary: `${target.name ?? target.email ?? "User"} role changed to ${args.role} by ${viewer.name}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return true;
  },
});

export const updateSetting = mutation({
  args: { key: v.string(), value: v.any() },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    // Security, operations and branding settings have their own mutations with
    // their own validation; this one only takes the general workspace keys.
    if (!GENERAL_SETTINGS.includes(args.key)) {
      throw new ConvexError("This setting cannot be changed here.");
    }
    if (args.key === "approval_thresholds") {
      const thresholds = Object.values(
        (args.value ?? {}) as Record<string, unknown>,
      );
      if (
        thresholds.some(
          (n) => typeof n !== "number" || !Number.isFinite(n) || n < 0,
        )
      ) {
        throw new ConvexError(
          "Approval thresholds must be zero or a positive amount.",
        );
      }
    }
    const existing = await ctx.db
      .query("settings")
      .withIndex("by_key", (q) => q.eq("key", args.key))
      .first();
    if (existing) {
      await ctx.db.patch(existing._id, {
        value: args.value,
        updatedAt: Date.now(),
      });
    } else {
      await ctx.db.insert("settings", {
        key: args.key,
        value: args.value,
        updatedAt: Date.now(),
      });
    }
    await logAudit(ctx, {
      action: "setting_updated",
      entity: "settings",
      entityId: args.key,
      summary: `Setting "${args.key}" updated by ${viewer.name}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return true;
  },
});

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireAccess(ctx, "knowledge", "write");
    return await ctx.storage.generateUploadUrl();
  },
});

export const attachDocument = mutation({
  args: {
    storageId: v.id("_storage"),
    name: v.string(),
    category: v.string(),
    folder: v.optional(v.string()),
    confidential: v.optional(v.boolean()),
    size: v.optional(v.number()),
    mimeType: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const viewer = await requireAccess(ctx, "knowledge", "write");
    const name = args.name.trim();
    if (!name) throw new ConvexError("Document name is required.");
    const documentId = await ctx.db.insert("documents", {
      name,
      category: args.category,
      folder: args.folder ?? "General",
      tags: [args.category.toLowerCase()],
      storageId: args.storageId,
      mimeType: args.mimeType,
      size: args.size,
      ownerId: viewer.userId as never,
      approvalStatus: "draft",
      version: 1,
      confidential: args.confidential ?? false,
      createdAt: Date.now(),
      createdBy: viewer.userId as never,
    });
    await ctx.db.insert("documentVersions", {
      documentId,
      version: 1,
      storageId: args.storageId,
      notes: "Initial upload.",
      createdAt: Date.now(),
      createdBy: viewer.userId as never,
    });
    await logAudit(ctx, {
      action: "upload",
      entity: "documents",
      entityId: documentId,
      summary: `Document "${name}" uploaded to ${args.category}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return documentId;
  },
});

export const documentUrl = query({
  args: { documentId: v.id("documents") },
  handler: async (ctx, args) => {
    const viewer = await requireAccess(ctx, "knowledge", "read");
    const doc = await ctx.db.get(args.documentId);
    if (!doc) return null;
    if ((doc as { trashedAt?: number }).trashedAt) return null;
    if (!(await recordAllows(ctx, viewer, "documents", doc))) {
      throw new ConvexError("This document is outside your assigned scope.");
    }
    if (
      doc.confidential &&
      !can(viewer.role, "knowledge", "write") &&
      !can(viewer.role, "admin", "read")
    ) {
      throw new ConvexError(
        "This document is marked confidential and your role cannot access it.",
      );
    }
    if (!doc.storageId) return null;
    return await ctx.storage.getUrl(doc.storageId);
  },
});

/** Set the line manager, buddy and employment dates for an account. */
export const setUserPlacement = mutation({
  args: {
    userId: v.id("users"),
    managerId: v.optional(v.union(v.id("users"), v.null())),
    buddyId: v.optional(v.union(v.id("users"), v.null())),
    startDate: v.optional(v.union(v.number(), v.null())),
    leaveDate: v.optional(v.union(v.number(), v.null())),
  },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    const target = await ctx.db.get(args.userId);
    if (!target) throw new ConvexError("User not found.");
    if (args.managerId === args.userId || args.buddyId === args.userId) {
      throw new ConvexError("A person cannot be their own manager or buddy.");
    }
    await ctx.db.patch(args.userId, {
      managerId: args.managerId ?? undefined,
      buddyId: args.buddyId ?? undefined,
      startDate: args.startDate ?? undefined,
      leaveDate: args.leaveDate ?? undefined,
    });
    await logAudit(ctx, {
      action: "user_placement_updated",
      entity: "users",
      entityId: args.userId,
      summary: `Placement details for ${target.name ?? target.email ?? "user"} updated by ${viewer.name}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return true;
  },
});

/** Close accounts whose leave date has passed. Runs from the daily cron. */
export const deactivateLeavers = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const users = await ctx.db.query("users").collect();
    let closed = 0;
    for (const user of users) {
      if (!user.leaveDate || user.leaveDate > now || user.disabled) continue;
      if (user.gatherRole === "super_admin") continue;
      await ctx.db.patch(user._id, {
        disabled: "Leave date reached",
        gatherRole: "pending",
        accessScope: "own",
      });
      await notify(ctx, {
        userId: user._id as string,
        type: "access_ended",
        title: "Your GatherOS access has ended",
        body: "Your leave date has passed, so the account is now closed. Contact a super administrator if this is a mistake.",
        link: "/auth",
        priority: "high",
      });
      await logAudit(ctx, {
        action: "account_closed_on_leave_date",
        entity: "users",
        entityId: user._id,
        summary: `${user.name ?? user.email ?? "User"} closed automatically on the leave date.`,
        name: "System",
      });
      closed += 1;
    }
    return { closed };
  },
});
