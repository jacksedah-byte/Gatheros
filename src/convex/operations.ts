import { ConvexError, v } from "convex/values";
import {
  internalMutation,
  internalQuery,
  mutation,
  query,
} from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import schema from "./schema";
import {
  can,
  requireAccess,
  requireAdmin,
  requireMfa,
  requireViewer,
} from "./lib/access";
import { logAudit, notify } from "./lib/audit";
import { consumeRateLimit } from "./lib/rateLimit";
import {
  buildReadiness,
  formatBytes,
  normalizeOperationsPolicy,
  retentionCutoff,
} from "./lib/operations";

const DAY = 86_400_000;
const SNAPSHOT_LIMIT = 1_000;
const RETENTION_BATCH = 80;

// Authentication credentials, session material and MFA secrets must never be
// copied into a downloadable logical snapshot.
const SNAPSHOT_EXCLUSIONS = new Set([
  "authAccounts",
  "authSessions",
  "authRefreshTokens",
  "authVerificationCodes",
  "authVerifiers",
  "authRateLimits",
  "mfaFactors",
  "mfaSessions",
]);

type TableRow = Record<string, unknown>;

async function operationsPolicy(ctx: QueryCtx | MutationCtx) {
  const setting = await ctx.db
    .query("settings")
    .withIndex("by_key", (q) => q.eq("key", "operations_policy"))
    .first();
  return {
    configured: Boolean(setting),
    policy: normalizeOperationsPolicy(setting?.value),
  };
}

async function snapshotRows(ctx: QueryCtx, table: string) {
  const queryBuilder = ctx.db.query(table as never) as unknown as {
    take: (limit: number) => Promise<TableRow[]>;
  };
  return queryBuilder.take(SNAPSHOT_LIMIT + 1);
}

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

export const providerStatus = query({
  args: {},
  handler: async (ctx) => {
    await requireAccess(ctx, "admin", "read");
    return {
      email: Boolean(process.env.RESEND_API_KEY && process.env.COMM_FROM_EMAIL),
      sms: Boolean(
        process.env.TWILIO_ACCOUNT_SID &&
        process.env.TWILIO_AUTH_TOKEN &&
        process.env.TWILIO_FROM_NUMBER,
      ),
      whatsapp: Boolean(
        process.env.TWILIO_ACCOUNT_SID &&
        process.env.TWILIO_AUTH_TOKEN &&
        process.env.WHATSAPP_FROM_NUMBER,
      ),
      emailFrom: process.env.COMM_FROM_EMAIL ?? null,
      siteUrl: process.env.SITE_URL ?? null,
    };
  },
});

export const overview = query({
  args: {},
  handler: async (ctx) => {
    await requireAccess(ctx, "admin", "read");
    const [
      { configured, policy },
      queuedRows,
      failedRows,
      notConfiguredRows,
      sendingRows,
      recentOutbox,
      errorRows,
      portalLinks,
      backupRows,
      rateRows,
    ] = await Promise.all([
      operationsPolicy(ctx),
      ctx.db
        .query("outboxMessages")
        .withIndex("by_status", (q) => q.eq("status", "queued"))
        .take(500),
      ctx.db
        .query("outboxMessages")
        .withIndex("by_status", (q) => q.eq("status", "failed"))
        .take(500),
      ctx.db
        .query("outboxMessages")
        .withIndex("by_status", (q) => q.eq("status", "not_configured"))
        .take(500),
      ctx.db
        .query("outboxMessages")
        .withIndex("by_status", (q) => q.eq("status", "sending"))
        .take(100),
      ctx.db.query("outboxMessages").order("desc").take(30),
      ctx.db
        .query("errorLogs")
        .withIndex("by_status", (q) => q.eq("status", "open"))
        .take(200),
      ctx.db.query("portalLinks").order("desc").take(300),
      ctx.db.query("backupSnapshots").order("desc").take(20),
      ctx.db.query("rateLimits").order("desc").take(20),
    ]);

    const now = Date.now();
    const activePortals = portalLinks.filter(
      (link) => link.status === "active" && link.expiresAt > now,
    ).length;
    const expiredPortals = portalLinks.filter(
      (link) => link.status === "active" && link.expiresAt <= now,
    ).length;
    const lastBackup = backupRows[0] ?? null;
    const lastBackupAgeDays = lastBackup
      ? Math.floor((now - lastBackup.createdAt) / DAY)
      : null;
    const queue = {
      queued: queuedRows.length,
      failed: failedRows.length,
      notConfigured: notConfiguredRows.length,
      sending: sendingRows.length,
    };
    const criticalErrors = errorRows.filter(
      (row) => row.severity === "critical",
    ).length;
    const checks = buildReadiness({
      email: Boolean(process.env.RESEND_API_KEY && process.env.COMM_FROM_EMAIL),
      sms: Boolean(
        process.env.TWILIO_ACCOUNT_SID &&
        process.env.TWILIO_AUTH_TOKEN &&
        process.env.TWILIO_FROM_NUMBER,
      ),
      whatsapp: Boolean(
        process.env.TWILIO_ACCOUNT_SID &&
        process.env.TWILIO_AUTH_TOKEN &&
        process.env.WHATSAPP_FROM_NUMBER,
      ),
      queue,
      backups: backupRows,
      openErrors: errorRows.length,
      criticalErrors,
      activePortals,
      expiredPortals,
      policyConfigured: configured,
      lastBackupAgeDays,
      backupReminderDays: policy.backupReminderDays,
    });

    const backups = await Promise.all(
      backupRows.map(async (row) => ({
        ...row,
        url: await ctx.storage.getUrl(row.storageId),
        sizeLabel: formatBytes(row.sizeBytes),
      })),
    );

    return {
      generatedAt: now,
      configured,
      policy,
      checks,
      queue,
      recentOutbox,
      errors: errorRows.slice(0, 25),
      portals: {
        active: activePortals,
        expired: expiredPortals,
        total: portalLinks.length,
      },
      backups,
      rateLimits: rateRows,
      providerStatus: {
        email: Boolean(
          process.env.RESEND_API_KEY && process.env.COMM_FROM_EMAIL,
        ),
        sms: Boolean(
          process.env.TWILIO_ACCOUNT_SID &&
          process.env.TWILIO_AUTH_TOKEN &&
          process.env.TWILIO_FROM_NUMBER,
        ),
        whatsapp: Boolean(
          process.env.TWILIO_ACCOUNT_SID &&
          process.env.TWILIO_AUTH_TOKEN &&
          process.env.WHATSAPP_FROM_NUMBER,
        ),
      },
      readiness: checks.every((check) => check.status === "ready")
        ? "ready"
        : checks.some((check) => check.status === "blocked")
          ? "blocked"
          : "attention",
    };
  },
});

export const reconciliation = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireAccess(ctx, "admin", "read");
    const financeAllowed = can(viewer.role, "finance", "read");
    if (!financeAllowed) {
      return {
        generatedAt: Date.now(),
        restricted: true,
        totals: { invoices: 0, payments: 0, confirmedValue: 0, issues: 0 },
        issues: [] as {
          id: string;
          severity: string;
          type: string;
          title: string;
          detail: string;
          href: string;
        }[],
      };
    }
    const [invoices, payments] = await Promise.all([
      ctx.db.query("invoices").order("desc").take(1_500),
      ctx.db.query("payments").order("desc").take(1_500),
    ]);
    const confirmed = payments.filter(
      (payment) => payment.status === "confirmed" && payment.direction === "in",
    );
    const byInvoice = new Map<string, typeof confirmed>();
    for (const payment of confirmed) {
      if (!payment.invoiceId) continue;
      const rows = byInvoice.get(String(payment.invoiceId)) ?? [];
      rows.push(payment);
      byInvoice.set(String(payment.invoiceId), rows);
    }

    const issues: {
      id: string;
      severity: "high" | "medium" | "low";
      type: string;
      title: string;
      detail: string;
      href: string;
    }[] = [];

    for (const invoice of invoices) {
      const matched = byInvoice.get(String(invoice._id)) ?? [];
      const matchedValue = roundMoney(
        matched.reduce((sum, payment) => sum + Number(payment.amount), 0),
      );
      const recorded = roundMoney(Number(invoice.amountPaid));
      const total = roundMoney(Number(invoice.total));
      if (Math.abs(matchedValue - recorded) > 0.01) {
        issues.push({
          id: `invoice-balance-${invoice._id}`,
          severity: "high",
          type: "Invoice balance",
          title: `${invoice.number} recorded balance differs from payments`,
          detail: `Invoice records ${recorded.toLocaleString("en-KE")} paid; confirmed payment records total ${matchedValue.toLocaleString("en-KE")}. Review the receipt history.`,
          href: "/finance",
        });
      }
      if (invoice.status === "paid" && recorded < total - 0.01) {
        issues.push({
          id: `invoice-status-${invoice._id}`,
          severity: "high",
          type: "Invoice status",
          title: `${invoice.number} is marked paid but is not settled`,
          detail: `Outstanding balance of ${(total - recorded).toLocaleString("en-KE")} ${invoice.currency}.`,
          href: "/finance",
        });
      }
      if (
        ["issued", "partially_paid", "overdue"].includes(invoice.status) &&
        recorded >= total - 0.01
      ) {
        issues.push({
          id: `invoice-settled-${invoice._id}`,
          severity: "medium",
          type: "Invoice status",
          title: `${invoice.number} appears settled but remains ${invoice.status.replace(/_/g, " ")}`,
          detail: "Confirm the final payment and close the receivable.",
          href: "/finance",
        });
      }
      if (recorded > total + 0.01) {
        issues.push({
          id: `invoice-overpaid-${invoice._id}`,
          severity: "high",
          type: "Overpayment",
          title: `${invoice.number} records more paid than invoiced`,
          detail: `Recorded ${recorded.toLocaleString("en-KE")} against an invoice total of ${total.toLocaleString("en-KE")}.`,
          href: "/finance",
        });
      }
    }

    const references = new Map<string, number>();
    for (const payment of confirmed) {
      const reference = payment.reference?.trim().toLowerCase();
      if (!reference) continue;
      references.set(reference, (references.get(reference) ?? 0) + 1);
    }
    for (const [reference, count] of references) {
      if (count > 1) {
        issues.push({
          id: `duplicate-reference-${reference}`,
          severity: "high",
          type: "Duplicate receipt",
          title: `Payment reference reused ${count} times`,
          detail: `"${reference}" appears in multiple confirmed receipts. Check for double posting.`,
          href: "/finance",
        });
      }
    }

    for (const payment of payments) {
      if (Number(payment.amount) <= 0) {
        issues.push({
          id: `payment-amount-${payment._id}`,
          severity: "high",
          type: "Payment value",
          title: "Payment has a non-positive amount",
          detail: `Reference ${payment.reference ?? "not recorded"} is recorded as ${payment.amount}.`,
          href: "/finance",
        });
      }
      if (payment.date > Date.now() + DAY) {
        issues.push({
          id: `payment-date-${payment._id}`,
          severity: "medium",
          type: "Payment date",
          title: "Payment is dated in the future",
          detail: `Reference ${payment.reference ?? "not recorded"} is dated ${new Date(payment.date).toLocaleDateString("en-KE")}.`,
          href: "/finance",
        });
      }
      if (!payment.invoiceId && !payment.purchaseOrderId) {
        issues.push({
          id: `payment-unallocated-${payment._id}`,
          severity: "low",
          type: "Unallocated payment",
          title: "Payment is not linked to an invoice or purchase order",
          detail: `Reference ${payment.reference ?? "not recorded"} has no source record.`,
          href: "/finance",
        });
      }
    }

    const issueOrder = { high: 0, medium: 1, low: 2 } as const;
    issues.sort((a, b) => issueOrder[a.severity] - issueOrder[b.severity]);
    return {
      generatedAt: Date.now(),
      restricted: false,
      totals: {
        invoices: invoices.length,
        payments: payments.length,
        confirmedValue: roundMoney(
          confirmed.reduce((sum, payment) => sum + Number(payment.amount), 0),
        ),
        issues: issues.length,
      },
      issues: issues.slice(0, 80),
    };
  },
});

export const accountingPack = query({
  args: { from: v.optional(v.number()), to: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const viewer = await requireAccess(ctx, "admin", "read");
    if (!can(viewer.role, "finance", "read")) {
      return {
        restricted: true,
        generatedAt: Date.now(),
        from: 0,
        to: 0,
        rows: [] as {
          recordType: string;
          reference: string;
          date: number;
          description: string;
          debit: number;
          credit: number;
          currency: string;
          status: string;
        }[],
      };
    }
    const now = Date.now();
    const to = args.to ?? now;
    const from =
      args.from ?? new Date(new Date(now).getFullYear(), 0, 1).getTime();
    const [invoices, payments, expenses, organisations] = await Promise.all([
      ctx.db.query("invoices").order("desc").take(2_000),
      ctx.db.query("payments").order("desc").take(2_000),
      ctx.db.query("expenses").order("desc").take(2_000),
      ctx.db.query("organisations").order("asc").take(500),
    ]);
    const orgName = new Map(
      organisations.map((organisation) => [
        String(organisation._id),
        organisation.name,
      ]),
    );
    const rows: {
      recordType: string;
      reference: string;
      date: number;
      description: string;
      debit: number;
      credit: number;
      currency: string;
      status: string;
    }[] = [];
    for (const invoice of invoices) {
      if (invoice.issueDate < from || invoice.issueDate > to) continue;
      if (["draft", "cancelled", "credited"].includes(invoice.status)) continue;
      rows.push({
        recordType: "Sales invoice",
        reference: invoice.number,
        date: invoice.issueDate,
        description: `${orgName.get(String(invoice.organisationId)) ?? "Client invoice"} · due ${new Date(invoice.dueDate).toISOString().slice(0, 10)}`,
        debit: roundMoney(invoice.total),
        credit: 0,
        currency: invoice.currency,
        status: invoice.status,
      });
    }
    for (const payment of payments) {
      if (payment.date < from || payment.date > to) continue;
      if (payment.status !== "confirmed") continue;
      rows.push({
        recordType:
          payment.direction === "in" ? "Client receipt" : "Supplier payment",
        reference: payment.reference ?? payment._id.slice(-8),
        date: payment.date,
        description:
          payment.direction === "in"
            ? "Confirmed client receipt"
            : "Confirmed supplier payment",
        debit: payment.direction === "in" ? 0 : roundMoney(payment.amount),
        credit: payment.direction === "in" ? roundMoney(payment.amount) : 0,
        currency: payment.currency,
        status: payment.status,
      });
    }
    for (const expense of expenses) {
      if (expense.date < from || expense.date > to) continue;
      if (expense.status !== "approved") continue;
      rows.push({
        recordType: "Approved expense",
        reference: expense.ref,
        date: expense.date,
        description: expense.description,
        debit: roundMoney(expense.amount),
        credit: 0,
        currency: expense.currency,
        status: expense.status,
      });
    }
    rows.sort((a, b) => b.date - a.date);
    return {
      restricted: false,
      generatedAt: now,
      from,
      to,
      rows: rows.slice(0, 5_000),
    };
  },
});

export const savePolicy = mutation({
  args: {
    retentionDays: v.number(),
    errorRetentionDays: v.number(),
    backupReminderDays: v.number(),
    portalLinkDays: v.number(),
    portalViewLimit: v.number(),
    portalReplyLimit: v.number(),
    portalWindowMinutes: v.number(),
  },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    const policy = normalizeOperationsPolicy(args);
    const existing = await ctx.db
      .query("settings")
      .withIndex("by_key", (q) => q.eq("key", "operations_policy"))
      .first();
    const value = {
      ...policy,
      reviewedAt: Date.now(),
      reviewedBy: viewer.userId,
    };
    if (existing) {
      await ctx.db.patch(existing._id, { value, updatedAt: Date.now() });
    } else {
      await ctx.db.insert("settings", {
        key: "operations_policy",
        value,
        updatedAt: Date.now(),
      });
    }
    await logAudit(ctx, {
      action: "operations_policy_saved",
      entity: "settings",
      entityId: existing?._id,
      summary: `${viewer.name} saved the Phase Four operations policy.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return policy;
  },
});

export const reportClientError = mutation({
  args: {
    message: v.string(),
    stack: v.optional(v.string()),
    source: v.string(),
    href: v.optional(v.string()),
    userAgent: v.optional(v.string()),
    severity: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const viewer = await requireViewer(ctx);
    await consumeRateLimit(ctx, {
      key: `error-report:${viewer.userId}`,
      limit: 20,
      windowMs: 3_600_000,
      message: "Too many error reports. The issue has already been recorded.",
    });
    const message = args.message.trim().slice(0, 1_200);
    if (!message) return null;
    const severity = ["critical", "error", "warning"].includes(
      args.severity ?? "",
    )
      ? (args.severity as string)
      : "error";
    const id = await ctx.db.insert("errorLogs", {
      message,
      stack: args.stack?.trim().slice(0, 8_000) || undefined,
      source: args.source.trim().slice(0, 120) || "client",
      href: args.href?.trim().slice(0, 600) || undefined,
      userId: viewer.userId,
      userAgent: args.userAgent?.trim().slice(0, 400) || undefined,
      severity,
      status: "open",
      createdAt: Date.now(),
    });
    if (severity === "critical") {
      await notify(ctx, {
        audienceRole: "super_admin",
        type: "runtime_error",
        title: "Critical runtime error recorded",
        body: `${message.slice(0, 180)}${args.href ? ` · ${args.href}` : ""}`,
        link: "/operations",
        priority: "high",
      });
    }
    return id;
  },
});

export const resolveError = mutation({
  args: {
    id: v.id("errorLogs"),
    status: v.union(v.literal("resolved"), v.literal("ignored")),
  },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    const row = await ctx.db.get(args.id);
    if (!row) throw new ConvexError("Error entry not found.");
    await ctx.db.patch(args.id, {
      status: args.status,
      resolvedAt: Date.now(),
      resolvedBy: viewer.userId,
    });
    await logAudit(ctx, {
      action: `runtime_error_${args.status}`,
      entity: "errorLogs",
      entityId: args.id,
      summary: `${viewer.name} marked a runtime error ${args.status}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return true;
  },
});

export const retentionPreview = query({
  args: {},
  handler: async (ctx) => {
    await requireAccess(ctx, "admin", "read");
    const { configured, policy } = await operationsPolicy(ctx);
    return {
      configured,
      policy,
      counts: await retentionCounts(ctx, policy),
      generatedAt: Date.now(),
    };
  },
});

async function retentionCounts(
  ctx: QueryCtx,
  policy: ReturnType<typeof normalizeOperationsPolicy>,
) {
  const now = Date.now();
  const cutoff = retentionCutoff(now, policy.retentionDays);
  const errorCutoff = retentionCutoff(now, policy.errorRetentionDays);
  const [outbox, portalAccess, errors, automations, rateLimits, commLogs] =
    await Promise.all([
      ctx.db
        .query("outboxMessages")
        .withIndex("by_status", (q) => q.eq("status", "sent"))
        .take(1_000)
        .then(
          (rows) =>
            rows.filter((row) => (row.sentAt ?? row.createdAt) < cutoff).length,
        ),
      ctx.db
        .query("portalAccessLogs")
        .take(2_000)
        .then((rows) => rows.filter((row) => row.createdAt < cutoff).length),
      ctx.db
        .query("errorLogs")
        .withIndex("by_status", (q) => q.eq("status", "resolved"))
        .take(1_000)
        .then(
          (rows) =>
            rows.filter(
              (row) => (row.resolvedAt ?? row.createdAt) < errorCutoff,
            ).length,
        ),
      ctx.db
        .query("automationExecutions")
        .take(1_000)
        .then((rows) => rows.filter((row) => row.createdAt < cutoff).length),
      ctx.db
        .query("rateLimits")
        .take(2_000)
        .then(
          (rows) =>
            rows.filter((row) => row.windowStart < now - 2 * DAY).length,
        ),
      ctx.db
        .query("commSendLog")
        .take(1_000)
        .then((rows) => rows.filter((row) => row.createdAt < cutoff).length),
    ]);
  return {
    outbox,
    portalAccess,
    errors,
    automations,
    rateLimits,
    commLogs,
    total: outbox + portalAccess + errors + automations + rateLimits + commLogs,
  };
}

async function cleanupRetention(
  ctx: MutationCtx,
  policy: ReturnType<typeof normalizeOperationsPolicy>,
) {
  const now = Date.now();
  const cutoff = retentionCutoff(now, policy.retentionDays);
  const errorCutoff = retentionCutoff(now, policy.errorRetentionDays);
  const [outbox, portalAccess, errors, automations, rateLimits, commLogs] =
    await Promise.all([
      ctx.db
        .query("outboxMessages")
        .withIndex("by_status", (q) => q.eq("status", "sent"))
        .take(400)
        .then((rows) =>
          rows
            .filter((row) => (row.sentAt ?? row.createdAt) < cutoff)
            .slice(0, RETENTION_BATCH),
        ),
      ctx.db
        .query("portalAccessLogs")
        .take(400)
        .then((rows) =>
          rows
            .filter((row) => row.createdAt < cutoff)
            .slice(0, RETENTION_BATCH),
        ),
      ctx.db
        .query("errorLogs")
        .withIndex("by_status", (q) => q.eq("status", "resolved"))
        .take(400)
        .then((rows) =>
          rows
            .filter((row) => (row.resolvedAt ?? row.createdAt) < errorCutoff)
            .slice(0, RETENTION_BATCH),
        ),
      ctx.db
        .query("automationExecutions")
        .take(400)
        .then((rows) =>
          rows
            .filter((row) => row.createdAt < cutoff)
            .slice(0, RETENTION_BATCH),
        ),
      ctx.db
        .query("rateLimits")
        .take(400)
        .then((rows) =>
          rows
            .filter((row) => row.windowStart < now - 2 * DAY)
            .slice(0, RETENTION_BATCH),
        ),
      ctx.db
        .query("commSendLog")
        .take(400)
        .then((rows) =>
          rows
            .filter((row) => row.createdAt < cutoff)
            .slice(0, RETENTION_BATCH),
        ),
    ]);

  const groups = {
    outbox,
    portalAccess,
    errors,
    automations,
    rateLimits,
    commLogs,
  };
  for (const rows of Object.values(groups)) {
    for (const row of rows) {
      await ctx.db.delete(row._id);
    }
  }
  return {
    outbox: outbox.length,
    portalAccess: portalAccess.length,
    errors: errors.length,
    automations: automations.length,
    rateLimits: rateLimits.length,
    commLogs: commLogs.length,
    total: Object.values(groups).reduce((sum, rows) => sum + rows.length, 0),
  };
}

export const runRetention = mutation({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    const { policy } = await operationsPolicy(ctx);
    const deleted = await cleanupRetention(ctx, policy);
    await logAudit(ctx, {
      action: "retention_cleanup_run",
      entity: "settings",
      summary: `${viewer.name} ran retention cleanup: ${deleted.total} operational record${deleted.total === 1 ? "" : "s"} removed. Audit history was untouched.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return { ...deleted, policy };
  },
});

export const runRetentionCron = internalMutation({
  args: {},
  handler: async (ctx) => {
    const { policy } = await operationsPolicy(ctx);
    const deleted = await cleanupRetention(ctx, policy);
    if (deleted.total > 0) {
      await logAudit(ctx, {
        action: "retention_cleanup_cron",
        entity: "settings",
        summary: `Scheduled retention cleanup removed ${deleted.total} operational record${deleted.total === 1 ? "" : "s"}. Audit history was untouched.`,
      });
    }
    return deleted;
  },
});

export const checkBackupReminder = internalMutation({
  args: {},
  handler: async (ctx) => {
    const { policy } = await operationsPolicy(ctx);
    const last = await ctx.db.query("backupSnapshots").order("desc").first();
    const now = Date.now();
    const ageDays = last ? Math.floor((now - last.createdAt) / DAY) : null;
    if (ageDays !== null && ageDays <= policy.backupReminderDays) return false;
    const recent = await ctx.db.query("notifications").order("desc").take(80);
    const alreadySent = recent.some(
      (row) =>
        row.type === "backup_overdue" &&
        row.createdAt > now - policy.backupReminderDays * DAY,
    );
    if (alreadySent) return false;
    await notify(ctx, {
      audienceRole: "super_admin",
      type: "backup_overdue",
      title: "Logical backup overdue",
      body:
        ageDays === null
          ? "No logical snapshot has been created. Create and verify one in the Operations console."
          : `The last snapshot is ${ageDays} days old; the policy target is every ${policy.backupReminderDays} days.`,
      link: "/operations",
      priority: "high",
    });
    return true;
  },
});

export const collectSnapshot = internalQuery({
  args: {},
  handler: async (ctx) => {
    const tableNames = Object.keys(schema.tables).filter(
      (table) => !SNAPSHOT_EXCLUSIONS.has(table),
    );
    const tables: Record<string, TableRow[]> = {};
    const tableCounts: { table: string; count: number }[] = [];
    const truncatedTables: string[] = [];
    for (const table of tableNames) {
      const rows = await snapshotRows(ctx, table);
      const kept = rows.slice(0, SNAPSHOT_LIMIT);
      tables[table] = kept;
      tableCounts.push({ table, count: kept.length });
      if (rows.length > SNAPSHOT_LIMIT) truncatedTables.push(table);
    }
    return {
      generatedAt: Date.now(),
      format: "gatherOS.logical-snapshot.v1",
      tableLimit: SNAPSHOT_LIMIT,
      tableCounts,
      truncatedTables,
      tables,
    };
  },
});

export const recordSnapshot = internalMutation({
  args: {
    label: v.string(),
    storageId: v.id("_storage"),
    sizeBytes: v.number(),
    tableCounts: v.array(v.object({ table: v.string(), count: v.number() })),
    truncatedTables: v.array(v.string()),
    createdBy: v.id("users"),
  },
  handler: async (ctx, args) => {
    return ctx.db.insert("backupSnapshots", {
      label: args.label,
      storageId: args.storageId,
      sizeBytes: args.sizeBytes,
      tableCounts: args.tableCounts,
      truncatedTables: args.truncatedTables,
      status: "created",
      createdBy: args.createdBy,
      createdAt: Date.now(),
    });
  },
});

export const snapshotById = internalQuery({
  args: { id: v.id("backupSnapshots") },
  handler: async (ctx, args) => ctx.db.get(args.id),
});

export const markSnapshotVerified = internalMutation({
  args: {
    id: v.id("backupSnapshots"),
    status: v.string(),
    error: v.optional(v.string()),
    verifiedBy: v.optional(v.id("users")),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, {
      status: args.status,
      error: args.error,
      verifiedAt: args.status === "verified" ? Date.now() : undefined,
      verifiedBy: args.verifiedBy,
    });
  },
});

export const deleteSnapshot = mutation({
  args: { id: v.id("backupSnapshots") },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    await requireMfa(ctx, viewer);
    const row = await ctx.db.get(args.id);
    if (!row) throw new ConvexError("Snapshot not found.");
    await ctx.storage.delete(row.storageId);
    await ctx.db.delete(args.id);
    await logAudit(ctx, {
      action: "backup_snapshot_deleted",
      entity: "backupSnapshots",
      entityId: args.id,
      summary: `${viewer.name} deleted the logical snapshot "${row.label}".`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return true;
  },
});
