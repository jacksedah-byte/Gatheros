import { ConvexError, v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { internalMutation, mutation } from "./_generated/server";
import {
  requireAccess,
  requireAccount,
  requireAdmin,
  requireMfa,
  requireViewer,
} from "./lib/access";
import { isFounderAdminEmail } from "./lib/admins";
import { logActivity, logAudit, nextRef, notify } from "./lib/audit";
import { recordAllows } from "./lib/scope";
import { recalculateInvoice } from "./records";

const DAY = 86_400_000;

export const ensureProfile = mutation({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireAccount(ctx);
    const user = await ctx.db.get(viewer.userId);
    if (!user) return null;
    const updates: Record<string, unknown> = {};
    // An address named in lib/admins.ts holds the super administrator role from
    // its first verified sign-in, whatever role it carried before.
    if (isFounderAdminEmail(user.email) && user.gatherRole !== "super_admin") {
      updates.gatherRole = "super_admin";
      updates.accessScope = "all";
      updates.accessReviewedAt = Date.now();
    } else if (!user.gatherRole) {
      const everyone = await ctx.db.query("users").collect();
      const admins = everyone.filter(
        (u) => u.gatherRole === "super_admin" && !u.disabled,
      );
      const email = user.email?.trim().toLowerCase();
      const approved = email
        ? await ctx.db
            .query("accessRequests")
            .withIndex("by_email", (q) => q.eq("email", email))
            .first()
        : null;
      // An approved request is applied before the account can open anything.
      // This is how a pre-approved email signs in with the role already intact.
      if (
        approved?.status === "approved" &&
        approved.role &&
        approved.role !== "pending"
      ) {
        updates.gatherRole = approved.role;
        updates.accessScope = approved.accessScope ?? undefined;
        updates.departmentId = approved.departmentId ?? undefined;
        updates.accessReviewedAt = approved.reviewedAt ?? Date.now();
        await ctx.db.patch(approved._id, { userId: viewer.userId });
      } else {
        // The first verified email account sets the workspace up. Everyone
        // after that waits for a super administrator; guest sessions never get
        // a role here.
        const emailUsers = everyone.filter(
          (row) => row.email && !row.isAnonymous,
        );
        const bootstrap =
          !user.isAnonymous &&
          Boolean(email) &&
          admins.length === 0 &&
          emailUsers.length <= 1;
        updates.gatherRole = bootstrap ? "super_admin" : "pending";
        if (!bootstrap && !user.isAnonymous && email) {
          const who = user.name?.trim() || email;
          if (!approved) {
            await ctx.db.insert("accessRequests", {
              email,
              name: user.name ?? undefined,
              status: "pending",
              userId: viewer.userId,
              requestedAt: Date.now(),
              lastNotifiedAt: Date.now(),
            });
          }
          for (const admin of admins) {
            await notify(ctx, {
              userId: admin._id,
              type: "access_request",
              title: "New account awaiting access",
              body: `${who} has signed in and needs a role before they can open the workspace.`,
              link: "/cms?tab=access",
              priority: "high",
            });
          }
          await logAudit(ctx, {
            action: "access_requested",
            entity: "users",
            entityId: viewer.userId,
            summary: `${who} signed in for the first time and is awaiting a role.`,
            userId: viewer.userId,
            name: viewer.name,
          });
        }
      }
    }
    if (updates.gatherRole === "super_admin" && !user.departmentId) {
      const executive = await ctx.db
        .query("departments")
        .withIndex("by_code", (q) => q.eq("code", "EXEC"))
        .first();
      if (executive) {
        updates.departmentId = executive._id;
        updates.departmentRole = "head";
        updates.departmentTitle = "Super Administrator";
        updates.department = executive.name;
      }
    }
    if (!user.name && user.email) {
      updates.name = user.email.split("@")[0];
    }
    updates.lastSeenAt = Date.now();
    await ctx.db.patch(viewer.userId, updates as never);
    return { role: (updates.gatherRole as string | undefined) ?? viewer.role };
  },
});

export const convertOpportunity = mutation({
  args: { opportunityId: v.id("opportunities") },
  handler: async (ctx, args) => {
    const viewer = await requireAccess(ctx, "bd", "write");
    const opp = await ctx.db.get(args.opportunityId);
    if (!opp) throw new ConvexError("Opportunity not found.");
    if (opp.projectId)
      throw new ConvexError(
        "This opportunity has already been converted into a project.",
      );
    if (opp.stage === "lost")
      throw new ConvexError(
        "A lost opportunity cannot be converted. Reopen it first.",
      );
    const org = opp.organisationId
      ? await ctx.db.get(opp.organisationId)
      : null;
    const projects = await ctx.db.query("projects").collect();
    const code = `PRJ-${String(projects.length + 1).padStart(3, "0")}`;
    const now = Date.now();
    const projectId = await ctx.db.insert("projects", {
      code,
      name: opp.title,
      organisationId: opp.organisationId,
      category: opp.serviceCategory,
      description: opp.notes,
      objectives: `Deliver the ${opp.title} engagement for ${org?.name ?? "the client"}.`,
      scope:
        "Inherited from the approved opportunity. Confirm final scope with the client.",
      startDate: now,
      endDate: now + 60 * DAY,
      managerId: opp.ownerId,
      teamIds: [viewer.userId],
      budget: Math.round(opp.value * 0.65),
      revenueTarget: opp.value,
      priority: opp.value > 2_000_000 ? "high" : "medium",
      status: "planning",
      health: "on_track",
      healthReasons: [
        "Newly created — baseline established from the won opportunity.",
      ],
      currency: "KES",
      createdAt: now,
      updatedAt: now,
      createdBy: viewer.userId,
    });
    const standard = [
      "Internal kick-off and responsibility briefing",
      "Confirm scope and deliverables with client",
      "Build approved production budget",
      "Draft project delivery plan and schedule",
      "Client sign-off on concept",
    ];
    for (const [i, title] of standard.entries()) {
      await ctx.db.insert("tasks", {
        title,
        projectId,
        assigneeId: opp.ownerId,
        dueDate: now + (i + 1) * 7 * DAY,
        priority: i === 0 ? "high" : "medium",
        status: "todo",
        createdAt: now,
        createdBy: viewer.userId,
      });
    }
    for (const [i, title] of [
      "Contract signed",
      "Concept approved",
      "Event delivered",
      "Final report submitted",
    ].entries()) {
      await ctx.db.insert("milestones", {
        title,
        projectId,
        dueDate: now + (i + 1) * 14 * DAY,
        status: "pending",
        createdAt: now,
      });
    }
    await ctx.db.insert("budgets", {
      name: `${opp.title} — delivery budget`,
      projectId,
      status: "draft",
      revision: 1,
      total: Math.round(opp.value * 0.65),
      currency: "KES",
      notes:
        "Generated from the won opportunity. Categories require finance approval.",
      createdAt: now,
      createdBy: viewer.userId,
    });
    await ctx.db.patch(args.opportunityId, {
      stage: "won",
      probability: 100,
      projectId,
      updatedAt: now,
    });
    await logActivity(ctx, {
      recordType: "opportunities",
      recordId: args.opportunityId,
      type: "converted",
      summary: `Converted to project ${code} by ${viewer.name}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    await logAudit(ctx, {
      action: "convert",
      entity: "opportunities",
      entityId: args.opportunityId,
      summary: `Won opportunity "${opp.title}" converted to project ${code}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    await notify(ctx, {
      type: "project_created",
      title: `Project ${code} created`,
      body: `${opp.title} has been set up with a standard initiation checklist.`,
      link: `/projects/${projectId}`,
      audienceRole: "project_manager",
    });
    if (opp.ownerId && opp.ownerId !== viewer.userId) {
      await notify(ctx, {
        userId: opp.ownerId as string,
        type: "project_assigned",
        title: `You are managing ${opp.title}`,
        body: `Project ${code} and its initiation checklist have been assigned to you.`,
        link: `/projects/${projectId}`,
        priority: "high",
      });
    }
    return projectId;
  },
});

export const proposalToProject = mutation({
  args: { proposalId: v.id("proposals") },
  handler: async (ctx, args) => {
    const viewer = await requireAccess(ctx, "bd", "write");
    const proposal = await ctx.db.get(args.proposalId);
    if (!proposal) throw new ConvexError("Proposal not found.");
    if (proposal.status !== "won" && proposal.status !== "approved") {
      throw new ConvexError(
        "Only approved or won proposals can become projects.",
      );
    }
    if (!proposal.opportunityId)
      throw new ConvexError("Link this proposal to an opportunity first.");
    const opp = await ctx.db.get(proposal.opportunityId);
    if (!opp) throw new ConvexError("Linked opportunity not found.");
    if (opp.projectId) return opp.projectId;
    const projects = await ctx.db.query("projects").collect();
    const code = `PRJ-${String(projects.length + 1).padStart(3, "0")}`;
    const now = Date.now();
    const projectId = await ctx.db.insert("projects", {
      code,
      name: proposal.title,
      organisationId: proposal.organisationId,
      category: opp.serviceCategory,
      description: proposal.scope,
      objectives: proposal.deliverables,
      scope: proposal.scope,
      startDate: now,
      endDate: now + 60 * DAY,
      managerId: opp.ownerId,
      teamIds: [viewer.userId],
      budget: Math.round((proposal.price ?? opp.value) * 0.65),
      revenueTarget: proposal.price ?? opp.value,
      priority: "high",
      status: "planning",
      health: "on_track",
      currency: proposal.currency ?? "KES",
      createdAt: now,
      updatedAt: now,
      createdBy: viewer.userId,
    });
    await ctx.db.patch(proposal.opportunityId, {
      stage: "won",
      probability: 100,
      projectId,
      updatedAt: now,
    });
    await logAudit(ctx, {
      action: "convert",
      entity: "proposals",
      entityId: args.proposalId,
      summary: `Proposal "${proposal.title}" converted to project ${code}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return projectId;
  },
});

const PLAYBOOKS: Record<string, { tasks: string[]; milestones: string[] }> = {
  conference: {
    tasks: [
      "Confirm venue, room configuration and accessibility requirements",
      "Lock programme and publish call for speakers",
      "Confirm speakers and collect briefs and presentations",
      "Approve AV and technical production plan",
      "Open registration and publish delegate communications",
      "Confirm catering, signage and delegate materials",
      "Run full technical rehearsal",
      "Finalise run of show and distribute crew pack",
    ],
    milestones: [
      "Venue confirmed",
      "Programme approved",
      "Production approved",
      "Event delivered",
      "Closure report",
    ],
  },
  summit: {
    tasks: [
      "Confirm institutional partners and protocol requirements",
      "Lock multi-day programme and parallel tracks",
      "Confirm travel, accommodation and visas for speakers",
      "Approve security and safety plan",
      "Publish registration and delegate accreditation process",
      "Confirm sponsorship deliverables",
      "Run multi-room technical rehearsal",
      "Publish final run of show across all rooms",
    ],
    milestones: [
      "Partners confirmed",
      "Programme approved",
      "Safety plan signed off",
      "Event delivered",
      "Impact report",
    ],
  },
  workshop: {
    tasks: [
      "Confirm facilitator and workshop materials",
      "Confirm venue layout and group configuration",
      "Open participant registration",
      "Prepare workbooks and feedback forms",
      "Run facilitator briefing",
    ],
    milestones: [
      "Facilitator confirmed",
      "Materials approved",
      "Workshop delivered",
      "Evaluation report",
    ],
  },
  exhibition: {
    tasks: [
      "Confirm floor plan and exhibitor allocations",
      "Publish exhibitor pack and technical specifications",
      "Confirm build and fabrication schedule",
      "Approve electrical and fire safety requirements",
      "Coordinate exhibitor check-in and bump-in",
      "Run safety walkthrough before opening",
    ],
    milestones: [
      "Floor plan approved",
      "Build complete",
      "Exhibition opened",
      "Bump-out complete",
    ],
  },
  default: {
    tasks: [
      "Confirm event brief and approve concept",
      "Approve budget and cost plan",
      "Confirm venue and key suppliers",
      "Confirm programme and talent",
      "Open guest registration",
      "Approve production schedule",
      "Run event rehearsal",
      "Complete event-day checklist",
    ],
    milestones: [
      "Concept approved",
      "Budget approved",
      "Venue confirmed",
      "Event delivered",
      "Reconciliation complete",
    ],
  },
};

export const applyEventPlaybook = mutation({
  args: { eventId: v.id("events") },
  handler: async (ctx, args) => {
    const viewer = await requireAccess(ctx, "events", "write");
    const event = await ctx.db.get(args.eventId);
    if (!event) throw new ConvexError("Event not found.");
    const existing = await ctx.db
      .query("tasks")
      .withIndex("by_event", (q) => q.eq("eventId", args.eventId))
      .collect();
    if (existing.length > 0) {
      throw new ConvexError(
        "A planning playbook has already been applied to this event.",
      );
    }
    const playbook =
      PLAYBOOKS[String(event.type ?? "").toLowerCase()] ?? PLAYBOOKS.default;
    const now = Date.now();
    const span = Math.max(event.startDate - now, 7 * DAY);
    for (const [i, title] of playbook.tasks.entries()) {
      await ctx.db.insert("tasks", {
        title,
        eventId: args.eventId,
        projectId: event.projectId,
        assigneeId: event.producerId ?? event.managerId,
        dueDate:
          now + Math.round((span * (i + 1)) / (playbook.tasks.length + 1)),
        priority: i < 2 ? "high" : "medium",
        status: "todo",
        createdAt: now,
        createdBy: viewer.userId,
      });
    }
    for (const [i, title] of playbook.milestones.entries()) {
      await ctx.db.insert("milestones", {
        title,
        eventId: args.eventId,
        projectId: event.projectId,
        dueDate:
          now + Math.round((span * (i + 1)) / (playbook.milestones.length + 1)),
        status: "pending",
        createdAt: now,
      });
    }
    const runSheet = await ctx.db
      .query("runSheetEntries")
      .withIndex("by_event", (q) => q.eq("eventId", args.eventId))
      .collect();
    if (runSheet.length === 0) {
      const rows = [
        {
          start: "07:00",
          end: "08:00",
          activity: "Crew call, technical checks and walkthrough",
          status: "scheduled",
        },
        {
          start: "08:00",
          end: "09:00",
          activity: "Registration, accreditation and welcome refreshments",
          status: "scheduled",
        },
        {
          start: "09:00",
          end: "09:20",
          activity: "Opening remarks and housekeeping",
          status: "scheduled",
        },
        {
          start: "09:20",
          end: "10:30",
          activity: "Opening plenary session",
          status: "scheduled",
        },
        {
          start: "10:30",
          end: "11:00",
          activity: "Networking break",
          status: "scheduled",
        },
        {
          start: "11:00",
          end: "13:00",
          activity: "Morning programme block",
          status: "scheduled",
        },
      ];
      for (const [i, row] of rows.entries()) {
        await ctx.db.insert("runSheetEntries", {
          eventId: args.eventId,
          sequence: i + 1,
          startTime: row.start,
          endTime: row.end,
          activity: row.activity,
          status: row.status,
          version: 1,
          createdAt: now,
          updatedAt: now,
        });
      }
    }
    await logActivity(ctx, {
      recordType: "events",
      recordId: args.eventId,
      type: "playbook",
      summary: `Event playbook applied by ${viewer.name}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    await logAudit(ctx, {
      action: "apply_playbook",
      entity: "events",
      entityId: args.eventId,
      summary: `Applied ${String(event.type ?? "standard")} planning playbook to "${event.title}".`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return true;
  },
});

export const EVENT_STAGES = [
  "initiation",
  "concept",
  "feasibility",
  "budget_approval",
  "venue",
  "programme",
  "talent",
  "sponsorship",
  "registration",
  "procurement",
  "production",
  "technical",
  "rehearsal",
  "delivery",
  "reconciliation",
  "evaluation",
  "closure",
] as const;

export const advanceEventStage = mutation({
  args: { eventId: v.id("events"), stage: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const viewer = await requireAccess(ctx, "events", "write");
    const event = await ctx.db.get(args.eventId);
    if (!event) throw new ConvexError("Event not found.");
    const current = EVENT_STAGES.indexOf(event.stage as never);
    const target = args.stage
      ? EVENT_STAGES.indexOf(args.stage as never)
      : Math.min(current + 1, EVENT_STAGES.length - 1);
    if (target < 0) throw new ConvexError("Unknown event lifecycle stage.");
    const stage = EVENT_STAGES[target];
    const status =
      stage === "closure"
        ? "closed"
        : stage === "delivery"
          ? "live"
          : ["reconciliation", "evaluation"].includes(stage)
            ? "completed"
            : "planning";
    await ctx.db.patch(args.eventId, { stage, status, updatedAt: Date.now() });
    await logActivity(ctx, {
      recordType: "events",
      recordId: args.eventId,
      type: "status",
      summary: `Lifecycle moved to ${stage.replace(/_/g, " ")} by ${viewer.name}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    await logAudit(ctx, {
      action: "lifecycle",
      entity: "events",
      entityId: args.eventId,
      summary: `"${event.title}" advanced from ${event.stage} to ${stage}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return stage;
  },
});

export const issueInvoice = mutation({
  args: { invoiceId: v.id("invoices") },
  handler: async (ctx, args) => {
    const viewer = await requireAccess(ctx, "finance", "write");
    const invoice = await ctx.db.get(args.invoiceId);
    if (!invoice) throw new ConvexError("Invoice not found.");
    if (!["draft", "pending_approval"].includes(invoice.status)) {
      throw new ConvexError("Only draft invoices can be issued.");
    }
    if (!invoice.lineItems.length)
      throw new ConvexError("Add at least one line item before issuing.");
    const approvalSetting = await ctx.db
      .query("settings")
      .withIndex("by_key", (q) => q.eq("key", "approval_thresholds"))
      .first();
    const invoiceThreshold = Number(
      (approvalSetting?.value as { invoice?: number } | undefined)?.invoice ??
        0,
    );
    const requiresApproval =
      invoice.status === "pending_approval" ||
      (invoiceThreshold > 0 && invoice.total >= invoiceThreshold);
    if (requiresApproval) {
      const approved = await ctx.db
        .query("approvals")
        .withIndex("by_record", (q) =>
          q.eq("recordType", "invoices").eq("recordId", args.invoiceId),
        )
        .collect()
        .then((rows) => rows.some((row) => row.status === "approved"));
      if (!approved) {
        throw new ConvexError(
          "This invoice requires approval before issue. Request approval and wait for a decision.",
        );
      }
    }
    const values = recalculateInvoice({ ...invoice }) as {
      subtotal: number;
      taxAmount: number;
      total: number;
      amountPaid: number;
    };
    await ctx.db.patch(args.invoiceId, {
      status: "issued",
      issueDate: invoice.issueDate || Date.now(),
      subtotal: values.subtotal,
      taxAmount: values.taxAmount,
      total: values.total,
      amountPaid: values.amountPaid,
      approvedBy: viewer.userId as never,
      approvedAt: Date.now(),
    });
    await logActivity(ctx, {
      recordType: "invoices",
      recordId: args.invoiceId,
      type: "issued",
      summary: `Invoice issued by ${viewer.name}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    await logAudit(ctx, {
      action: "issue",
      entity: "invoices",
      entityId: args.invoiceId,
      summary: `Issued invoice ${invoice.number} for KES ${values.total.toLocaleString("en-KE")}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    await notify(ctx, {
      type: "invoice_issued",
      title: `Invoice ${invoice.number} issued`,
      body: "Receivable is now outstanding and will appear in accounts receivable ageing.",
      link: "/finance",
      audienceRole: "finance_manager",
    });
    return true;
  },
});

export const recordPayment = mutation({
  args: {
    invoiceId: v.id("invoices"),
    amount: v.number(),
    method: v.optional(v.string()),
    reference: v.optional(v.string()),
    date: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const viewer = await requireAccess(ctx, "finance", "write");
    const invoice = await ctx.db.get(args.invoiceId);
    if (!invoice) throw new ConvexError("Invoice not found.");
    if (!["issued", "partially_paid", "overdue"].includes(invoice.status)) {
      throw new ConvexError(
        "Payments can only be recorded against an issued invoice.",
      );
    }
    if (!Number.isFinite(args.amount) || args.amount <= 0) {
      throw new ConvexError("Payment amount must be greater than zero.");
    }
    if (args.date !== undefined && args.date > Date.now() + DAY) {
      throw new ConvexError("Payment date cannot be in the future.");
    }
    if (args.reference) {
      const duplicate = await ctx.db
        .query("payments")
        .withIndex("by_invoice", (q) => q.eq("invoiceId", args.invoiceId))
        .collect()
        .then((rows) =>
          rows.find(
            (p) => p.reference === args.reference && p.status === "confirmed",
          ),
        );
      if (duplicate)
        throw new ConvexError(
          "A confirmed payment with this reference already exists.",
        );
    }
    const remaining = invoice.total - invoice.amountPaid;
    if (remaining <= 0)
      throw new ConvexError("This invoice is already settled.");
    if (args.amount > remaining + 0.01) {
      throw new ConvexError(
        `Payment exceeds the outstanding balance of KES ${remaining.toLocaleString("en-KE")}.`,
      );
    }
    const amountPaid =
      Math.round((invoice.amountPaid + args.amount) * 100) / 100;
    const status = amountPaid >= invoice.total ? "paid" : "partially_paid";
    await ctx.db.patch(args.invoiceId, { amountPaid, status });
    await ctx.db.insert("payments", {
      invoiceId: args.invoiceId,
      direction: "in",
      amount: args.amount,
      currency: invoice.currency,
      date: args.date ?? Date.now(),
      method: args.method,
      reference: args.reference,
      confirmedBy: viewer.userId as never,
      status: "confirmed",
      createdAt: Date.now(),
    });
    await logActivity(ctx, {
      recordType: "invoices",
      recordId: args.invoiceId,
      type: "payment",
      summary: `Payment of ${invoice.currency} ${args.amount.toLocaleString("en-KE")} confirmed by ${viewer.name}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    await logAudit(ctx, {
      action: "payment_received",
      entity: "invoices",
      entityId: args.invoiceId,
      summary: `Confirmed payment against invoice ${invoice.number}; balance ${(invoice.total - amountPaid).toLocaleString("en-KE")} ${invoice.currency}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    await notify(ctx, {
      type: "payment_received",
      title: `Payment received — ${invoice.number}`,
      body: `${invoice.currency} ${args.amount.toLocaleString("en-KE")} confirmed. Invoice is now ${status.replace(/_/g, " ")}.`,
      link: "/finance",
      audienceRole: "finance_manager",
    });
    return { amountPaid, status };
  },
});

const DEFAULT_APPROVER: Record<string, string> = {
  invoices: "finance_manager",
  expenses: "finance_manager",
  purchaseOrders: "procurement_officer",
  proposals: "bd_manager",
  contracts: "ops_manager",
};

type ApprovalStepInput = {
  label: string;
  approverRole?: string;
  approverId?: string;
  slaHours: number;
};

async function createApprovalPath(
  ctx: MutationCtx,
  args: {
    recordType: string;
    recordId: string;
    title: string;
    requestedBy: string;
    amount?: number;
    assignedTo?: string;
    dueDate?: number;
    viewerName: string;
    departmentId?: string;
  },
) {
  const now = Date.now();
  const department = args.departmentId
    ? ((await ctx.db.get(
        (ctx.db.normalizeId("departments", args.departmentId) ??
          args.departmentId) as never,
      )) as { name?: string } | null)
    : null;
  const departmentName = department?.name;
  const policies = await ctx.db
    .query("approvalPolicies")
    .withIndex("by_active", (q) => q.eq("active", true))
    .collect();
  const amount = Number(args.amount ?? 0);
  const policy = policies
    .filter((row) => {
      if (row.recordType !== args.recordType) return false;
      if (amount < Number(row.minAmount ?? 0)) return false;
      if (row.maxAmount !== undefined && amount > Number(row.maxAmount))
        return false;
      if (
        row.department &&
        row.department.toLowerCase() !== (departmentName ?? "").toLowerCase()
      )
        return false;
      return true;
    })
    .sort((a, b) => b.priority - a.priority)[0];

  const rawSteps: ApprovalStepInput[] = policy
    ? policy.steps
    : [
        {
          label: "Approval",
          approverRole: DEFAULT_APPROVER[args.recordType] ?? "finance_manager",
          slaHours: 72,
        },
      ];
  const steps = rawSteps.map((step, index) => ({
    order: index + 1,
    label: step.label,
    approverRole: step.approverId ? undefined : step.approverRole,
    approverId:
      index === 0 && args.assignedTo ? args.assignedTo : step.approverId,
    slaHours: step.slaHours || 72,
    status: "pending",
    decidedBy: undefined,
    decidedAt: undefined,
    reason: undefined,
  }));
  const first = steps[0];
  const approvalId = await ctx.db.insert("approvals", {
    recordType: args.recordType,
    recordId: args.recordId,
    title: args.title,
    requestedBy: args.requestedBy as never,
    assignedTo: args.assignedTo as never,
    amount: args.amount,
    status: "pending",
    createdAt: now,
    dueDate: args.dueDate ?? now + first.slaHours * 3_600_000,
    policyId: policy?._id,
    policyName: policy?.name ?? "Default approval path",
    currentStep: 0,
    steps,
  });
  await notify(ctx, {
    userId: first.approverId,
    audienceRole: first.approverId ? undefined : first.approverRole,
    type: "approval_request",
    title: `Approval required (1/${steps.length}): ${args.title}`,
    body: `${first.label}${args.amount ? ` · KES ${args.amount.toLocaleString("en-KE")}` : ""}.`,
    link: "/admin?tab=approvals",
    priority: "high",
  });
  return { approvalId, steps };
}

export async function canDecideApprovalStep(
  ctx: MutationCtx | QueryCtx,
  args: {
    viewerId: string;
    viewerRole: string;
    step: {
      approverRole?: string;
      approverId?: string;
    };
  },
) {
  if (args.step.approverId && args.step.approverId === args.viewerId)
    return true;
  if (!args.step.approverId && args.step.approverRole === args.viewerRole)
    return true;
  const delegations = await ctx.db
    .query("accessDelegations")
    .withIndex("by_delegate", (q) => q.eq("delegateId", args.viewerId as never))
    .collect();
  const now = Date.now();
  for (const delegation of delegations) {
    if (
      delegation.status !== "active" ||
      delegation.startsAt > now ||
      delegation.endsAt < now
    ) {
      continue;
    }
    if (delegation.scope !== "approvals" && delegation.scope !== "all")
      continue;
    if (args.step.approverId && delegation.delegatorId === args.step.approverId)
      return true;
    if (!args.step.approverId && args.step.approverRole) {
      const delegator = await ctx.db.get(delegation.delegatorId);
      if (
        (delegator as { gatherRole?: string } | null)?.gatherRole ===
        args.step.approverRole
      ) {
        return true;
      }
    }
  }
  return false;
}

export const createPOFromRequest = mutation({
  args: {
    requestId: v.id("procurementRequests"),
    supplierId: v.id("suppliers"),
    amount: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const viewer = await requireAccess(ctx, "procurement", "write");
    const request = await ctx.db.get(args.requestId);
    if (!request) throw new ConvexError("Purchase request not found.");
    if (["ordered", "delivered", "paid"].includes(request.status)) {
      throw new ConvexError(
        "A purchase order already exists for this request.",
      );
    }
    const supplier = await ctx.db.get(args.supplierId);
    if (!supplier) throw new ConvexError("Supplier not found.");
    const ref = await nextRef(ctx, "purchaseOrders", "PO", 4);
    const total = args.amount ?? request.estimatedCost;
    const poId = await ctx.db.insert("purchaseOrders", {
      ref,
      supplierId: args.supplierId,
      projectId: request.projectId,
      eventId: request.eventId,
      requestId: args.requestId,
      issueDate: Date.now(),
      total,
      currency: "KES",
      status: "draft",
      notes: `Raised from purchase request ${request.ref}.`,
      createdBy: viewer.userId,
      createdAt: Date.now(),
    });
    await ctx.db.patch(args.requestId, {
      status: "selected",
      selectedSupplierId: args.supplierId,
      purchaseOrderId: poId,
    });
    const { approvalId } = await createApprovalPath(ctx, {
      recordType: "purchaseOrders",
      recordId: poId as string,
      title: `${ref} — ${supplier.name}`,
      requestedBy: viewer.userId,
      amount: total,
      viewerName: viewer.name,
      departmentId: viewer.departmentId,
    });
    await logAudit(ctx, {
      action: "create",
      entity: "purchaseOrders",
      entityId: poId as string,
      summary: `Raised ${ref} for ${supplier.name} and requested approval (${approvalId}).`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return poId;
  },
});

// Where each approvable record keeps its state, which states may enter the
// queue, and which field carries the amount used to pick a policy.
const APPROVAL_SOURCE: Record<
  string,
  { field: string; from: string[]; amount: string }
> = {
  invoices: { field: "status", from: ["draft"], amount: "total" },
  expenses: {
    field: "status",
    from: ["draft", "submitted", "rejected"],
    amount: "amount",
  },
  purchaseOrders: { field: "status", from: ["draft"], amount: "total" },
  proposals: {
    field: "status",
    from: ["draft", "internal_review"],
    amount: "price",
  },
  contracts: {
    field: "approvalStatus",
    from: ["draft", "pending", "rejected"],
    amount: "value",
  },
};

export const requestApproval = mutation({
  args: {
    recordType: v.string(),
    recordId: v.string(),
    title: v.string(),
    amount: v.optional(v.number()),
    assignedTo: v.optional(v.id("users")),
    dueDate: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const viewer = await requireViewer(ctx);
    const moduleFor: Record<
      string,
      "finance" | "procurement" | "bd" | "contracts" | "events"
    > = {
      invoices: "finance",
      expenses: "finance",
      purchaseOrders: "procurement",
      proposals: "bd",
      contracts: "contracts",
    };
    const moduleName = moduleFor[args.recordType];
    if (!moduleName)
      throw new ConvexError("This record type does not support approvals.");
    await requireAccess(ctx, moduleName, "write");
    const recordId = ctx.db.normalizeId(
      args.recordType as never,
      args.recordId,
    ) as string | null;
    if (!recordId)
      throw new ConvexError("The record requesting approval was not found.");
    const target = (await ctx.db.get(recordId as never)) as Record<
      string,
      unknown
    > | null;
    if (!target || target.trashedAt) {
      throw new ConvexError("The record requesting approval was not found.");
    }
    if (!(await recordAllows(ctx, viewer, args.recordType, target))) {
      throw new ConvexError("This record is outside your assigned scope.");
    }
    const open = APPROVAL_SOURCE[args.recordType];
    const state = String(target[open.field] ?? "draft");
    if (!open.from.includes(state)) {
      throw new ConvexError(
        `Approval can only be requested while the record is ${open.from.join(" or ").replace(/_/g, " ")}; it is currently ${state.replace(/_/g, " ")}.`,
      );
    }
    // The amount decides which approval policy applies, so it is read from the
    // record rather than taken from the caller.
    const recordAmount = Number(target[open.amount]);
    const amount =
      Number.isFinite(recordAmount) && recordAmount > 0
        ? recordAmount
        : undefined;
    const alreadyPending = await ctx.db
      .query("approvals")
      .withIndex("by_record", (q) =>
        q.eq("recordType", args.recordType).eq("recordId", recordId),
      )
      .collect()
      .then((rows) => rows.some((row) => row.status === "pending"));
    if (alreadyPending) {
      throw new ConvexError(
        "This record already has a pending approval request.",
      );
    }
    const { approvalId: id } = await createApprovalPath(ctx, {
      recordType: args.recordType,
      recordId,
      title: args.title,
      requestedBy: viewer.userId,
      amount,
      assignedTo: args.assignedTo,
      dueDate: args.dueDate,
      viewerName: viewer.name,
      departmentId: viewer.departmentId,
    });
    if (args.recordType === "contracts") {
      await ctx.db.patch(
        recordId as never,
        { approvalStatus: "review" } as never,
      );
    } else if (args.recordType === "proposals") {
      await ctx.db.patch(
        recordId as never,
        { status: "internal_review" } as never,
      );
    } else {
      await ctx.db.patch(
        recordId as never,
        { status: "pending_approval" } as never,
      );
    }
    await logAudit(ctx, {
      action: "request_approval",
      entity: args.recordType,
      entityId: args.recordId,
      summary: `Approval requested by ${viewer.name}: ${args.title}`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return id;
  },
});

export const decideApproval = mutation({
  args: {
    approvalId: v.id("approvals"),
    decision: v.union(v.literal("approved"), v.literal("rejected")),
    reason: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const viewer = await requireViewer(ctx);
    await requireMfa(ctx, viewer);
    const approval = await ctx.db.get(args.approvalId);
    if (!approval) throw new ConvexError("Approval not found.");
    if (approval.status !== "pending")
      throw new ConvexError("This approval has already been decided.");
    if (approval.requestedBy && approval.requestedBy === viewer.userId) {
      throw new ConvexError(
        "Segregation of duties: you cannot approve your own request.",
      );
    }
    const reason = args.reason?.trim() || undefined;
    if (args.decision === "rejected" && !reason) {
      throw new ConvexError(
        "Give a reason when rejecting, so the requester knows what to change.",
      );
    }
    const moduleFor: Record<
      string,
      "finance" | "procurement" | "bd" | "contracts" | "events"
    > = {
      invoices: "finance",
      expenses: "finance",
      purchaseOrders: "procurement",
      proposals: "bd",
      contracts: "contracts",
    };
    const moduleName = moduleFor[approval.recordType] ?? "finance";
    await requireAccess(ctx, moduleName, "write");
    const now = Date.now();
    type Step = {
      order: number;
      label: string;
      approverRole?: string;
      approverId?: string;
      slaHours: number;
      status: string;
      decidedBy?: string;
      decidedAt?: number;
      reason?: string;
    };
    const steps: Step[] = approval.steps?.length
      ? approval.steps.map((step) => ({ ...step }))
      : [
          {
            order: 1,
            label: "Approval",
            approverRole: undefined,
            approverId: approval.assignedTo
              ? String(approval.assignedTo)
              : undefined,
            slaHours: 72,
            status: "pending",
          },
        ];
    const currentIndex = Math.min(
      Math.max(approval.currentStep ?? 0, 0),
      steps.length - 1,
    );
    const current = steps[currentIndex];
    if (current.status !== "pending")
      throw new ConvexError("This approval step is already complete.");
    if (approval.steps?.length) {
      const allowed = await canDecideApprovalStep(ctx, {
        viewerId: viewer.userId,
        viewerRole: viewer.role,
        step: current,
      });
      if (!allowed) {
        throw new ConvexError(
          "You are not the assigned approver for this step and have no active delegation.",
        );
      }
    }
    steps[currentIndex] = {
      ...current,
      status: args.decision,
      decidedBy: viewer.userId,
      decidedAt: now,
      reason,
    };
    const final =
      args.decision === "rejected" || currentIndex >= steps.length - 1;
    const nextIndex = final ? currentIndex : currentIndex + 1;
    const next = final ? null : steps[nextIndex];
    await ctx.db.patch(args.approvalId, {
      steps,
      currentStep: nextIndex,
      ...(final
        ? {
            status: args.decision,
            decidedBy: viewer.userId as never,
            decidedAt: now,
            reason,
            completedAt: now,
          }
        : {
            dueDate: now + next!.slaHours * 3_600_000,
          }),
    });
    await ctx.db.insert("approvalDecisions", {
      approvalId: args.approvalId,
      stepOrder: current.order,
      stepLabel: current.label,
      decision: args.decision,
      decidedBy: viewer.userId as never,
      decidedByName: viewer.name,
      reason,
      createdAt: now,
    });
    if (final) {
      const target = await ctx.db.get(approval.recordId as never);
      if (target) {
        if (approval.recordType === "contracts") {
          await ctx.db.patch(
            approval.recordId as never,
            {
              approvalStatus:
                args.decision === "approved" ? "approved" : "rejected",
            } as never,
          );
        } else {
          const statusMap: Record<string, Record<string, string>> = {
            invoices: { approved: "issued", rejected: "draft" },
            expenses: { approved: "approved", rejected: "rejected" },
            purchaseOrders: { approved: "issued", rejected: "cancelled" },
            proposals: { approved: "approved", rejected: "draft" },
          };
          const status = statusMap[approval.recordType]?.[args.decision];
          if (status) {
            await ctx.db.patch(
              approval.recordId as never,
              {
                status,
                ...(args.decision === "approved" &&
                approval.recordType === "invoices"
                  ? { approvedBy: viewer.userId, approvedAt: now }
                  : {}),
                ...(args.decision === "approved" &&
                approval.recordType === "expenses"
                  ? { approvedBy: viewer.userId, approvedAt: now }
                  : {}),
              } as never,
            );
          }
        }
      }
    }
    await logActivity(ctx, {
      recordType: approval.recordType,
      recordId: approval.recordId,
      type: final ? args.decision : "approval_step",
      summary: final
        ? `${approval.title} ${args.decision} by ${viewer.name}${reason ? ` — ${reason}` : ""}.`
        : `${approval.title} passed ${current.label} by ${viewer.name}; awaiting ${next!.label}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    await logAudit(ctx, {
      action: final ? `approval_${args.decision}` : "approval_step_approved",
      entity: approval.recordType,
      entityId: approval.recordId,
      summary: final
        ? `${approval.title} ${args.decision} by ${viewer.name}.`
        : `${approval.title}: step "${current.label}" approved by ${viewer.name}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    if (final && approval.requestedBy) {
      const decisionLink =
        moduleName === "procurement"
          ? "/procurement"
          : moduleName === "bd"
            ? "/business-development"
            : moduleName === "contracts"
              ? "/contracts"
              : moduleName === "events"
                ? "/events"
                : "/finance";
      await notify(ctx, {
        userId: approval.requestedBy as string,
        type: "approval_decided",
        title: `${approval.title} ${args.decision}`,
        body: reason ?? "The approval queue item has been decided.",
        link: decisionLink,
        priority: "high",
      });
    }
    if (!final && next) {
      await notify(ctx, {
        userId: next.approverId,
        audienceRole: next.approverId ? undefined : next.approverRole,
        type: "approval_request",
        title: `Approval required (${nextIndex + 1}/${steps.length}): ${approval.title}`,
        body: `${next.label}${approval.amount ? ` · KES ${Number(approval.amount).toLocaleString("en-KE")}` : ""}.`,
        link: "/admin?tab=approvals",
        priority: "high",
      });
    }
    return true;
  },
});

export const escalateApprovals = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const pending = await ctx.db
      .query("approvals")
      .withIndex("by_status", (q) => q.eq("status", "pending"))
      .collect();
    let escalated = 0;
    for (const approval of pending) {
      if (!approval.dueDate || approval.dueDate > now) continue;
      if (
        approval.lastEscalatedAt &&
        now - approval.lastEscalatedAt < 86_400_000
      )
        continue;
      const current = approval.steps?.[approval.currentStep ?? 0];
      await ctx.db.patch(approval._id, { lastEscalatedAt: now });
      await notify(ctx, {
        userId: current?.approverId,
        audienceRole: current?.approverId ? undefined : current?.approverRole,
        type: "approval_overdue",
        title: `Approval overdue: ${approval.title}`,
        body: `${current?.label ?? "Approval"} is past its SLA${approval.amount ? ` · KES ${Number(approval.amount).toLocaleString("en-KE")}` : ""}. Decide or delegate now.`,
        link: "/admin?tab=approvals",
        priority: "critical",
      });
      if (now - approval.dueDate > 48 * 3_600_000) {
        await notify(ctx, {
          audienceRole: "executive",
          type: "approval_escalated",
          title: `Escalated: ${approval.title}`,
          body: `This approval has breached its SLA by more than 48 hours. Review the owner and unblock the decision.`,
          link: "/admin?tab=approvals",
          priority: "critical",
        });
      }
      await logAudit(ctx, {
        action: "approval_sla_escalated",
        entity: approval.recordType,
        entityId: approval.recordId,
        summary: `Approval SLA breached for "${approval.title}"; current step ${current?.label ?? "approval"} notified.`,
      });
      escalated += 1;
    }
    return escalated;
  },
});

export const checkIn = mutation({
  args: { registrationId: v.id("registrations") },
  handler: async (ctx, args) => {
    const viewer = await requireAccess(ctx, "guests", "write");
    const registration = await ctx.db.get(args.registrationId);
    if (!registration) throw new ConvexError("Registration not found.");
    if (registration.checkInAt) {
      throw new ConvexError(
        `Duplicate check-in blocked: ${registration.guestName} was already checked in at ${new Date(registration.checkInAt).toLocaleTimeString("en-KE")}.`,
      );
    }
    if (!["registered", "approved"].includes(registration.status)) {
      throw new ConvexError(
        `Guest status "${registration.status}" cannot be checked in.`,
      );
    }
    if (!["paid", "not_required"].includes(registration.paymentStatus)) {
      throw new ConvexError(
        "Payment is not verified. Confirm payment before check-in.",
      );
    }
    await ctx.db.patch(args.registrationId, {
      status: "checked_in",
      checkInAt: Date.now(),
    });
    await logActivity(ctx, {
      recordType: "registrations",
      recordId: args.registrationId,
      type: "check_in",
      summary: `${registration.guestName} checked in by ${viewer.name}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    await logAudit(ctx, {
      action: "check_in",
      entity: "registrations",
      entityId: args.registrationId,
      summary: `Checked in ${registration.guestName} (${registration.ref}).`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return true;
  },
});

export const setDeliverableStatus = mutation({
  args: {
    sponsorshipId: v.id("sponsorships"),
    index: v.number(),
    status: v.union(
      v.literal("promised"),
      v.literal("in_progress"),
      v.literal("delivered"),
    ),
  },
  handler: async (ctx, args) => {
    const viewer = await requireAccess(ctx, "sponsors", "write");
    const sponsorship = await ctx.db.get(args.sponsorshipId);
    if (!sponsorship) throw new ConvexError("Sponsorship not found.");
    const deliverables = [...(sponsorship.deliverables ?? [])];
    if (!deliverables[args.index])
      throw new ConvexError("Deliverable not found.");
    deliverables[args.index] = {
      ...deliverables[args.index],
      status: args.status,
    };
    const allDelivered = deliverables.every((d) => d.status === "delivered");
    await ctx.db.patch(args.sponsorshipId, {
      deliverables,
      status: allDelivered
        ? "fulfilled"
        : sponsorship.status === "fulfilled"
          ? "agreed"
          : sponsorship.status,
    });
    await logAudit(ctx, {
      action: "fulfilment",
      entity: "sponsorships",
      entityId: args.sponsorshipId,
      summary: `Deliverable "${deliverables[args.index].benefit}" marked ${args.status} by ${viewer.name}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return true;
  },
});

async function readableNotification(
  ctx: MutationCtx,
  id: Id<"notifications">,
  viewer: Awaited<ReturnType<typeof requireViewer>>,
) {
  const n = await ctx.db.get(id);
  if (!n) throw new ConvexError("Notification not found.");
  if (n.userId && n.userId !== viewer.userId)
    throw new ConvexError("Not your notification.");
  if (!n.userId && n.audienceRole && n.audienceRole !== viewer.role) {
    throw new ConvexError("This notification is addressed to another role.");
  }
  return n;
}

export const markNotificationRead = mutation({
  args: { id: v.id("notifications") },
  handler: async (ctx, args) => {
    const viewer = await requireViewer(ctx);
    const notification = await readableNotification(ctx, args.id, viewer);
    const existing = await ctx.db
      .query("notificationReads")
      .withIndex("by_notification_user", (q) =>
        q.eq("notificationId", notification._id).eq("userId", viewer.userId),
      )
      .first();
    const now = Date.now();
    if (existing) {
      await ctx.db.patch(existing._id, { readAt: now });
    } else {
      await ctx.db.insert("notificationReads", {
        notificationId: notification._id,
        userId: viewer.userId,
        readAt: now,
      });
    }
    // Personal notifications retain the legacy marker so older clients agree
    // with the per-user read ledger. Role-wide notifications never use it.
    if (notification.userId === viewer.userId) {
      await ctx.db.patch(notification._id, { readAt: now });
    }
    return true;
  },
});

export const markNotificationUnread = mutation({
  args: { id: v.id("notifications") },
  handler: async (ctx, args) => {
    const viewer = await requireViewer(ctx);
    const notification = await readableNotification(ctx, args.id, viewer);
    const existing = await ctx.db
      .query("notificationReads")
      .withIndex("by_notification_user", (q) =>
        q.eq("notificationId", notification._id).eq("userId", viewer.userId),
      )
      .first();
    if (existing) await ctx.db.delete(existing._id);
    if (notification.userId === viewer.userId) {
      await ctx.db.patch(notification._id, { readAt: undefined });
    }
    return true;
  },
});

export const markAllNotificationsRead = mutation({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireViewer(ctx);
    const rows = await ctx.db.query("notifications").collect();
    const reads = await ctx.db
      .query("notificationReads")
      .withIndex("by_user", (q) => q.eq("userId", viewer.userId))
      .collect();
    const readIds = new Set(reads.map((row) => row.notificationId as string));
    const now = Date.now();
    for (const row of rows) {
      const visible =
        !row.userId ||
        row.userId === viewer.userId ||
        row.audienceRole === viewer.role;
      if (!visible) continue;
      if (!readIds.has(row._id as string)) {
        await ctx.db.insert("notificationReads", {
          notificationId: row._id,
          userId: viewer.userId,
          readAt: now,
        });
      }
      if (row.userId === viewer.userId && !row.readAt) {
        await ctx.db.patch(row._id, { readAt: now });
      }
    }
    return true;
  },
});

export const runAutomations = mutation({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireAdmin(ctx);
    const rules = await ctx.db.query("automationRules").collect();
    const now = Date.now();
    const results: { rule: string; result: string; message: string }[] = [];
    const Record1 = await ctx.db
      .query("invoices")
      .withIndex("by_status", (q) => q.eq("status", "issued"))
      .collect();
    const partial = await ctx.db
      .query("invoices")
      .withIndex("by_status", (q) => q.eq("status", "partially_paid"))
      .collect();
    const overdueCandidates = [...Record1, ...partial].filter(
      (i) => i.dueDate < now,
    );
    const contracts = await ctx.db.query("contracts").collect();
    const properties = await ctx.db.query("eventProperties").collect();
    const tasks = await ctx.db.query("tasks").collect();
    const compliance = await ctx.db.query("complianceItems").collect();

    for (const rule of rules) {
      if (!rule.enabled) {
        results.push({
          rule: rule.name,
          result: "skipped",
          message: "Rule disabled by administrator.",
        });
        continue;
      }
      let executed = 0;
      const messages: string[] = [];
      if (rule.trigger === "invoice_overdue") {
        for (const invoice of overdueCandidates) {
          const dedupeKey = `invoice_overdue:${invoice._id}`;
          const seen = await ctx.db
            .query("automationExecutions")
            .withIndex("by_rule", (q) => q.eq("ruleId", rule._id))
            .collect()
            .then((rows) => rows.some((r) => r.dedupeKey === dedupeKey));
          if (seen) continue;
          await ctx.db.patch(invoice._id, { status: "overdue" });
          await ctx.db.insert("tasks", {
            title: `Follow up overdue invoice ${invoice.number}`,
            organisationId: invoice.organisationId,
            projectId: invoice.projectId,
            relatedType: "invoices",
            relatedId: invoice._id as string,
            dueDate: now + 2 * DAY,
            priority: "high",
            status: "todo",
            description: `Automatically raised because ${invoice.number} passed its due date with KES ${(invoice.total - invoice.amountPaid).toLocaleString("en-KE")} outstanding.`,
            createdAt: now,
            createdBy: viewer.userId,
          });
          await notify(ctx, {
            type: "invoice_overdue",
            title: `Invoice ${invoice.number} is overdue`,
            body: `KES ${(invoice.total - invoice.amountPaid).toLocaleString("en-KE")} outstanding. A follow-up task was created.`,
            link: "/finance",
            audienceRole: "finance_manager",
            priority: "high",
          });
          await ctx.db.insert("automationExecutions", {
            ruleId: rule._id,
            ruleName: rule.name,
            result: "success",
            message: `Invoice ${invoice.number} marked overdue and follow-up task created.`,
            dedupeKey,
            createdAt: now,
          });
          executed++;
        }
      } else if (rule.trigger === "contract_expiring") {
        for (const contract of contracts) {
          if (!contract.expiryDate) continue;
          const days = Math.ceil((contract.expiryDate - now) / DAY);
          if (days > 30 || days < 0) continue;
          const dedupeKey = `contract_expiring:${contract._id}:${new Date().toDateString()}`;
          const seen = await ctx.db
            .query("automationExecutions")
            .withIndex("by_rule", (q) => q.eq("ruleId", rule._id))
            .collect()
            .then((rows) => rows.some((r) => r.dedupeKey === dedupeKey));
          if (seen) continue;
          if (contract.status !== "expiring")
            await ctx.db.patch(contract._id, { status: "expiring" });
          await notify(ctx, {
            type: "contract_expiring",
            title: `Contract expiring in ${days} days: ${contract.title}`,
            body: "Review renewal terms and assign an owner.",
            link: "/contracts",
            audienceRole: "ops_manager",
            priority: days <= 14 ? "high" : "normal",
          });
          await ctx.db.insert("automationExecutions", {
            ruleId: rule._id,
            ruleName: rule.name,
            result: "success",
            message: `${contract.ref} expires in ${days} days.`,
            dedupeKey,
            createdAt: now,
          });
          executed++;
        }
      } else if (rule.trigger === "licence_expiring") {
        for (const property of properties) {
          if (!property.licenceExpiry) continue;
          const days = Math.ceil((property.licenceExpiry - now) / DAY);
          if (days > 45 || days < 0) continue;
          const dedupeKey = `licence_expiring:${property._id}:${new Date().toDateString()}`;
          const seen = await ctx.db
            .query("automationExecutions")
            .withIndex("by_rule", (q) => q.eq("ruleId", rule._id))
            .collect()
            .then((rows) => rows.some((r) => r.dedupeKey === dedupeKey));
          if (seen) continue;
          await notify(ctx, {
            type: "licence_expiring",
            title: `Licence review due: ${property.name}`,
            body: `${days} days until the recorded licence expiry. Confirm reporting and renewal obligations.`,
            link: "/properties",
            audienceRole: "executive",
            priority: "high",
          });
          await ctx.db.insert("automationExecutions", {
            ruleId: rule._id,
            ruleName: rule.name,
            result: "success",
            message: `${property.name} licence expires in ${days} days.`,
            dedupeKey,
            createdAt: now,
          });
          executed++;
        }
      } else if (rule.trigger === "deadline_passed") {
        for (const complianceItem of compliance) {
          if (
            complianceItem.dueDate > now ||
            complianceItem.status === "complete"
          )
            continue;
          const dedupeKey = `compliance_overdue:${complianceItem._id}:${new Date().toDateString()}`;
          const seen = await ctx.db
            .query("automationExecutions")
            .withIndex("by_rule", (q) => q.eq("ruleId", rule._id))
            .collect()
            .then((rows) => rows.some((r) => r.dedupeKey === dedupeKey));
          if (seen) continue;
          await ctx.db.patch(complianceItem._id, { status: "overdue" });
          await notify(ctx, {
            type: "compliance_overdue",
            title: `Compliance deadline passed: ${complianceItem.title}`,
            body: "Open the compliance calendar and record corrective action.",
            link: "/risk",
            audienceRole: "ops_manager",
            priority: "critical",
          });
          await ctx.db.insert("automationExecutions", {
            ruleId: rule._id,
            ruleName: rule.name,
            result: "success",
            message: `${complianceItem.title} marked overdue.`,
            dedupeKey,
            createdAt: now,
          });
          executed++;
        }
      } else if (rule.trigger === "task_due") {
        const upcoming = tasks.filter(
          (t) =>
            t.dueDate &&
            t.dueDate < now + 3 * DAY &&
            t.status !== "done" &&
            t.dueDate > now,
        );
        for (const task of upcoming) {
          const dedupeKey = `task_due:${task._id}:${new Date().toDateString()}`;
          const seen = await ctx.db
            .query("automationExecutions")
            .withIndex("by_rule", (q) => q.eq("ruleId", rule._id))
            .collect()
            .then((rows) => rows.some((r) => r.dedupeKey === dedupeKey));
          if (seen || !task.assigneeId) continue;
          await notify(ctx, {
            userId: task.assigneeId as string,
            type: "task_due",
            title: `Task due soon: ${task.title}`,
            body: "This task is due within three days.",
            link: task.projectId
              ? `/projects/${task.projectId}`
              : task.eventId
                ? `/events/${task.eventId}`
                : "/dashboard",
            priority: task.priority === "high" ? "high" : "normal",
          });
          await ctx.db.insert("automationExecutions", {
            ruleId: rule._id,
            ruleName: rule.name,
            result: "success",
            message: `Reminder sent for "${task.title}".`,
            dedupeKey,
            createdAt: now,
          });
          executed++;
        }
      }
      if (executed === 0)
        messages.push("No records currently meet this rule's conditions.");
      await ctx.db.patch(rule._id, {
        lastRunAt: now,
        runCount: rule.runCount + executed,
      });
      results.push({
        rule: rule.name,
        result: executed > 0 ? "success" : "no_action",
        message:
          messages.join(" ") ||
          `${executed} record${executed === 1 ? "" : "s"} processed.`,
      });
    }
    await logAudit(ctx, {
      action: "automation_run",
      entity: "automationRules",
      summary: `Automation run by ${viewer.name}: ${results.filter((r) => r.result === "success").length} rule(s) executed.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return results;
  },
});

export async function addTask(
  ctx: MutationCtx,
  data: {
    title: string;
    dueDate?: number;
    projectId?: string;
    eventId?: string;
    priority?: string;
    description?: string;
    assigneeId?: string;
  },
) {
  return await ctx.db.insert("tasks", {
    title: data.title,
    description: data.description,
    projectId: data.projectId as never,
    eventId: data.eventId as never,
    assigneeId: data.assigneeId as never,
    dueDate: data.dueDate,
    priority: data.priority ?? "medium",
    status: "todo",
    createdAt: Date.now(),
  });
}
