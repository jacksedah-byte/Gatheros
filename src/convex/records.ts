import { ConvexError, v } from "convex/values";
import { afterRecordWrite } from "./tgcEvents";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { mutation, query } from "./_generated/server";
import type { ModuleName } from "./lib/access";
import { can, requireAccess, requireAdmin, requireViewer } from "./lib/access";
import { logActivity, logAudit, notify } from "./lib/audit";
import {
  parentAllows,
  recordAllows,
  redactRecord,
  stripSensitiveWrites,
} from "./lib/scope";
import { checkAgainstTable } from "./lib/validate";
import schema from "./schema";

type EntityConfig = {
  table: string;
  module: ModuleName;
  label: string;
  required: string[];
  fields: string[];
  immutable?: string[];
  refField?: string;
};

const COMMON = ["notes"];

function cfg(
  table: string,
  module: ModuleName,
  label: string,
  required: string[],
  fields: string[],
  extra?: { immutable?: string[]; refField?: string },
): EntityConfig {
  return {
    table,
    module,
    label,
    required,
    fields: Array.from(new Set([...required, ...fields, ...COMMON, "status"])),
    immutable: extra?.immutable ?? ["ref", "code", "number"],
    refField: extra?.refField,
  };
}

export const ENTITIES: Record<string, EntityConfig> = {
  organisations: cfg(
    "organisations",
    "crm",
    "Organisation",
    ["ref", "name", "type", "accountStatus"],
    [
      "name",
      "tradingName",
      "industry",
      "type",
      "country",
      "county",
      "address",
      "website",
      "email",
      "phone",
      "primaryContactName",
      "ownerId",
      "accountStatus",
      "classification",
      "notes",
      "ref",
    ],
  ),
  contacts: cfg(
    "contacts",
    "crm",
    "Contact",
    ["name"],
    [
      "name",
      "organisationId",
      "jobTitle",
      "email",
      "phone",
      "preferredChannel",
      "category",
      "ownerId",
      "notes",
      "consentStatus",
    ],
  ),
  leads: cfg(
    "leads",
    "bd",
    "Lead",
    ["ref", "organisationName", "priority", "qualification", "status"],
    [
      "ref",
      "organisationName",
      "contactName",
      "email",
      "phone",
      "industry",
      "opportunityType",
      "description",
      "value",
      "currency",
      "source",
      "ownerId",
      "receivedAt",
      "priority",
      "qualification",
      "nextAction",
      "followUpAt",
      "status",
    ],
  ),
  opportunities: cfg(
    "opportunities",
    "bd",
    "Opportunity",
    ["ref", "title", "stage", "value", "probability"],
    [
      "ref",
      "title",
      "organisationId",
      "leadId",
      "stage",
      "value",
      "probability",
      "expectedCloseDate",
      "ownerId",
      "serviceCategory",
      "notes",
      "lostReason",
      "projectId",
    ],
  ),
  proposals: cfg(
    "proposals",
    "bd",
    "Proposal",
    ["ref", "title", "version", "status"],
    [
      "ref",
      "title",
      "organisationId",
      "opportunityId",
      "type",
      "scope",
      "deliverables",
      "price",
      "currency",
      "version",
      "status",
      "assumptions",
      "exclusions",
      "submittedAt",
      "decisionAt",
      "notes",
    ],
  ),
  tenders: cfg(
    "tenders",
    "bd",
    "Tender",
    ["title", "issuer", "status"],
    [
      "title",
      "issuer",
      "reference",
      "publishedAt",
      "deadline",
      "eligibility",
      "mandatoryDocuments",
      "financialRequirements",
      "bidManagerId",
      "status",
      "outcome",
      "lessons",
    ],
  ),
  projects: cfg(
    "projects",
    "projects",
    "Project",
    ["code", "name", "priority", "status"],
    [
      "code",
      "name",
      "organisationId",
      "propertyId",
      "category",
      "description",
      "objectives",
      "scope",
      "startDate",
      "endDate",
      "managerId",
      "teamIds",
      "budget",
      "revenueTarget",
      "priority",
      "status",
      "health",
      "healthReasons",
      "currency",
      "departmentId",
    ],
  ),
  tasks: cfg(
    "tasks",
    "projects",
    "Task",
    ["title", "priority", "status"],
    [
      "title",
      "description",
      "projectId",
      "eventId",
      "organisationId",
      "relatedType",
      "relatedId",
      "assigneeId",
      "collaboratorIds",
      "dueDate",
      "priority",
      "status",
      "dependencyIds",
      "parentTaskId",
      "estimateHours",
      "loggedHours",
      "requiresApproval",
      "recurrence",
      "completedAt",
      "notes",
    ],
  ),
  milestones: cfg(
    "milestones",
    "projects",
    "Milestone",
    ["title", "dueDate", "status"],
    [
      "title",
      "projectId",
      "eventId",
      "dueDate",
      "status",
      "completedAt",
      "notes",
    ],
  ),
  timeEntries: cfg(
    "timeEntries",
    "projects",
    "Time entry",
    ["date", "hours"],
    ["taskId", "projectId", "userId", "date", "hours", "note"],
    { immutable: [] },
  ),
  meetings: cfg(
    "meetings",
    "calendar",
    "Meeting",
    ["title", "date"],
    [
      "title",
      "date",
      "projectId",
      "eventId",
      "organisationId",
      "attendees",
      "agenda",
      "minutes",
      "decisions",
    ],
    { immutable: [] },
  ),

  events: cfg(
    "events",
    "events",
    "Event",
    ["code", "title", "startDate", "endDate", "status", "stage"],
    [
      "code",
      "title",
      "type",
      "projectId",
      "propertyId",
      "editionId",
      "organisationId",
      "description",
      "theme",
      "objectives",
      "audience",
      "startDate",
      "endDate",
      "timezone",
      "venueId",
      "expectedAttendance",
      "budget",
      "managerId",
      "producerId",
      "status",
      "stage",
      "branding",
      "stakeholders",
      "riskLevel",
      "currency",
      "departmentId",
      "remindersEnabled",
      "reminderOffsets",
    ],
  ),
  sessions: cfg(
    "sessions",
    "events",
    "Session",
    ["eventId", "title", "startTime", "endTime", "status"],
    [
      "eventId",
      "title",
      "format",
      "day",
      "startTime",
      "endTime",
      "room",
      "speakerIds",
      "moderatorId",
      "description",
      "status",
      "track",
      "technicalRequirements",
    ],
    { immutable: [] },
  ),
  runSheetEntries: cfg(
    "runSheetEntries",
    "events",
    "Run sheet entry",
    [
      "eventId",
      "sequence",
      "startTime",
      "endTime",
      "activity",
      "status",
      "version",
    ],
    [
      "eventId",
      "sequence",
      "startTime",
      "endTime",
      "activity",
      "sessionId",
      "owner",
      "location",
      "technicalCue",
      "lightingCue",
      "soundCue",
      "visualCue",
      "notes",
      "status",
      "version",
    ],
    { immutable: [] },
  ),
  eventSpeakers: cfg(
    "eventSpeakers",
    "events",
    "Event speaker",
    ["eventId", "speakerId", "role", "status"],
    [
      "eventId",
      "speakerId",
      "role",
      "status",
      "fee",
      "briefSentAt",
      "presentationStatus",
      "notes",
    ],
    { immutable: [] },
  ),
  ticketTiers: cfg(
    "ticketTiers",
    "guests",
    "Ticket tier",
    ["eventId", "name", "category", "price", "quota", "sold"],
    [
      "eventId",
      "name",
      "category",
      "price",
      "quota",
      "sold",
      "earlyBirdPrice",
      "notes",
    ],
    { immutable: [] },
  ),

  eventProperties: cfg(
    "eventProperties",
    "properties",
    "Event property",
    ["code", "name", "ownership", "status"],
    [
      "code",
      "name",
      "description",
      "category",
      "ownership",
      "ipOwner",
      "operatingEntity",
      "licensingStatus",
      "licenceHolder",
      "licenceStart",
      "licenceExpiry",
      "renewalConditions",
      "brandGuidelines",
      "commercialModel",
      "revenueStreams",
      "managerId",
      "status",
    ],
  ),
  eventEditions: cfg(
    "eventEditions",
    "properties",
    "Edition",
    ["propertyId", "label", "year", "status"],
    [
      "propertyId",
      "label",
      "year",
      "eventId",
      "date",
      "venueId",
      "budget",
      "attendance",
      "revenue",
      "status",
      "notes",
    ],
    { immutable: [] },
  ),
  speakers: cfg(
    "speakers",
    "talent",
    "Speaker",
    ["name"],
    [
      "name",
      "organisation",
      "position",
      "bio",
      "email",
      "phone",
      "expertise",
      "location",
      "topics",
      "fee",
      "travelRequirements",
      "accommodation",
      "consentStatus",
      "presentationStatus",
    ],
  ),
  suppliers: cfg(
    "suppliers",
    "suppliers",
    "Supplier",
    ["name", "categories", "status"],
    [
      "name",
      "categories",
      "location",
      "contactName",
      "email",
      "phone",
      "rateCardNotes",
      "certifications",
      "complianceStatus",
      "rating",
      "paymentTerms",
      "notes",
      "status",
    ],
    { immutable: [] },
  ),
  venues: cfg(
    "venues",
    "suppliers",
    "Venue",
    ["name"],
    [
      "name",
      "location",
      "contactName",
      "email",
      "phone",
      "capacity",
      "rooms",
      "accessibility",
      "avInfrastructure",
      "power",
      "internet",
      "parking",
      "catering",
      "accommodation",
      "security",
      "hireCost",
      "depositTerms",
      "restrictions",
      "siteVisitNotes",
      "status",
    ],
    { immutable: [] },
  ),

  budgets: cfg(
    "budgets",
    "finance",
    "Budget",
    ["name", "status", "revision", "total"],
    [
      "name",
      "projectId",
      "eventId",
      "propertyId",
      "status",
      "revision",
      "total",
      "currency",
      "approvedBy",
      "approvedAt",
      "notes",
    ],
    { immutable: [] },
  ),
  budgetLines: cfg(
    "budgetLines",
    "finance",
    "Budget line",
    ["budgetId", "category", "planned"],
    [
      "budgetId",
      "category",
      "description",
      "planned",
      "committed",
      "actual",
      "notes",
    ],
    { immutable: [] },
  ),
  invoices: cfg(
    "invoices",
    "finance",
    "Invoice",
    ["number", "organisationId", "issueDate", "dueDate", "lineItems"],
    [
      "number",
      "organisationId",
      "projectId",
      "eventId",
      "propertyId",
      "issueDate",
      "dueDate",
      "currency",
      "lineItems",
      "subtotal",
      "taxRate",
      "taxAmount",
      "total",
      "amountPaid",
      "status",
      "paymentTerms",
      "notes",
      "issueType",
      "approvedBy",
      "approvedAt",
    ],
  ),
  payments: cfg(
    "payments",
    "finance",
    "Payment",
    ["direction", "amount", "currency", "date", "status"],
    [
      "invoiceId",
      "purchaseOrderId",
      "direction",
      "amount",
      "currency",
      "date",
      "method",
      "reference",
      "confirmedBy",
      "notes",
      "status",
    ],
    { immutable: [] },
  ),
  expenses: cfg(
    "expenses",
    "finance",
    "Expense",
    ["ref", "date", "category", "description", "amount", "currency", "status"],
    [
      "ref",
      "date",
      "supplierId",
      "category",
      "projectId",
      "eventId",
      "propertyId",
      "description",
      "amount",
      "currency",
      "taxAmount",
      "paymentMethod",
      "receiptDocumentId",
      "submittedBy",
      "status",
      "approvedBy",
      "approvedAt",
      "notes",
    ],
  ),
  accounts: cfg(
    "accounts",
    "finance",
    "Account",
    ["code", "name", "type", "active"],
    ["code", "name", "type", "category", "active"],
    { immutable: [] },
  ),
  exchangeRates: cfg(
    "exchangeRates",
    "finance",
    "Exchange rate",
    ["currency", "rate", "asOf"],
    ["currency", "rate", "asOf"],
    { immutable: [] },
  ),
  procurementRequests: cfg(
    "procurementRequests",
    "procurement",
    "Purchase request",
    ["ref", "description", "estimatedCost", "status"],
    [
      "ref",
      "department",
      "projectId",
      "eventId",
      "description",
      "quantity",
      "estimatedCost",
      "budgetCategory",
      "requiredDate",
      "requesterId",
      "status",
      "quotes",
      "selectedSupplierId",
      "purchaseOrderId",
      "notes",
    ],
  ),
  purchaseOrders: cfg(
    "purchaseOrders",
    "procurement",
    "Purchase order",
    ["ref", "supplierId", "issueDate", "total", "currency", "status"],
    [
      "ref",
      "supplierId",
      "projectId",
      "eventId",
      "requestId",
      "issueDate",
      "total",
      "currency",
      "status",
      "deliveryDate",
      "invoiceId",
      "notes",
    ],
  ),

  sponsors: cfg(
    "sponsors",
    "sponsors",
    "Sponsor",
    ["name", "stage"],
    [
      "name",
      "organisationId",
      "category",
      "contactName",
      "email",
      "phone",
      "ownerId",
      "stage",
      "notes",
    ],
  ),
  sponsorshipPackages: cfg(
    "sponsorshipPackages",
    "sponsors",
    "Sponsorship package",
    ["name", "tier", "price", "benefits", "active"],
    ["name", "tier", "price", "benefits", "propertyId", "eventId", "active"],
    { immutable: [] },
  ),
  sponsorships: cfg(
    "sponsorships",
    "sponsors",
    "Sponsorship",
    ["sponsorId", "contributionType", "amount", "paidAmount", "status"],
    [
      "sponsorId",
      "eventId",
      "propertyId",
      "packageId",
      "contributionType",
      "amount",
      "paidAmount",
      "status",
      "deliverables",
      "agreementDate",
      "notes",
    ],
    { immutable: [] },
  ),
  partners: cfg(
    "partners",
    "partners",
    "Partner",
    ["name", "type", "status"],
    [
      "name",
      "organisationId",
      "type",
      "relationshipOwnerId",
      "mouStatus",
      "obligations",
      "startDate",
      "renewalDate",
      "outcomes",
      "status",
      "notes",
    ],
  ),

  registrations: cfg(
    "registrations",
    "guests",
    "Registration",
    ["ref", "eventId", "guestName", "status", "paymentStatus"],
    [
      "ref",
      "eventId",
      "guestName",
      "email",
      "phone",
      "organisation",
      "ticketTierId",
      "ticketCategory",
      "status",
      "paymentStatus",
      "checkInAt",
      "dietary",
      "accessibility",
      "customAnswers",
      "approvedBy",
    ],
  ),

  campaigns: cfg(
    "campaigns",
    "marketing",
    "Campaign",
    ["name", "status"],
    [
      "name",
      "objective",
      "channel",
      "startDate",
      "endDate",
      "budget",
      "spend",
      "reach",
      "engagement",
      "conversions",
      "status",
      "eventId",
    ],
    { immutable: [] },
  ),
  marketingContent: cfg(
    "marketingContent",
    "marketing",
    "Content",
    ["title", "channel", "approvalStatus"],
    [
      "title",
      "channel",
      "campaignId",
      "format",
      "draft",
      "creatorId",
      "reviewerId",
      "approvalStatus",
      "publishAt",
      "link",
      "reach",
      "engagement",
      "clicks",
      "registrations",
      "notes",
    ],
    { immutable: [] },
  ),
  people: cfg(
    "people",
    "people",
    "Person",
    ["name", "type", "status"],
    [
      "name",
      "email",
      "phone",
      "type",
      "roleTitle",
      "department",
      "startDate",
      "endDate",
      "rate",
      "skills",
      "availability",
      "emergencyContact",
      "managerId",
      "userId",
      "status",
      "notes",
    ],
  ),
  timesheets: cfg(
    "timesheets",
    "people",
    "Timesheet",
    ["personId", "weekStarting", "hours", "status"],
    ["personId", "projectId", "weekStarting", "hours", "status", "notes"],
    { immutable: [] },
  ),
  assets: cfg(
    "assets",
    "assets",
    "Asset",
    ["ref", "name", "category", "availability"],
    [
      "ref",
      "name",
      "category",
      "serial",
      "purchaseDate",
      "purchaseCost",
      "condition",
      "location",
      "assignedTo",
      "maintenanceSchedule",
      "warrantyUntil",
      "insurance",
      "availability",
      "notes",
    ],
  ),

  contracts: cfg(
    "contracts",
    "contracts",
    "Contract",
    [
      "ref",
      "title",
      "type",
      "parties",
      "approvalStatus",
      "signatureStatus",
      "confidentiality",
      "status",
    ],
    [
      "ref",
      "title",
      "type",
      "parties",
      "projectId",
      "eventId",
      "effectiveDate",
      "expiryDate",
      "value",
      "currency",
      "renewalTerms",
      "approvalStatus",
      "signatureStatus",
      "ownerId",
      "confidentiality",
      "documentId",
      "notes",
      "status",
    ],
  ),
  risks: cfg(
    "risks",
    "risk",
    "Risk",
    ["ref", "title", "likelihood", "impact", "status"],
    [
      "ref",
      "title",
      "description",
      "category",
      "projectId",
      "eventId",
      "likelihood",
      "impact",
      "score",
      "controls",
      "mitigation",
      "ownerId",
      "dueDate",
      "residualScore",
      "status",
    ],
  ),
  incidents: cfg(
    "incidents",
    "risk",
    "Incident",
    ["occurredAt", "type", "description", "severity", "status"],
    [
      "occurredAt",
      "location",
      "projectId",
      "eventId",
      "type",
      "description",
      "personsInvolved",
      "immediateResponse",
      "severity",
      "officerId",
      "evidence",
      "correctiveActions",
      "status",
    ],
  ),
  complianceItems: cfg(
    "complianceItems",
    "risk",
    "Compliance item",
    ["title", "category", "dueDate", "status"],
    ["title", "category", "dueDate", "ownerId", "status", "notes", "recurrent"],
    { immutable: [] },
  ),
  indicators: cfg(
    "indicators",
    "mne",
    "Indicator",
    ["name", "level"],
    [
      "name",
      "projectId",
      "level",
      "baseline",
      "target",
      "current",
      "unit",
      "dataSource",
      "frequency",
      "ownerId",
      "notes",
    ],
    { immutable: [] },
  ),
  evaluations: cfg(
    "evaluations",
    "mne",
    "Evaluation",
    ["title", "type", "status"],
    [
      "title",
      "type",
      "projectId",
      "eventId",
      "status",
      "responses",
      "averageScore",
      "dueDate",
      "notes",
    ],
    { immutable: [] },
  ),
  documents: cfg(
    "documents",
    "knowledge",
    "Document",
    ["name", "category", "approvalStatus", "version", "confidential"],
    [
      "name",
      "category",
      "folder",
      "tags",
      "storageId",
      "externalUrl",
      "mimeType",
      "size",
      "ownerId",
      "approvalStatus",
      "reviewDate",
      "expiryDate",
      "version",
      "confidential",
      "notes",
    ],
    { immutable: [] },
  ),
  sops: cfg(
    "sops",
    "knowledge",
    "SOP",
    ["ref", "title", "department", "version", "status"],
    [
      "ref",
      "title",
      "department",
      "purpose",
      "scope",
      "ownerId",
      "approverId",
      "version",
      "effectiveDate",
      "reviewDate",
      "procedure",
      "relatedForms",
      "status",
      "changeHistory",
    ],
  ),
  cmsEntries: cfg(
    "cmsEntries",
    "cms",
    "CMS entry",
    ["title", "type", "slug", "status"],
    [
      "title",
      "type",
      "slug",
      "summary",
      "body",
      "status",
      "seoTitle",
      "seoDescription",
      "linkedProjectId",
      "linkedPropertyId",
      "departmentId",
      "publishedAt",
    ],
    { immutable: [] },
  ),
};

const ID_FILTERS = new Set([
  "organisationId",
  "projectId",
  "eventId",
  "propertyId",
  "supplierId",
  "sponsorId",
  "assigneeId",
  "ownerId",
  "managerId",
  "customerId",
  "personId",
  "budgetId",
  "speakerId",
  "campaignId",
  "taskId",
  "requestId",
  "invoiceId",
  "purchaseOrderId",
  "departmentId",
]);

function configFor(entity: string) {
  const config = ENTITIES[entity];
  if (!config) throw new ConvexError(`Unknown entity "${entity}".`);
  return config;
}

function pickAllowed(config: EntityConfig, values: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const key of config.fields) {
    if (key in values) out[key] = values[key];
  }
  return out;
}

const UPDATED_AT_TABLES = new Set([
  "projects",
  "events",
  "opportunities",
  "runSheetEntries",
  "cmsEntries",
]);

const REF_PREFIX: Record<string, string> = {
  organisations: "ORG",
  leads: "LEAD",
  opportunities: "OPP",
  proposals: "PROP",
  registrations: "REG",
};

function applyOperationalDefaults(
  config: EntityConfig,
  values: Record<string, unknown>,
  now = Date.now(),
) {
  if (config.required.includes("ref") && !values.ref) {
    const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
    values.ref = `${REF_PREFIX[config.table] ?? "REF"}-${suffix}`;
  }
  if (config.table === "leads" && !values.receivedAt) values.receivedAt = now;
  if (config.table === "opportunities" && values.probability === undefined)
    values.probability = 0;

  if (config.table === "projects" && !values.health) values.health = "on_track";
  if (config.table === "events" && !values.riskLevel)
    values.riskLevel = "medium";
  if (config.table === "budgetLines") {
    if (values.committed === undefined) values.committed = 0;
    if (values.actual === undefined) values.actual = 0;
  }
  if (config.table === "invoices") {
    if (!values.currency) values.currency = "KES";
    if (!values.status) values.status = "draft";
  }
  if (UPDATED_AT_TABLES.has(config.table)) values.updatedAt = now;
  return values;
}

function validateRequired(
  config: EntityConfig,
  values: Record<string, unknown>,
) {
  const missing = config.required.filter((key) => {
    const value = values[key];
    return value === undefined || value === null || value === "";
  });
  if (missing.length) {
    throw new ConvexError(
      `${config.label} is missing required information: ${missing.join(", ")}.`,
    );
  }
}

// Set by a workflow (issue, payment, approval, check-in), never typed in.
const SERVER_OWNED: Record<string, string[]> = {
  invoices: ["amountPaid", "approvedBy", "approvedAt"],
  expenses: ["approvedBy", "approvedAt"],
  budgets: ["approvedBy", "approvedAt"],
  payments: ["confirmedBy"],
  registrations: ["checkInAt"],
};

// Record types with an approval path. These values are reached through the
// approvals queue or a dedicated mutation, so a plain edit cannot skip review.
const GATED: Record<string, { field: string; values: string[]; via: string }> =
  {
    invoices: {
      field: "status",
      values: ["pending_approval", "issued", "partially_paid", "paid"],
      via: "Use Request approval, Issue invoice or Record payment",
    },
    expenses: {
      field: "status",
      values: ["approved", "rejected"],
      via: "Approval decisions are recorded through the approvals queue",
    },
    purchaseOrders: {
      field: "status",
      values: ["pending_approval", "issued"],
      via: "Purchase orders are issued through the approvals queue",
    },
    proposals: {
      field: "status",
      values: ["approved"],
      via: "Proposals are approved through the approvals queue",
    },
    contracts: {
      field: "approvalStatus",
      values: ["approved", "rejected"],
      via: "Contract decisions are recorded through the approvals queue",
    },
  };

function enforceWorkflow(
  config: EntityConfig,
  values: Record<string, unknown>,
  existing?: Record<string, unknown>,
) {
  for (const field of SERVER_OWNED[config.table] ?? []) delete values[field];
  const gate = GATED[config.table];
  if (!gate || !(gate.field in values)) return;
  const next = values[gate.field];
  if (existing && next === existing[gate.field]) return;
  if (gate.values.includes(String(next))) {
    throw new ConvexError(
      `${config.label} cannot be set to "${String(next).replace(/_/g, " ")}" by editing the record. ${gate.via}.`,
    );
  }
}

function tableHas(config: EntityConfig, field: string) {
  const table = (schema.tables as Record<string, { validator: unknown }>)[
    config.table
  ];
  return Boolean(
    (table?.validator as { fields?: Record<string, unknown> })?.fields?.[field],
  );
}

function checkTypes(
  ctx: MutationCtx,
  config: EntityConfig,
  values: Record<string, unknown>,
  mode: "create" | "update",
) {
  const table = (schema.tables as Record<string, { validator: unknown }>)[
    config.table
  ];
  if (!table) return values;
  const result = checkAgainstTable(
    table.validator as never,
    values,
    (name, value) => ctx.db.normalizeId(name as never, value) !== null,
    mode,
  );
  if (result.problems.length) {
    throw new ConvexError(
      `${config.label} could not be saved: ${result.problems.join("; ")}.`,
    );
  }
  return result.values;
}

function recordLink(
  table: string,
  values: Record<string, unknown>,
  id: string,
) {
  if (table === "tasks") {
    if (values.projectId) return `/projects/${String(values.projectId)}`;
    if (values.eventId) return `/events/${String(values.eventId)}`;
    return "/dashboard";
  }
  if (table === "projects") return `/projects/${id}`;
  if (table === "events") return `/events/${id}`;
  return "/dashboard";
}

async function notifyAssigned(
  ctx: MutationCtx,
  args: {
    userId?: unknown;
    actorId: string;
    type: string;
    title: string;
    body: string;
    link: string;
    priority?: "low" | "normal" | "high" | "critical";
  },
) {
  if (!args.userId || String(args.userId) === args.actorId) return;
  await notify(ctx, {
    userId: String(args.userId),
    type: args.type,
    title: args.title,
    body: args.body,
    link: args.link,
    priority: args.priority ?? "normal",
  });
}

export function recalculateInvoice(values: Record<string, unknown>) {
  const lineItems =
    (values.lineItems as
      | { description: string; quantity: number; unitPrice: number }[]
      | undefined) ?? [];
  const subtotal = lineItems.reduce(
    (sum, li) => sum + (Number(li.quantity) || 0) * (Number(li.unitPrice) || 0),
    0,
  );
  const taxRate = Number(values.taxRate ?? 0);
  const taxAmount = Math.round(subtotal * (taxRate / 100) * 100) / 100;
  const total = Math.round((subtotal + taxAmount) * 100) / 100;
  const amountPaid = Number(values.amountPaid ?? 0);
  let status = values.status as string | undefined;
  if (total > 0 && amountPaid >= total) status = "paid";
  else if (amountPaid > 0) status = "partially_paid";
  return { ...values, subtotal, taxAmount, total, amountPaid, status };
}

export async function readEntity(
  ctx: QueryCtx | MutationCtx,
  entity: string,
  id: string,
) {
  const config = configFor(entity);
  const normalized = ctx.db.normalizeId(config.table as never, id) as
    | string
    | null;
  if (!normalized) throw new ConvexError(`${config.label} not found.`);
  return await ctx.db.get(normalized as never).then((doc) => {
    if (!doc) throw new ConvexError(`${config.label} not found.`);
    return doc;
  });
}

export const list = query({
  args: {
    entity: v.string(),
    filters: v.optional(
      v.array(v.object({ field: v.string(), value: v.string() })),
    ),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const config = configFor(args.entity);
    const viewer = await requireViewer(ctx);
    // Supporting datasets (client names, event options, suppliers) are read by
    // pages in other modules. Return no rows rather than throwing so a permitted
    // page still renders for roles that cannot read the supporting module.
    if (!can(viewer.role, config.module, "read")) return [];
    const raw = await ctx.db.query(config.table as never).collect();
    const canSeeConfidential =
      can(viewer.role, "knowledge", "write") ||
      can(viewer.role, "admin", "read");
    const docs = (raw as Record<string, unknown>[]).filter(
      (doc) =>
        config.table !== "documents" || !doc.confidential || canSeeConfidential,
    );
    const visible: Record<string, unknown>[] = [];
    for (const doc of docs) {
      if (doc.deletedAt || doc.trashedAt) continue;
      if (await recordAllows(ctx, viewer, config.table, doc)) visible.push(doc);
    }
    const filtered = args.filters?.length
      ? visible.filter((doc) =>
          args.filters!.every((f) => {
            if (!ID_FILTERS.has(f.field) && !config.fields.includes(f.field)) {
              throw new ConvexError(
                `Cannot filter ${config.label} by ${f.field}.`,
              );
            }
            return String(doc[f.field] ?? "") === f.value;
          }),
        )
      : visible;
    const output = filtered
      .sort((a, b) => {
        const aTime = Number(a.createdAt ?? a._creationTime ?? 0);
        const bTime = Number(b.createdAt ?? b._creationTime ?? 0);
        return bTime - aTime;
      })
      .slice(0, Math.min(args.limit ?? 400, 500))
      .map((doc) => redactRecord(viewer, doc));
    return output as any[];
  },
});

export const get = query({
  args: { entity: v.string(), id: v.string() },
  handler: async (ctx, args) => {
    const config = configFor(args.entity);
    const viewer = await requireAccess(ctx, config.module, "read");
    const normalized = ctx.db.normalizeId(config.table as never, args.id) as
      | string
      | null;
    if (!normalized) throw new ConvexError(`${config.label} not found.`);
    const doc = (await ctx.db.get(normalized as never)) as Record<
      string,
      unknown
    > | null;
    if (!doc || doc.trashedAt)
      throw new ConvexError(`${config.label} not found.`);
    if (!(await recordAllows(ctx, viewer, config.table, doc))) {
      throw new ConvexError("This record is outside your assigned scope.");
    }
    if (
      config.table === "documents" &&
      doc.confidential &&
      !can(viewer.role, "knowledge", "write") &&
      !can(viewer.role, "admin", "read")
    ) {
      throw new ConvexError(
        "This document is confidential and your role cannot access it.",
      );
    }
    return redactRecord(viewer, doc) as any;
  },
});

export const entityAccess = query({
  args: { entity: v.string() },
  handler: async (ctx, args) => {
    const config = configFor(args.entity);
    const viewer = await requireViewer(ctx);
    return {
      read: can(viewer.role, config.module, "read"),
      write: can(viewer.role, config.module, "write"),
    };
  },
});

export const create = mutation({
  args: { entity: v.string(), values: v.any() },
  handler: async (ctx, args) => {
    const config = configFor(args.entity);
    const viewer = await requireAccess(ctx, config.module, "write");
    let values = stripSensitiveWrites(
      viewer,
      pickAllowed(config, args.values ?? {}) as Record<string, unknown>,
    );
    const now = Date.now();
    enforceWorkflow(config, values);
    values = applyOperationalDefaults(config, values, now);
    validateRequired(config, values);
    values = checkTypes(ctx, config, values, "create");
    if (config.table === "expenses" && values.status === "reimbursed") {
      throw new ConvexError(
        "Expenses enter as draft or submitted. Approval is recorded through the approvals queue.",
      );
    }
    if (!(await parentAllows(ctx, viewer, config.table, values))) {
      throw new ConvexError(
        "You can only add records to projects and events assigned to you.",
      );
    }
    if (config.table === "budgets" && values.status === "approved") {
      values.approvedBy = viewer.userId;
      values.approvedAt = now;
    }
    if (args.entity === "invoices") values = recalculateInvoice(values);
    if (args.entity === "risks") {
      values.score =
        Number(values.likelihood ?? 1) * Number(values.impact ?? 1);
    }
    values.createdAt = now;
    if (tableHas(config, "createdBy")) values.createdBy = viewer.userId;
    if (config.table === "cmsEntries") values.authorId = viewer.userId;
    if (
      ["projects", "events"].includes(config.table) &&
      !values.departmentId &&
      viewer.departmentId
    ) {
      values.departmentId = viewer.departmentId as never;
    }
    const id = await ctx.db.insert(config.table as never, values as never);
    await afterRecordWrite(ctx, config.table, id as string, null, values as Record<string, unknown>);
    await ctx.db.insert("recordVersions", {
      entity: config.table,
      recordId: String(id),
      version: 1,
      changeType: "created",
      snapshot: JSON.stringify(values),
      changedBy: viewer.userId as never,
      changedByName: viewer.name,
      createdAt: now,
    });
    await logActivity(ctx, {
      recordType: config.table,
      recordId: id as string,
      type: "created",
      summary: `${config.label} created by ${viewer.name}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    await logAudit(ctx, {
      action: "create",
      entity: config.table,
      entityId: id as string,
      summary: `Created ${config.label.toLowerCase()} "${String(values.name ?? values.title ?? values.ref ?? id)}".`,
      userId: viewer.userId,
      name: viewer.name,
    });
    if (args.entity === "tasks" && values.assigneeId) {
      const due =
        typeof values.dueDate === "number"
          ? ` Due ${new Date(values.dueDate).toLocaleDateString("en-KE", { day: "numeric", month: "short" })}.`
          : " No due date recorded.";
      await notifyAssigned(ctx, {
        userId: values.assigneeId,
        actorId: viewer.userId,
        type: "task_assigned",
        title: `Task assigned: ${String(values.title)}`,
        body: `You are responsible for this task.${due}`,
        link: recordLink(config.table, values, id as string),
        priority: values.priority === "high" ? "high" : "normal",
      });
    }
    if (args.entity === "projects" && values.managerId) {
      await notifyAssigned(ctx, {
        userId: values.managerId,
        actorId: viewer.userId,
        type: "project_assigned",
        title: `You are managing ${String(values.name)}`,
        body: `Project ${String(values.code ?? "")} is now under your delivery responsibility.`,
        link: recordLink(config.table, values, id as string),
        priority: "high",
      });
    }
    if (args.entity === "events") {
      if (values.managerId) {
        await notifyAssigned(ctx, {
          userId: values.managerId,
          actorId: viewer.userId,
          type: "event_assigned",
          title: `You are managing ${String(values.title)}`,
          body: "Event planning and delivery now sit with you.",
          link: recordLink(config.table, values, id as string),
          priority: "high",
        });
      }
      if (values.producerId && values.producerId !== values.managerId) {
        await notifyAssigned(ctx, {
          userId: values.producerId,
          actorId: viewer.userId,
          type: "event_assigned",
          title: `You are producing ${String(values.title)}`,
          body: "Production responsibility for this event has been assigned to you.",
          link: recordLink(config.table, values, id as string),
          priority: "high",
        });
      }
    }
    return id as string;
  },
});

export const update = mutation({
  args: { entity: v.string(), id: v.string(), values: v.any() },
  handler: async (ctx, args) => {
    const config = configFor(args.entity);
    const viewer = await requireAccess(ctx, config.module, "write");
    const normalized = ctx.db.normalizeId(config.table as never, args.id) as
      | string
      | null;
    if (!normalized) throw new ConvexError(`${config.label} not found.`);
    const existing = (await ctx.db.get(normalized as never)) as Record<
      string,
      unknown
    > | null;
    if (!existing || existing.trashedAt)
      throw new ConvexError(`${config.label} not found.`);
    if (!(await recordAllows(ctx, viewer, config.table, existing))) {
      throw new ConvexError("This record is outside your assigned scope.");
    }
    let values = stripSensitiveWrites(
      viewer,
      pickAllowed(config, args.values ?? {}),
    );
    for (const field of config.immutable ?? []) {
      if (field in values) delete values[field];
    }
    enforceWorkflow(config, values, existing);
    values = checkTypes(ctx, config, values, "update");
    if (
      config.table === "expenses" &&
      values.status === "reimbursed" &&
      !["approved", "reimbursed"].includes(String(existing.status))
    ) {
      throw new ConvexError(
        "Only an approved expense can be marked reimbursed.",
      );
    }
    const reparented =
      (values.projectId !== undefined &&
        values.projectId !== existing.projectId) ||
      (values.eventId !== undefined && values.eventId !== existing.eventId);
    if (
      reparented &&
      !(await parentAllows(ctx, viewer, config.table, {
        ...existing,
        ...values,
      }))
    ) {
      throw new ConvexError(
        "You can only move records to projects and events assigned to you.",
      );
    }
    const approving =
      values.status === "approved" && existing.status !== "approved";
    if (approving && config.table === "procurementRequests") {
      if (
        existing.requesterId === viewer.userId &&
        viewer.role !== "super_admin"
      ) {
        throw new ConvexError(
          "Segregation of duties: you cannot approve your own purchase request.",
        );
      }
    }
    if (approving && config.table === "budgets") {
      values.approvedBy = viewer.userId;
      values.approvedAt = Date.now();
    }
    if (UPDATED_AT_TABLES.has(config.table)) values.updatedAt = Date.now();
    if (args.entity === "invoices") {
      const recalculated = recalculateInvoice({ ...existing, ...values });
      values = {
        ...values,
        subtotal: recalculated.subtotal,
        taxAmount: recalculated.taxAmount,
        total: recalculated.total,
        amountPaid: recalculated.amountPaid,
        status: recalculated.status,
      };
    }
    if (args.entity === "risks") {
      values.score =
        Number(values.likelihood ?? existing.likelihood ?? 1) *
        Number(values.impact ?? existing.impact ?? 1);
    }
    if (
      args.entity === "tasks" &&
      values.status === "done" &&
      existing.status !== "done"
    ) {
      values.completedAt = Date.now();
    }
    const previousVersions = await ctx.db
      .query("recordVersions")
      .withIndex("by_record", (q) =>
        q.eq("entity", config.table).eq("recordId", args.id),
      )
      .collect();
    const nextVersion =
      previousVersions.reduce((max, row) => Math.max(max, row.version), 0) + 1;
    await ctx.db.insert("recordVersions", {
      entity: config.table,
      recordId: args.id,
      version: nextVersion,
      changeType: "updated",
      snapshot: JSON.stringify(existing),
      changedBy: viewer.userId as never,
      changedByName: viewer.name,
      createdAt: Date.now(),
    });
    await ctx.db.patch(normalized as never, values as never);
    await afterRecordWrite(ctx, config.table, String(normalized), existing as Record<string, unknown>, { ...(existing as Record<string, unknown>), ...(values as Record<string, unknown>) });
    const changed = Object.keys(values).filter((k) => k !== "updatedAt");
    const statusChange = values.status && values.status !== existing.status;
    await logActivity(ctx, {
      recordType: config.table,
      recordId: args.id,
      type: statusChange ? "status" : "updated",
      summary: statusChange
        ? `Status changed from ${String(existing.status)} to ${String(values.status)} by ${viewer.name}.`
        : `${config.label} updated by ${viewer.name} (${changed.slice(0, 4).join(", ") || "details"}).`,
      userId: viewer.userId,
      name: viewer.name,
    });
    await logAudit(ctx, {
      action: statusChange ? "status_change" : "update",
      entity: config.table,
      entityId: args.id,
      summary: statusChange
        ? `${config.label} ${String(existing.name ?? existing.title ?? args.id)}: ${String(existing.status)} → ${String(values.status)}.`
        : `Updated ${config.label.toLowerCase()} ${String(existing.name ?? existing.title ?? args.id)}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    const next = { ...existing, ...values };
    if (
      args.entity === "tasks" &&
      values.assigneeId &&
      values.assigneeId !== existing.assigneeId
    ) {
      const due =
        typeof next.dueDate === "number"
          ? ` Due ${new Date(next.dueDate).toLocaleDateString("en-KE", { day: "numeric", month: "short" })}.`
          : " No due date recorded.";
      await notifyAssigned(ctx, {
        userId: values.assigneeId,
        actorId: viewer.userId,
        type: "task_assigned",
        title: `Task assigned: ${String(next.title ?? config.label)}`,
        body: `You are responsible for this task.${due}`,
        link: recordLink(config.table, next, args.id),
        priority: next.priority === "high" ? "high" : "normal",
      });
    }
    if (
      args.entity === "projects" &&
      values.managerId &&
      values.managerId !== existing.managerId
    ) {
      await notifyAssigned(ctx, {
        userId: values.managerId,
        actorId: viewer.userId,
        type: "project_assigned",
        title: `You are managing ${String(next.name ?? config.label)}`,
        body: `Project ${String(next.code ?? "")} is now under your delivery responsibility.`,
        link: recordLink(config.table, next, args.id),
        priority: "high",
      });
    }
    if (
      args.entity === "events" &&
      values.managerId &&
      values.managerId !== existing.managerId
    ) {
      await notifyAssigned(ctx, {
        userId: values.managerId,
        actorId: viewer.userId,
        type: "event_assigned",
        title: `You are managing ${String(next.title ?? config.label)}`,
        body: "Event planning and delivery now sit with you.",
        link: recordLink(config.table, next, args.id),
        priority: "high",
      });
    }
    if (
      args.entity === "events" &&
      values.producerId &&
      values.producerId !== existing.producerId &&
      values.producerId !== values.managerId
    ) {
      await notifyAssigned(ctx, {
        userId: values.producerId,
        actorId: viewer.userId,
        type: "event_assigned",
        title: `You are producing ${String(next.title ?? config.label)}`,
        body: "Production responsibility for this event has been assigned to you.",
        link: recordLink(config.table, next, args.id),
        priority: "high",
      });
    }
    return args.id;
  },
});

export const archive = mutation({
  args: { entity: v.string(), id: v.string(), reason: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const config = configFor(args.entity);
    const viewer = await requireAccess(ctx, config.module, "write");
    const normalized = ctx.db.normalizeId(config.table as never, args.id) as
      | string
      | null;
    if (!normalized) throw new ConvexError(`${config.label} not found.`);
    const existing = (await ctx.db.get(normalized as never)) as Record<
      string,
      unknown
    > | null;
    if (!existing || existing.trashedAt)
      throw new ConvexError(`${config.label} not found.`);
    if (!(await recordAllows(ctx, viewer, config.table, existing))) {
      throw new ConvexError("This record is outside your assigned scope.");
    }
    if (
      ["finance", "contracts"].includes(config.module) &&
      !["super_admin", "executive", "finance_manager"].includes(viewer.role)
    ) {
      throw new ConvexError(
        "Financial and legal records can only be archived by authorised finance or executive users.",
      );
    }
    const archiveVersions = await ctx.db
      .query("recordVersions")
      .withIndex("by_record", (q) =>
        q.eq("entity", config.table).eq("recordId", args.id),
      )
      .collect();
    await ctx.db.insert("recordVersions", {
      entity: config.table,
      recordId: args.id,
      version:
        archiveVersions.reduce((max, row) => Math.max(max, row.version), 0) + 1,
      changeType: "archived",
      snapshot: JSON.stringify(existing),
      changedBy: viewer.userId as never,
      changedByName: viewer.name,
      createdAt: Date.now(),
    });
    await ctx.db.patch(normalized as never, { status: "archived" } as never);
    await logActivity(ctx, {
      recordType: config.table,
      recordId: args.id,
      type: "archived",
      summary: `${config.label} archived by ${viewer.name}${args.reason ? `: ${args.reason}` : ""}.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    await logAudit(ctx, {
      action: "archive",
      entity: config.table,
      entityId: args.id,
      summary: reasonSummary(config.label, existing, args.reason),
      userId: viewer.userId,
      name: viewer.name,
    });
    return true;
  },
});

function reasonSummary(
  label: string,
  existing: Record<string, unknown>,
  reason?: string,
) {
  return `Archived ${label.toLowerCase()} ${String(existing.name ?? existing.title ?? existing.ref ?? "")}${
    reason ? ` — ${reason}` : ""
  }`;
}

function moduleForRecordType(recordType: string) {
  return Object.values(ENTITIES).find((config) => config.table === recordType)
    ?.module;
}

export const activity = query({
  args: { recordType: v.string(), recordId: v.string() },
  handler: async (ctx, args) => {
    const moduleName = moduleForRecordType(args.recordType);
    const viewer = moduleName
      ? await requireAccess(ctx, moduleName, "read")
      : await requireViewer(ctx);
    const normalizedRecord = ctx.db.normalizeId(
      args.recordType as never,
      args.recordId,
    ) as string | null;
    if (normalizedRecord) {
      const record = (await ctx.db.get(normalizedRecord as never)) as Record<
        string,
        unknown
      > | null;
      if (
        record &&
        !(await recordAllows(ctx, viewer, args.recordType, record))
      ) {
        throw new ConvexError("This record is outside your assigned scope.");
      }
    }
    const activities = await ctx.db
      .query("activities")
      .withIndex("by_record", (q) =>
        q.eq("recordType", args.recordType).eq("recordId", args.recordId),
      )
      .collect();
    const comments = await ctx.db
      .query("comments")
      .withIndex("by_record", (q) =>
        q.eq("recordType", args.recordType).eq("recordId", args.recordId),
      )
      .collect();
    return {
      activities: activities
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 40),
      comments: comments.sort((a, b) => a.createdAt - b.createdAt),
    };
  },
});

export const addComment = mutation({
  args: { recordType: v.string(), recordId: v.string(), body: v.string() },
  handler: async (ctx, args) => {
    const moduleName = moduleForRecordType(args.recordType);
    const viewer = moduleName
      ? await requireAccess(ctx, moduleName, "write")
      : await requireViewer(ctx);
    const normalized = moduleName
      ? (ctx.db.normalizeId(args.recordType as never, args.recordId) as
          | string
          | null)
      : args.recordId;
    if (!normalized) throw new ConvexError("Record not found.");
    const record = (await ctx.db.get(normalized as never)) as Record<
      string,
      unknown
    > | null;
    if (record && !(await recordAllows(ctx, viewer, args.recordType, record))) {
      throw new ConvexError("This record is outside your assigned scope.");
    }
    const body = args.body.trim();
    if (!body) throw new ConvexError("Comment cannot be empty.");
    const id = await ctx.db.insert("comments", {
      recordType: args.recordType,
      recordId: normalized,
      body,
      authorId: viewer.userId as never,
      authorName: viewer.name,
      createdAt: Date.now(),
    });
    await logActivity(ctx, {
      recordType: args.recordType,
      recordId: normalized,
      type: "comment",
      summary: `${viewer.name} commented.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return id;
  },
});

export const versionHistory = query({
  args: { entity: v.string(), id: v.string() },
  handler: async (ctx, args) => {
    const config = configFor(args.entity);
    const viewer = await requireAccess(ctx, config.module, "read");
    const normalized = ctx.db.normalizeId(config.table as never, args.id) as
      | string
      | null;
    if (!normalized) throw new ConvexError(`${config.label} not found.`);
    const doc = (await ctx.db.get(normalized as never)) as Record<
      string,
      unknown
    > | null;
    if (doc && !(await recordAllows(ctx, viewer, config.table, doc))) {
      throw new ConvexError("This record is outside your assigned scope.");
    }
    const versions = await ctx.db
      .query("recordVersions")
      .withIndex("by_record", (q) =>
        q.eq("entity", config.table).eq("recordId", normalized),
      )
      .collect();
    return versions
      .sort((a, b) => b.version - a.version)
      .map((version) => {
        try {
          const snapshot = JSON.parse(version.snapshot) as Record<
            string,
            unknown
          >;
          return {
            ...version,
            snapshot: JSON.stringify(redactRecord(viewer, snapshot)),
          };
        } catch {
          return version;
        }
      });
  },
});

export const softDelete = mutation({
  args: { entity: v.string(), id: v.string(), reason: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const config = configFor(args.entity);
    const viewer = await requireAccess(ctx, config.module, "write");
    const normalized = ctx.db.normalizeId(config.table as never, args.id) as
      | string
      | null;
    if (!normalized) throw new ConvexError(`${config.label} not found.`);
    const existing = (await ctx.db.get(normalized as never)) as Record<
      string,
      unknown
    > | null;
    if (!existing || existing.trashedAt)
      throw new ConvexError(`${config.label} not found.`);
    if (!(await recordAllows(ctx, viewer, config.table, existing))) {
      throw new ConvexError("This record is outside your assigned scope.");
    }
    if (
      ["finance", "contracts"].includes(config.module) &&
      !["super_admin", "executive", "finance_manager"].includes(viewer.role)
    ) {
      throw new ConvexError(
        "Financial and legal records can only be moved to the recycle bin by authorised finance or executive users.",
      );
    }
    const label = String(
      existing.name ??
        existing.title ??
        existing.ref ??
        existing.number ??
        normalized,
    );
    const now = Date.now();
    const trashId = await ctx.db.insert("recordTrash", {
      entity: config.table,
      recordId: normalized,
      label,
      snapshot: JSON.stringify(existing),
      reason: args.reason?.trim(),
      deletedBy: viewer.userId as never,
      deletedByName: viewer.name,
      deletedAt: now,
    });
    await ctx.db.patch(
      normalized as never,
      {
        trashedAt: now,
        trashedBy: viewer.userId,
      } as never,
    );
    await logAudit(ctx, {
      action: "soft_delete",
      entity: config.table,
      entityId: normalized,
      summary: `${viewer.name} moved ${config.label.toLowerCase()} "${label}" to the recycle bin${
        args.reason ? `: ${args.reason}` : ""
      }.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return trashId;
  },
});

export const trash = query({
  args: {},
  handler: async (ctx) => {
    await requireAccess(ctx, "admin", "read");
    return await ctx.db.query("recordTrash").order("desc").take(100);
  },
});

export const restore = mutation({
  args: { trashId: v.id("recordTrash") },
  handler: async (ctx, args) => {
    const viewer = await requireAdmin(ctx);
    const entry = await ctx.db.get(args.trashId);
    if (!entry || entry.restoredAt)
      throw new ConvexError("Recycle-bin entry not found.");
    const config = configFor(entry.entity);
    const normalized = ctx.db.normalizeId(
      config.table as never,
      entry.recordId,
    ) as string | null;
    if (!normalized)
      throw new ConvexError(`${config.label} could not be restored.`);
    const snapshot = JSON.parse(entry.snapshot) as Record<string, unknown>;
    delete snapshot._id;
    delete snapshot._creationTime;
    delete snapshot.trashedAt;
    delete snapshot.trashedBy;
    await ctx.db.patch(normalized as never, snapshot as never);
    await ctx.db.patch(args.trashId, {
      restoredAt: Date.now(),
      restoredBy: viewer.userId,
    });
    const versions = await ctx.db
      .query("recordVersions")
      .withIndex("by_record", (q) =>
        q.eq("entity", entry.entity).eq("recordId", entry.recordId),
      )
      .collect();
    await ctx.db.insert("recordVersions", {
      entity: entry.entity,
      recordId: entry.recordId,
      version: versions.reduce((max, row) => Math.max(max, row.version), 0) + 1,
      changeType: "restored",
      snapshot: entry.snapshot,
      changedBy: viewer.userId as never,
      changedByName: viewer.name,
      createdAt: Date.now(),
    });
    await logAudit(ctx, {
      action: "record_restored",
      entity: entry.entity,
      entityId: entry.recordId,
      summary: `${viewer.name} restored "${entry.label}" from the recycle bin.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return normalized;
  },
});

function coerceImportedRow(row: Record<string, unknown>) {
  const out: Record<string, unknown> = { ...row };
  const dateField = /(date|at|expiry|start|end|due|period|weekStarting)$/i;
  const numberField =
    /(amount|total|value|budget|cost|price|fee|paid|subtotal|quantity|hours|rate|probability|score|likelihood|impact|capacity|year|position|revision|quota|sold|reach|engagement|conversions|clicks|registrations|attendance|revenue|spend|size|tax|estimate)/i;
  const booleanField = /^(active|confidential|recurrent)$/i;
  const arrayField =
    /^(tags|categories|teamIds|speakerIds|benefits|revenueStreams|expertise|rooms|parties|collaboratorIds|dependencyIds)$/i;
  for (const [key, value] of Object.entries(out)) {
    if (typeof value !== "string") continue;
    const trimmed = value.trim();
    if (!trimmed) {
      delete out[key];
      continue;
    }
    if (dateField.test(key) && /^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
      out[key] = new Date(trimmed).getTime();
    } else if (
      numberField.test(key) &&
      /^-?\d+(\.\d+)?$/.test(trimmed.replace(/,/g, ""))
    ) {
      out[key] = Number(trimmed.replace(/,/g, ""));
    } else if (booleanField.test(key)) {
      out[key] = ["true", "yes", "1"].includes(trimmed.toLowerCase());
    } else if (arrayField.test(key)) {
      out[key] = trimmed
        .split(/[;,|]/)
        .map((part) => part.trim())
        .filter(Boolean);
    }
  }
  return out;
}

export const importRows = mutation({
  args: { entity: v.string(), rows: v.array(v.any()) },
  handler: async (ctx, args) => {
    const config = configFor(args.entity);
    const viewer = await requireAccess(ctx, config.module, "write");
    if (args.rows.length > 500)
      throw new ConvexError("Import at most 500 rows at a time.");
    let created = 0;
    const errors: { row: number; message: string }[] = [];
    for (let index = 0; index < args.rows.length; index += 1) {
      try {
        let values = stripSensitiveWrites(
          viewer,
          pickAllowed(
            config,
            coerceImportedRow(
              (args.rows[index] ?? {}) as Record<string, unknown>,
            ),
          ),
        );
        enforceWorkflow(config, values);
        values = applyOperationalDefaults(config, values);
        validateRequired(config, values);
        values = checkTypes(ctx, config, values, "create");
        if (config.table === "expenses" && values.status === "reimbursed") {
          throw new ConvexError(
            "Imported expenses must be draft or submitted.",
          );
        }
        if (!(await parentAllows(ctx, viewer, config.table, values))) {
          throw new ConvexError(
            "This row belongs to a project or event outside your scope.",
          );
        }
        if (args.entity === "invoices") values = recalculateInvoice(values);
        if (args.entity === "risks") {
          values.score =
            Number(values.likelihood ?? 1) * Number(values.impact ?? 1);
        }
        values.createdAt = Date.now();
        if (tableHas(config, "createdBy")) values.createdBy = viewer.userId;
        if (
          ["projects", "events"].includes(config.table) &&
          !values.departmentId &&
          viewer.departmentId
        ) {
          values.departmentId = viewer.departmentId as never;
        }
        const id = await ctx.db.insert(config.table as never, values as never);
        await ctx.db.insert("recordVersions", {
          entity: config.table,
          recordId: String(id),
          version: 1,
          changeType: "imported",
          snapshot: JSON.stringify(values),
          changedBy: viewer.userId as never,
          changedByName: viewer.name,
          createdAt: Date.now(),
        });
        created += 1;
      } catch (error) {
        errors.push({
          row: index + 1,
          message:
            error instanceof Error
              ? error.message
              : "Could not import this row.",
        });
      }
    }
    await logAudit(ctx, {
      action: "bulk_import",
      entity: config.table,
      summary: `${viewer.name} imported ${created} ${config.label.toLowerCase()} records; ${errors.length} rows failed.`,
      userId: viewer.userId,
      name: viewer.name,
    });
    return { created, skipped: errors.length, errors: errors.slice(0, 20) };
  },
});

export async function seedActivity(
  ctx: MutationCtx,
  recordType: string,
  recordId: string,
  summary: string,
  daysAgo = 0,
) {
  await ctx.db.insert("activities", {
    recordType,
    recordId,
    type: "created",
    summary,
    actorName: "The Gathering & Co.",
    createdAt: Date.now() - daysAgo * 86_400_000,
  });
}
