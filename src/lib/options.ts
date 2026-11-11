export const opt = (values: string[]) =>
  values.map((value) => ({
    value,
    label: value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
  }));

export const ROLES = [
  { value: "super_admin", label: "Super Administrator" },
  { value: "executive", label: "Founder / Executive" },
  { value: "ops_manager", label: "Operations Manager" },
  { value: "finance_manager", label: "Finance Manager" },
  { value: "bd_manager", label: "Business Development Manager" },
  { value: "project_manager", label: "Project Manager" },
  { value: "event_producer", label: "Event Producer" },
  { value: "marketing_manager", label: "Marketing Manager" },
  { value: "creative", label: "Creative Team" },
  { value: "hr_admin", label: "HR / Administration" },
  { value: "procurement_officer", label: "Procurement Officer" },
  { value: "freelancer", label: "External Freelancer" },
  { value: "collaborator", label: "External Collaborator" },
  { value: "reviewer", label: "Read-only Reviewer" },
  { value: "pending", label: "Awaiting access" },
];

export const PROJECT_STATUS = opt([
  "planning",
  "active",
  "on_hold",
  "completed",
  "cancelled",
]);
export const PROJECT_HEALTH = opt([
  "on_track",
  "at_risk",
  "delayed",
  "over_budget",
  "blocked",
  "completed",
]);
export const PRIORITY = opt(["low", "medium", "high", "critical"]);
export const TASK_STATUS = opt([
  "todo",
  "in_progress",
  "review",
  "blocked",
  "done",
]);
export const EVENT_STAGES = opt([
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
]);
export const EVENT_STATUS = opt([
  "planning",
  "live",
  "completed",
  "closed",
  "cancelled",
]);
export const EVENT_TYPES = opt([
  "conference",
  "summit",
  "roundtable",
  "public_dialogue",
  "networking_event",
  "workshop",
  "awards_ceremony",
  "exhibition",
  "product_launch",
  "corporate_dinner",
  "institutional_forum",
  "hybrid_event",
]);
export const RISK_LEVELS = opt(["low", "medium", "high"]);
export const BD_STAGES = opt([
  "new_enquiry",
  "initial_review",
  "qualified",
  "discovery",
  "concept",
  "proposal_prep",
  "proposal_submitted",
  "negotiation",
  "contract_pending",
  "won",
  "lost",
  "on_hold",
]);
export const LEAD_SOURCES = opt([
  "website_enquiry",
  "referral",
  "direct_outreach",
  "social_media",
  "networking_event",
  "institutional_contact",
  "tender",
  "existing_client",
  "partnership",
]);
export const QUALIFICATION = opt([
  "unqualified",
  "qualifying",
  "qualified",
  "disqualified",
]);
export const LEAD_STATUS = opt(["open", "converted", "disqualified"]);
export const PROPOSAL_STATUS = opt([
  "draft",
  "internal_review",
  "approved",
  "submitted",
  "won",
  "lost",
  "superseded",
]);
export const INVOICE_STATUS = opt([
  "draft",
  "pending_approval",
  "issued",
  "partially_paid",
  "paid",
  "overdue",
  "cancelled",
  "credited",
]);
export const EXPENSE_STATUS = opt([
  "draft",
  "submitted",
  "approved",
  "rejected",
  "reimbursed",
]);
export const PAYMENT_METHODS = opt([
  "bank_transfer",
  "mpesa",
  "card",
  "cash",
  "cheque",
]);
export const EXPENSE_CATEGORIES = [
  "Venue",
  "Catering",
  "Accommodation",
  "Travel",
  "AV and technical production",
  "Stage and set",
  "Branding and printing",
  "Photography and videography",
  "Marketing",
  "Personnel",
  "Logistics",
  "Security",
  "Insurance",
  "Licences",
  "Contingency",
  "Other",
].map((value) => ({ value, label: value }));
export const BUDGET_CATEGORIES = EXPENSE_CATEGORIES;
export const OWNERSHIP = opt([
  "company_owned",
  "founder_owned_licensed",
  "third_party_licensed",
  "co_owned",
  "co_produced",
  "commissioned",
  "experimental_concept",
]);
export const CONTRACT_TYPES = opt([
  "client_agreement",
  "supplier_agreement",
  "employment_agreement",
  "freelance_agreement",
  "sponsorship_agreement",
  "partnership_agreement",
  "venue_agreement",
  "licensing_agreement",
  "nda",
  "mou",
  "photography_media_agreement",
  "equipment_hire_agreement",
]);
export const CONFIDENTIALITY = opt(["standard", "confidential", "restricted"]);
export const PERSON_TYPES = opt([
  "employee",
  "director",
  "contractor",
  "freelancer",
  "consultant",
  "volunteer",
  "temporary_event_personnel",
]);
export const REGISTRATION_STATUS = opt([
  "registered",
  "waitlisted",
  "approved",
  "checked_in",
  "cancelled",
]);
export const PAYMENT_STATUS = opt([
  "not_required",
  "pending",
  "paid",
  "refunded",
]);
export const DELIVERABLE_STATUS = opt(["promised", "in_progress", "delivered"]);
export const SPONSOR_STAGES = opt([
  "prospect",
  "approach",
  "negotiation",
  "confirmed",
  "declined",
]);
export const RISK_STATUS = opt(["open", "mitigated", "escalated", "closed"]);
export const INCIDENT_SEVERITY = opt(["low", "medium", "high", "critical"]);
export const APPROVAL_STATUS = opt(["draft", "review", "approved", "rejected"]);
export const CMS_TYPES = opt([
  "page",
  "service",
  "about",
  "team",
  "project",
  "case_study",
  "property",
  "journal",
  "contact",
]);
export const CMS_STATUS = opt([
  "draft",
  "review",
  "approved",
  "published",
  "archived",
]);
export const DOCUMENT_CATEGORIES = [
  "Corporate governance",
  "Legal",
  "Finance",
  "Business development",
  "Event production",
  "Marketing",
  "HR",
  "Risk and compliance",
  "Intellectual property",
  "M&E",
  "Internal administration",
  "Templates",
].map((value) => ({ value, label: value }));
export const SUPPLIER_CATEGORIES = [
  "AV and technical production",
  "Lighting",
  "Staging",
  "Fabrication",
  "Branding and printing",
  "Catering",
  "Hotels and accommodation",
  "Transport and logistics",
  "Security",
  "Photography and videography",
  "Decor and furniture",
  "Medical response",
  "Event freelancers",
].map((value) => ({ value, label: value }));
