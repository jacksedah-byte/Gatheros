import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireAccess, requireAdmin, requireMfa } from "./lib/access";
import { logAudit, notify } from "./lib/audit";
import { GATHER_ROLES } from "./schema";

const APPROVAL_RECORD_TYPES = [
  "invoices",
  "expenses",
  "purchaseOrders",
  "proposals",
  "contracts",
] as const;

const stepValidator = v.object({
  label: v.string(),
  approverRole: v.optional(v.string()),
  approverId: v.optional(v.string()),
  slaHours: v.number(),
});

export const accessData = query({
  args: {},
  handler: async (ctx) => {
    await requireAccess(ctx, "admin", "read");
    const [
      users,
      departments,
      delegations,
      grants,
      runs,
      items,
      factors,
      policy,
    ] = await Promise.all([
      ctx.db.query("users").collect(),
      ctx.db.query("departments").collect(),
      ctx.db.query("accessDelegations").order("desc").take(60),
      ctx.db.query("temporaryAccessGrants").order("desc").take(60),
      ctx.db.query("accessReviewRuns").order("desc").take(20),
      ctx.db.query("accessReviewItems").order("desc").take(300),
      ctx.db.query("mfaFactors").collect(),
      ctx.db
        .query("settings")
        .withIndex("by_key", (q) => q.eq("key", "security_policy"))
        .first(),
    ]);
    return {
      users: users
        .filter((user) => !user.isAnonymous)
        .map((user) => {
          const departmentId = (user as { departmentId?: string }).departmentId;
          return {
            _id: user._id,
            name: user.name ?? user.email ?? "Team member",
            email: user.email ?? null,
            role: (user as { gatherRole?: string }).gatherRole ?? "pending",
            accessScope: (user as { accessScope?: string }).accessScope ?? null,
            departmentId: departmentId ?? null,
            departmentName: departmentId
              ? (departments.find(
                  (department) => department._id === departmentId,
                )?.name ?? null)
              : null,
            departmentRole:
              (user as { departmentRole?: string }).departmentRole ?? null,
            departmentTitle:
              (user as { departmentTitle?: string }).departmentTitle ?? null,
            disabled: Boolean((user as { disabled?: string }).disabled),
            lastSeenAt: user.lastSeenAt ?? null,
            accessReviewedAt:
              (user as { accessReviewedAt?: number }).accessReviewedAt ?? null,
            mfaEnrolled: factors.some(
              (factor) =>
                factor.userId === user._id && Boolean(factor.confirmedAt),
            ),
          };
        }),
      departments: departments.map((department) => ({
        _id: department._id,
        name: department.name,
        code: department.code,
      })),
      delegations: delegations.map((delegation) => ({
        ...delegation,
        delegatorName:
          users.find((user) => user._id === delegation.delegatorId)?.name ??
          "Team member",
        delegateName:
          users.find((user) => user._id === delegation.delegateId)?.name ??
          "Team member",
      })),
      grants: grants.map((grant) => ({
        ...grant,
        userName:
          users.find((user) => user._id === grant.userId)?.name ??
          "Team member",
      })),
      runs,
      items: items.map((item) => ({
        ...item,
        userName:
          item.userName ??
          users.find((user) => user._id === item.userId)?.name ??
          "Team member",
      })),
      securityPolicy: {
        requireMfaForPrivileged: Boolean(
          (policy?.value as { requireMfaForPrivileged?: boolean } | undefined)
            ?.requireMfaForPrivileged,
        ),
      },
    };
  },
});

export const setUserAccess = mutation({
  args: {
    userId: v.id("users"),
    accessScope: v.union(
      v.literal("all"),
      v.literal("department"),
      v.literal("assigned"),
      v.literal("own"),
    ),
    disabled: v.boolean(),
  },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    if (args.userId === viewer.userId && args.disabled) {
      throw new ConvexError("You cannot disable your own account.");
    }
    const target = await ctx.db.get(args.userId);
    if (!target) throw new ConvexError("User not found.");
    if (target.isAnonymous)
      throw new ConvexError("Anonymous accounts cannot be managed here.");
    if (
      args.accessScope === "department" &&
      !(target as { departmentId?: string }).departmentId
    ) {
      throw new ConvexError(
        "Assign this person to a department before using department-only scope.",
      );
    }
    if (target.gatherRole === "super_admin" && args.disabled) {
      const admins = await ctx.db.query("users").collect();
      const activeAdmins = admins.filter(
        (user) =>
          (user as { gatherRole?: string }).gatherRole === "super_admin" &&
          !(user as { disabled?: string }).disabled,
      );
      if (activeAdmins.length <= 1) {
        throw new ConvexError(
          "At least one active super administrator is required.",
        );
      }
    }
    await ctx.db.patch(args.userId, {
      accessScope: args.accessScope,
      disabled: args.disabled ? "Disabled by administrator" : undefined,
    });
    await notify(ctx, {
      userId: args.userId,
      type: "access_scope",
      title: args.disabled
        ? "Your GatherOS access was disabled"
        : "Your record access scope changed",
      body: args.disabled
        ? "Contact a workspace administrator if you believe this is an error."
        : `Your access scope is now ${args.accessScope}.`,
      link: "/notifications",
      priority: "high",
    });
    await logAudit(ctx, {
      action: "access_scope_changed",
      entity: "users",
      entityId: args.userId,
      summary: `${target.name ?? target.email ?? "User"} scope set to ${args.accessScope}${
        args.disabled ? " and account disabled" : ""
      } by ${viewer.name}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return true;
  },
});

export const createDelegation = mutation({
  args: {
    delegatorId: v.id("users"),
    delegateId: v.id("users"),
    scope: v.optional(v.string()),
    reason: v.optional(v.string()),
    startsAt: v.number(),
    endsAt: v.number(),
  },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    if (args.delegatorId === args.delegateId) {
      throw new ConvexError("Select a different delegate.");
    }
    if (args.endsAt <= args.startsAt)
      throw new ConvexError("The delegation end must be after its start.");
    if (args.endsAt <= Date.now())
      throw new ConvexError("Choose a future end date.");
    const [delegator, delegate] = await Promise.all([
      ctx.db.get(args.delegatorId),
      ctx.db.get(args.delegateId),
    ]);
    if (!delegator || !delegate)
      throw new ConvexError("Select two existing users.");
    if (
      (delegator as { disabled?: string }).disabled ||
      (delegate as { disabled?: string }).disabled
    ) {
      throw new ConvexError("Delegations require two active accounts.");
    }
    const id = await ctx.db.insert("accessDelegations", {
      delegatorId: args.delegatorId,
      delegateId: args.delegateId,
      scope: args.scope?.trim() || "approvals",
      reason: args.reason?.trim(),
      startsAt: args.startsAt,
      endsAt: args.endsAt,
      status: "active",
      createdAt: Date.now(),
      createdBy: viewer.userId,
    });
    await notify(ctx, {
      userId: args.delegateId,
      type: "delegation_assigned",
      title: `You are covering approvals for ${delegator.name ?? "a colleague"}`,
      body: `Delegation runs until ${new Date(args.endsAt).toLocaleDateString("en-KE")}.`,
      link: "/admin?tab=approvals",
      priority: "high",
    });
    await logAudit(ctx, {
      action: "delegation_created",
      entity: "accessDelegations",
      entityId: id,
      summary: `${viewer.name} delegated ${delegator.name ?? "approvals"} to ${
        delegate.name ?? "a colleague"
      } until ${new Date(args.endsAt).toLocaleDateString("en-KE")}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return id;
  },
});

export const endDelegation = mutation({
  args: { id: v.id("accessDelegations") },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    const delegation = await ctx.db.get(args.id);
    if (!delegation) throw new ConvexError("Delegation not found.");
    await ctx.db.patch(args.id, { status: "ended" });
    await logAudit(ctx, {
      action: "delegation_ended",
      entity: "accessDelegations",
      entityId: args.id,
      summary: `${viewer.name} ended an approval delegation.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return true;
  },
});

export const createTemporaryGrant = mutation({
  args: {
    userId: v.id("users"),
    scope: v.union(
      v.literal("department"),
      v.literal("project"),
      v.literal("event"),
      v.literal("record"),
    ),
    targetId: v.optional(v.string()),
    recordType: v.optional(v.string()),
    recordId: v.optional(v.string()),
    reason: v.optional(v.string()),
    endsAt: v.number(),
  },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    if (args.endsAt <= Date.now())
      throw new ConvexError("Choose a future end date.");
    if (!["department", "project", "event", "record"].includes(args.scope)) {
      throw new ConvexError("Choose a supported access scope.");
    }
    if (args.scope !== "record" && !args.targetId) {
      throw new ConvexError(
        "Select the department, project or event to grant.",
      );
    }
    if (args.scope === "record" && (!args.recordType || !args.recordId)) {
      throw new ConvexError("Select the record type and record to grant.");
    }
    if (args.scope !== "record" && args.targetId) {
      const table =
        args.scope === "department"
          ? "departments"
          : args.scope === "project"
            ? "projects"
            : "events";
      const normalized = ctx.db.normalizeId(table as never, args.targetId);
      if (!normalized)
        throw new ConvexError("The selected access target could not be found.");
    }
    if (args.scope === "record" && args.recordType && args.recordId) {
      const normalized = ctx.db.normalizeId(
        args.recordType as never,
        args.recordId,
      );
      if (!normalized)
        throw new ConvexError("The selected record could not be found.");
    }
    const user = await ctx.db.get(args.userId);
    if (!user) throw new ConvexError("User not found.");
    if (user.isAnonymous)
      throw new ConvexError(
        "Temporary access cannot be granted to an anonymous account.",
      );
    if ((user as { disabled?: string }).disabled) {
      throw new ConvexError(
        "Enable this account before granting temporary access.",
      );
    }
    const id = await ctx.db.insert("temporaryAccessGrants", {
      userId: args.userId,
      scope: args.scope,
      targetId: args.targetId,
      recordType: args.recordType,
      recordId: args.recordId,
      reason: args.reason?.trim(),
      startsAt: Date.now(),
      endsAt: args.endsAt,
      status: "active",
      createdAt: Date.now(),
      createdBy: viewer.userId,
    });
    await notify(ctx, {
      userId: args.userId,
      type: "temporary_access",
      title: "Temporary record access granted",
      body: `You have temporary access until ${new Date(args.endsAt).toLocaleDateString("en-KE")}.`,
      link: "/notifications",
      priority: "high",
    });
    await logAudit(ctx, {
      action: "temporary_access_granted",
      entity: "temporaryAccessGrants",
      entityId: id,
      summary: `${viewer.name} granted temporary ${args.scope} access to ${user.name ?? user.email ?? "a user"}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return id;
  },
});

export const endTemporaryGrant = mutation({
  args: { id: v.id("temporaryAccessGrants") },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    const grant = await ctx.db.get(args.id);
    if (!grant) throw new ConvexError("Temporary access grant not found.");
    await ctx.db.patch(args.id, { status: "ended" });
    await logAudit(ctx, {
      action: "temporary_access_ended",
      entity: "temporaryAccessGrants",
      entityId: args.id,
      summary: `${viewer.name} ended a temporary access grant.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return true;
  },
});

export const createAccessReview = mutation({
  args: { title: v.string(), dueAt: v.number() },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    if (!args.title.trim()) throw new ConvexError("Give the review a title.");
    if (args.dueAt <= Date.now())
      throw new ConvexError("Choose a future due date.");
    const [users, departments] = await Promise.all([
      ctx.db.query("users").collect(),
      ctx.db.query("departments").collect(),
    ]);
    const activeUsers = users.filter(
      (user) => !user.isAnonymous && !(user as { disabled?: string }).disabled,
    );
    if (!activeUsers.length)
      throw new ConvexError("There are no active users to review.");
    const runId = await ctx.db.insert("accessReviewRuns", {
      title: args.title.trim(),
      status: "in_review",
      dueAt: args.dueAt,
      createdAt: Date.now(),
      createdBy: viewer.userId,
    });
    for (const user of activeUsers) {
      const departmentId = (user as { departmentId?: string }).departmentId;
      await ctx.db.insert("accessReviewItems", {
        runId,
        userId: user._id,
        userName: user.name ?? user.email ?? "Team member",
        role: (user as { gatherRole?: string }).gatherRole ?? "pending",
        departmentId,
        departmentName: departmentId
          ? departments.find((department) => department._id === departmentId)
              ?.name
          : undefined,
        accessScope:
          (user as { accessScope?: string }).accessScope ?? "role default",
        decision: "pending",
      });
    }
    await logAudit(ctx, {
      action: "access_review_started",
      entity: "accessReviewRuns",
      entityId: runId,
      summary: `${viewer.name} started access review "${args.title}" for ${activeUsers.length} users.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return runId;
  },
});

export const decideAccessReviewItem = mutation({
  args: {
    itemId: v.id("accessReviewItems"),
    decision: v.union(v.literal("retain"), v.literal("revoke")),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    const item = await ctx.db.get(args.itemId);
    if (!item) throw new ConvexError("Review item not found.");
    const run = await ctx.db.get(item.runId);
    if (!run || run.status === "completed")
      throw new ConvexError("This review is already complete.");
    await ctx.db.patch(args.itemId, {
      decision: args.decision,
      reviewedBy: viewer.userId,
      reviewedAt: Date.now(),
      notes: args.notes?.trim(),
    });
    if (args.decision === "revoke") {
      await ctx.db.patch(item.userId, { disabled: "Access revoked by review" });
      const remaining = await ctx.db
        .query("accessReviewItems")
        .withIndex("by_run", (q) => q.eq("runId", item.runId))
        .collect();
      if (remaining.filter((row) => row.decision !== "revoke").length === 0) {
        throw new ConvexError("At least one account must retain access.");
      }
    } else {
      await ctx.db.patch(item.userId, { accessReviewedAt: Date.now() });
    }
    await logAudit(ctx, {
      action: `access_review_${args.decision}`,
      entity: "users",
      entityId: item.userId,
      summary: `${viewer.name} marked ${item.userName ?? "a user"} as ${args.decision} in access review "${run.title}".`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return true;
  },
});

export const completeAccessReview = mutation({
  args: { runId: v.id("accessReviewRuns") },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    const run = await ctx.db.get(args.runId);
    if (!run) throw new ConvexError("Access review not found.");
    const items = await ctx.db
      .query("accessReviewItems")
      .withIndex("by_run", (q) => q.eq("runId", args.runId))
      .collect();
    if (items.some((item) => item.decision === "pending")) {
      throw new ConvexError(
        "Decide every account before completing the review.",
      );
    }
    await ctx.db.patch(args.runId, {
      status: "completed",
      completedAt: Date.now(),
    });
    await logAudit(ctx, {
      action: "access_review_completed",
      entity: "accessReviewRuns",
      entityId: args.runId,
      summary: `${viewer.name} completed access review "${run.title}".`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return true;
  },
});

export const updateSecurityPolicy = mutation({
  args: { requireMfaForPrivileged: v.boolean() },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    if (args.requireMfaForPrivileged) {
      // Turning enforcement on before the person doing it has an authenticator
      // would lock every administrator out of the controls that undo it.
      const factor = await ctx.db
        .query("mfaFactors")
        .withIndex("by_user", (q) => q.eq("userId", viewer.userId))
        .first();
      if (!factor?.confirmedAt) {
        throw new ConvexError(
          "Enrol your own authenticator under Notifications → Account security before enforcing two-factor.",
        );
      }
    } else {
      await requireMfa(ctx, viewer);
    }
    const existing = await ctx.db
      .query("settings")
      .withIndex("by_key", (q) => q.eq("key", "security_policy"))
      .first();
    const value = {
      ...((existing?.value as Record<string, unknown> | undefined) ?? {}),
      requireMfaForPrivileged: args.requireMfaForPrivileged,
    };
    if (existing) {
      await ctx.db.patch(existing._id, { value, updatedAt: Date.now() });
    } else {
      await ctx.db.insert("settings", {
        key: "security_policy",
        value,
        updatedAt: Date.now(),
      });
    }
    await logAudit(ctx, {
      action: "security_policy_updated",
      entity: "settings",
      entityId: "security_policy",
      summary: `${viewer.name} ${
        args.requireMfaForPrivileged ? "enabled" : "disabled"
      } privileged two-factor enforcement.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return true;
  },
});

export const resetUserMfa = mutation({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    if (args.userId === viewer.userId) {
      throw new ConvexError(
        "Ask another administrator to reset your own authenticator.",
      );
    }
    const target = await ctx.db.get(args.userId);
    if (!target) throw new ConvexError("User not found.");
    const [factors, sessions] = await Promise.all([
      ctx.db
        .query("mfaFactors")
        .withIndex("by_user", (q) => q.eq("userId", args.userId))
        .collect(),
      ctx.db
        .query("mfaSessions")
        .withIndex("by_user", (q) => q.eq("userId", args.userId))
        .collect(),
    ]);
    for (const row of [...factors, ...sessions]) await ctx.db.delete(row._id);
    await notify(ctx, {
      userId: args.userId,
      type: "security",
      title: "Your authenticator was reset",
      body: "An administrator removed your two-factor enrolment. Set it up again under Notifications → Account security.",
      link: "/notifications",
      priority: "high",
    });
    await logAudit(ctx, {
      action: "mfa_reset",
      entity: "users",
      entityId: args.userId,
      summary: `${viewer.name} reset two-factor enrolment for ${target.name ?? target.email ?? "a user"}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return factors.length > 0;
  },
});

export const workflowsData = query({
  args: {},
  handler: async (ctx) => {
    await requireAccess(ctx, "admin", "read");
    const [policies, approvals, decisions, departments] = await Promise.all([
      ctx.db.query("approvalPolicies").order("desc").take(60),
      ctx.db.query("approvals").order("desc").take(100),
      ctx.db.query("approvalDecisions").order("desc").take(120),
      ctx.db
        .query("departments")
        .withIndex("by_status", (q) => q.eq("status", "active"))
        .collect(),
    ]);
    return {
      policies,
      approvals,
      decisions,
      departments: departments.map((department) => ({
        _id: department._id,
        name: department.name,
        code: department.code,
      })),
      recordTypes: APPROVAL_RECORD_TYPES,
    };
  },
});

export const saveApprovalPolicy = mutation({
  args: {
    id: v.optional(v.id("approvalPolicies")),
    name: v.string(),
    recordType: v.string(),
    description: v.optional(v.string()),
    minAmount: v.optional(v.number()),
    maxAmount: v.optional(v.number()),
    department: v.optional(v.string()),
    steps: v.array(stepValidator),
    active: v.boolean(),
    priority: v.number(),
  },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    if (!args.name.trim()) throw new ConvexError("Policy name is required.");
    if (
      !(APPROVAL_RECORD_TYPES as readonly string[]).includes(args.recordType)
    ) {
      throw new ConvexError("Select a supported record type.");
    }
    if (!args.steps.length)
      throw new ConvexError("Add at least one approval step.");
    if (args.steps.some((step) => !step.label.trim() || step.slaHours <= 0)) {
      throw new ConvexError("Every step needs a label and a positive SLA.");
    }
    if (
      args.steps.some(
        (step) =>
          step.approverRole &&
          !(GATHER_ROLES as readonly string[]).includes(step.approverRole),
      )
    ) {
      throw new ConvexError("A step has an unknown approver role.");
    }
    if (
      args.minAmount !== undefined &&
      args.maxAmount !== undefined &&
      args.maxAmount < args.minAmount
    ) {
      throw new ConvexError(
        "The maximum amount must be greater than the minimum.",
      );
    }
    if (args.steps.some((step) => !step.approverRole && !step.approverId)) {
      throw new ConvexError(
        "Each step needs either a role or a named approver.",
      );
    }
    if (args.steps.some((step) => step.approverId)) {
      const ids = args.steps
        .map((step) => step.approverId)
        .filter(Boolean) as string[];
      for (const id of ids) {
        const user = await ctx.db.get(id as never);
        if (!user)
          throw new ConvexError("A named approver could not be found.");
      }
    }
    const now = Date.now();
    const value = {
      name: args.name.trim(),
      recordType: args.recordType,
      description: args.description?.trim() || undefined,
      minAmount: args.minAmount,
      maxAmount: args.maxAmount,
      department: args.department?.trim().toLowerCase() || undefined,
      steps: args.steps,
      active: args.active,
      priority: args.priority,
      updatedAt: now,
    };
    let id = args.id;
    if (id) {
      const existing = await ctx.db.get(id);
      if (!existing) throw new ConvexError("Approval policy not found.");
      await ctx.db.patch(id, value);
    } else {
      id = await ctx.db.insert("approvalPolicies", {
        ...value,
        createdAt: now,
        createdBy: viewer.userId,
      });
    }
    await logAudit(ctx, {
      action: "approval_policy_saved",
      entity: "approvalPolicies",
      entityId: id,
      summary: `${viewer.name} saved approval policy "${args.name}".`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return id;
  },
});

export const toggleApprovalPolicy = mutation({
  args: { id: v.id("approvalPolicies") },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    const policy = await ctx.db.get(args.id);
    if (!policy) throw new ConvexError("Approval policy not found.");
    await ctx.db.patch(args.id, {
      active: !policy.active,
      updatedAt: Date.now(),
    });
    return !policy.active;
  },
});

export const dataHealth = query({
  args: {},
  handler: async (ctx) => {
    await requireAccess(ctx, "admin", "read");
    const [trash, issues, versions] = await Promise.all([
      ctx.db.query("recordTrash").order("desc").take(100),
      ctx.db.query("dataQualityIssues").order("desc").take(200),
      ctx.db.query("recordVersions").order("desc").take(100),
    ]);
    return { trash, issues, versions };
  },
});

const DUPLICATE_SOURCES: { entity: string; field: string; label: string }[] = [
  { entity: "organisations", field: "name", label: "Organisations" },
  { entity: "contacts", field: "name", label: "Contacts" },
  { entity: "suppliers", field: "name", label: "Suppliers" },
  { entity: "venues", field: "name", label: "Venues" },
  { entity: "projects", field: "name", label: "Projects" },
  { entity: "events", field: "title", label: "Events" },
  { entity: "people", field: "name", label: "People" },
  { entity: "sponsors", field: "name", label: "Sponsors" },
];

function normalise(value: unknown) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export const scanDuplicates = mutation({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    const existing = await ctx.db.query("dataQualityIssues").collect();
    let found = 0;
    for (const source of DUPLICATE_SOURCES) {
      const docs = await ctx.db.query(source.entity as never).collect();
      const groups = new Map<string, { ids: string[]; label: string }>();
      for (const raw of docs as Record<string, unknown>[]) {
        if (raw.deletedAt || raw.trashedAt) continue;
        const key = normalise(raw[source.field]);
        if (!key || key.length < 3) continue;
        const group = groups.get(key) ?? {
          ids: [],
          label: String(raw[source.field] ?? "Unnamed"),
        };
        group.ids.push(String(raw._id));
        groups.set(key, group);
      }
      for (const [key, group] of groups) {
        if (group.ids.length < 2) continue;
        found += 1;
        const issueKey = `${source.entity}:${key}`;
        const current = existing.find(
          (row) =>
            row.key === issueKey &&
            row.issueType === "duplicate_name" &&
            row.status === "open",
        );
        if (current) {
          await ctx.db.patch(current._id, {
            recordIds: group.ids,
            detail: `${group.ids.length} ${source.label.toLowerCase()} share the same normalised name.`,
            detectedAt: Date.now(),
          });
        } else {
          await ctx.db.insert("dataQualityIssues", {
            entity: source.entity,
            issueType: "duplicate_name",
            key: issueKey,
            recordIds: group.ids,
            label: group.label,
            detail: `${group.ids.length} ${source.label.toLowerCase()} share the same normalised name.`,
            status: "open",
            detectedAt: Date.now(),
          });
        }
      }
    }
    await logAudit(ctx, {
      action: "data_quality_scan",
      entity: "dataQualityIssues",
      summary: `${viewer.name} scanned master data and found ${found} duplicate groups.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return found;
  },
});

export const resolveIssue = mutation({
  args: {
    id: v.id("dataQualityIssues"),
    status: v.union(v.literal("ignored"), v.literal("resolved")),
  },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    await ctx.db.patch(args.id, {
      status: args.status,
      resolvedBy: viewer.userId,
      resolvedAt: Date.now(),
    });
    await logAudit(ctx, {
      action: `data_issue_${args.status}`,
      entity: "dataQualityIssues",
      entityId: args.id,
      summary: `${viewer.name} marked a data-quality issue ${args.status}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return true;
  },
});
