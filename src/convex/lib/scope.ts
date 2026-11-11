import type { QueryCtx, MutationCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import { can, type Viewer } from "./access";

type Ctx = QueryCtx | MutationCtx;
type Row = Record<string, unknown> & { _id?: string };

function id(value: unknown): string | undefined {
  return value === undefined || value === null || value === ""
    ? undefined
    : String(value);
}

function includes(value: unknown, userId: string) {
  return Array.isArray(value) && value.map(String).includes(userId);
}

function owns(doc: Row, userId: string) {
  return (
    [
      "createdBy",
      "ownerId",
      "managerId",
      "producerId",
      "assigneeId",
      "requesterId",
      "submittedBy",
      "userId",
    ].some((field) => id(doc[field]) === userId) ||
    includes(doc.teamIds, userId) ||
    includes(doc.collaboratorIds, userId)
  );
}

async function projectAllows(ctx: Ctx, projectId: string, viewer: Viewer) {
  const normalized = ctx.db.normalizeId(
    "projects",
    projectId,
  ) as Id<"projects"> | null;
  if (!normalized) return false;
  const project = (await ctx.db.get(normalized)) as Row | null;
  if (!project) return false;
  if (viewer.accessScope === "all") return true;
  if (viewer.accessScope === "department") {
    return Boolean(
      viewer.departmentId && id(project.departmentId) === viewer.departmentId,
    );
  }
  return owns(project, viewer.userId);
}

async function eventAllows(ctx: Ctx, eventId: string, viewer: Viewer) {
  const normalized = ctx.db.normalizeId(
    "events",
    eventId,
  ) as Id<"events"> | null;
  if (!normalized) return false;
  const event = (await ctx.db.get(normalized)) as Row | null;
  if (!event) return false;
  if (viewer.accessScope === "all") return true;
  if (viewer.accessScope === "department") {
    if (viewer.departmentId && id(event.departmentId) === viewer.departmentId)
      return true;
    return event.projectId
      ? projectAllows(ctx, String(event.projectId), viewer)
      : false;
  }
  if (owns(event, viewer.userId)) return true;
  return event.projectId
    ? projectAllows(ctx, String(event.projectId), viewer)
    : false;
}

/**
 * Sensitive delivery, finance, legal and workforce records are scoped by the
 * user's access mode. Shared catalogues (clients, suppliers, venues, speakers)
 * remain available to any role that can read that module, because hiding the
 * supplier directory from an event producer would make delivery impossible.
 */
const FINANCIAL_FIELDS = new Set([
  "amount",
  "amountPaid",
  "approvedSpend",
  "budget",
  "committed",
  "cost",
  "estimatedCost",
  "expenses",
  "fee",
  "hireCost",
  "paidAmount",
  "price",
  "purchaseCost",
  "rate",
  "revenue",
  "revenueTarget",
  "spend",
  "subtotal",
  "taxAmount",
  "total",
  "value",
]);

export function stripSensitiveWrites(
  viewer: Viewer,
  values: Record<string, unknown>,
) {
  const copy = { ...values };
  if (
    !can(viewer.role, "finance", "write") &&
    !can(viewer.role, "admin", "write")
  ) {
    for (const field of FINANCIAL_FIELDS) delete copy[field];
  }
  if (
    !["super_admin", "executive", "hr_admin", "finance_manager"].includes(
      viewer.role,
    )
  ) {
    delete copy.rate;
  }
  return copy;
}

export function redactRecord(viewer: Viewer, doc: Row) {
  const copy = { ...doc };
  if (
    !can(viewer.role, "finance", "read") &&
    !can(viewer.role, "admin", "read")
  ) {
    for (const field of FINANCIAL_FIELDS) delete copy[field];
  }
  if (
    !["super_admin", "executive", "hr_admin", "finance_manager"].includes(
      viewer.role,
    )
  ) {
    delete copy.rate;
  }
  return copy;
}

const SCOPED_TABLES = new Set([
  "projects",
  "events",
  "tasks",
  "milestones",
  "sessions",
  "runSheetEntries",
  "eventSpeakers",
  "ticketTiers",
  "registrations",
  "budgets",
  "budgetLines",
  "invoices",
  "payments",
  "expenses",
  "procurementRequests",
  "purchaseOrders",
  "contracts",
  "risks",
  "incidents",
  "documents",
  "timeEntries",
  "timesheets",
  "evaluations",
  "indicators",
]);

async function temporaryGrantAllows(
  ctx: Ctx,
  viewer: Viewer,
  table: string,
  doc: Row,
) {
  const grants = await ctx.db
    .query("temporaryAccessGrants")
    .withIndex("by_user", (q) => q.eq("userId", viewer.userId))
    .collect();
  const now = Date.now();
  for (const grant of grants) {
    if (grant.status !== "active" || grant.startsAt > now || grant.endsAt < now)
      continue;
    if (grant.scope === "all") return true;
    if (grant.scope === "department") {
      if (grant.targetId && id(doc.departmentId) === grant.targetId)
        return true;
    }
    if (grant.scope === "project") {
      if (table === "projects" && String(doc._id) === grant.targetId)
        return true;
      if (grant.targetId && id(doc.projectId) === grant.targetId) return true;
      if (
        grant.targetId &&
        table === "events" &&
        id(doc.projectId) === grant.targetId
      )
        return true;
    }
    if (grant.scope === "event") {
      if (table === "events" && String(doc._id) === grant.targetId) return true;
      if (grant.targetId && id(doc.eventId) === grant.targetId) return true;
    }
    if (grant.scope === "record") {
      if (grant.recordType === table && grant.recordId === String(doc._id))
        return true;
    }
  }
  return false;
}

async function baseRecordAllows(
  ctx: Ctx,
  viewer: Viewer,
  table: string,
  doc: Row | null | undefined,
): Promise<boolean> {
  if (!doc) return false;
  if (viewer.accessScope === "all" || viewer.role === "super_admin")
    return true;
  if (!SCOPED_TABLES.has(table)) return true;

  if (viewer.accessScope === "department" && viewer.departmentId) {
    if (id(doc.departmentId) === viewer.departmentId) return true;
  }

  if (table === "projects") {
    return viewer.accessScope === "department"
      ? id(doc.departmentId) === viewer.departmentId
      : owns(doc, viewer.userId);
  }
  if (table === "events") {
    if (
      viewer.accessScope === "department" &&
      viewer.departmentId &&
      id(doc.departmentId) === viewer.departmentId
    ) {
      return true;
    }
    if (viewer.accessScope !== "department" && owns(doc, viewer.userId))
      return true;
    return doc.projectId
      ? projectAllows(ctx, String(doc.projectId), viewer)
      : false;
  }

  if (owns(doc, viewer.userId)) return true;

  const projectId = id(doc.projectId);
  const eventId = id(doc.eventId);
  if (projectId && (await projectAllows(ctx, projectId, viewer))) return true;
  if (eventId && (await eventAllows(ctx, eventId, viewer))) return true;

  if (table === "documents" && id(doc.ownerId) === viewer.userId) return true;
  return false;
}

export async function recordAllows(
  ctx: Ctx,
  viewer: Viewer,
  table: string,
  doc: Row | null | undefined,
): Promise<boolean> {
  if (!doc || doc.trashedAt) return false;
  if (await baseRecordAllows(ctx, viewer, table, doc)) return true;
  if (viewer.accessScope === "all" || viewer.role === "super_admin")
    return true;
  return temporaryGrantAllows(ctx, viewer, table, doc);
}

/**
 * A scoped user may only attach new work to a project or event they can
 * already see. Without this, anyone with write access to a module could file
 * tasks, costs or documents under somebody else's project.
 */
export async function parentAllows(
  ctx: Ctx,
  viewer: Viewer,
  table: string,
  values: Row,
): Promise<boolean> {
  if (viewer.accessScope === "all" || viewer.role === "super_admin")
    return true;
  if (!SCOPED_TABLES.has(table)) return true;
  const projectId = table === "projects" ? undefined : id(values.projectId);
  const eventId = table === "events" ? undefined : id(values.eventId);
  if (!projectId && !eventId) return true;
  if (projectId && (await projectAllows(ctx, projectId, viewer))) return true;
  if (eventId && (await eventAllows(ctx, eventId, viewer))) return true;
  return temporaryGrantAllows(ctx, viewer, table, values);
}

/** Drops rows that are sitting in the recycle bin. */
export function live<T>(rows: T[]): T[] {
  return rows.filter((row) => !(row as { trashedAt?: number }).trashedAt);
}

export function scopeDescription(scope: string) {
  if (scope === "all") return "Company-wide";
  if (scope === "department") return "Department only";
  if (scope === "own") return "Own records";
  return "Assigned work";
}
