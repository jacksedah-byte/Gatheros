export type StarterSystem = {
  name: string;
  code: string;
  description: string;
  category: string;
  criticality: "low" | "medium" | "high" | "critical";
  linkedModule?: string;
};

export type StarterDepartment = {
  name: string;
  code: string;
  description: string;
  mandate: string;
  color: string;
  systems: StarterSystem[];
};

/**
 * The starter operating model. This is intentionally a catalogue of functions,
 * not fabricated performance data. It gives a new workspace a coherent place to
 * begin assigning departmental ownership.
 */
export const STARTER_DEPARTMENTS: StarterDepartment[] = [
  {
    name: "Executive Office",
    code: "EXEC",
    description:
      "Company direction, executive decisions, board reporting and cross-company accountability.",
    mandate:
      "Maintain one truthful operating picture, allocate authority and ensure the company delivers against its commitments.",
    color: "#0B6B4F",
    systems: [
      {
        name: "Executive command centre",
        code: "EXEC-CMD",
        description:
          "Live company overview, executive alerts and delivery signals.",
        category: "Visibility",
        criticality: "critical",
        linkedModule: "/dashboard",
      },
      {
        name: "Approvals & delegations",
        code: "EXEC-APR",
        description:
          "Decision queue, approval thresholds and segregation-of-duties controls.",
        category: "Governance",
        criticality: "critical",
        linkedModule: "/admin?tab=approvals",
      },
      {
        name: "Board & performance pack",
        code: "EXEC-BRD",
        description:
          "Reporting pack for board, investor and leadership review.",
        category: "Reporting",
        criticality: "high",
        linkedModule: "/reports",
      },
    ],
  },
  {
    name: "Operations",
    code: "OPS",
    description:
      "Operating rhythm, service delivery, event readiness and cross-functional coordination.",
    mandate:
      "Turn commercial commitments into reliable delivery plans and keep the operating cadence visible.",
    color: "#155F8D",
    systems: [
      {
        name: "Operating calendar",
        code: "OPS-CAL",
        description:
          "Company calendar, meetings, delivery milestones and operational dependencies.",
        category: "Planning",
        criticality: "high",
        linkedModule: "/calendar",
      },
      {
        name: "Delivery assurance",
        code: "OPS-DAS",
        description:
          "Project health, overdue work, risks and readiness reviews.",
        category: "Delivery",
        criticality: "critical",
        linkedModule: "/projects",
      },
      {
        name: "Event command centre",
        code: "OPS-EVT",
        description:
          "Event-day run sheet, check-in, incidents and live announcements.",
        category: "Live operations",
        criticality: "critical",
        linkedModule: "/events",
      },
    ],
  },
  {
    name: "Production",
    code: "PROD",
    description:
      "Technical production, venues, suppliers, run sheets, talent and event assets.",
    mandate:
      "Produce safe, polished experiences and retain a complete operational record for every event.",
    color: "#2A7D63",
    systems: [
      {
        name: "Technical production plan",
        code: "PROD-TEC",
        description: "Cue sheets, rooms, AV, power and technical requirements.",
        category: "Production",
        criticality: "high",
        linkedModule: "/events",
      },
      {
        name: "Venue & supplier register",
        code: "PROD-SUP",
        description:
          "Venue profiles, supplier compliance, rate cards and delivery contacts.",
        category: "Supply chain",
        criticality: "high",
        linkedModule: "/suppliers",
      },
      {
        name: "Talent & programme",
        code: "PROD-TAL",
        description:
          "Speakers, talent, session formats and presentation readiness.",
        category: "Programme",
        criticality: "medium",
        linkedModule: "/talent",
      },
      {
        name: "Assets & inventory",
        code: "PROD-AST",
        description:
          "Equipment, availability, maintenance and assignment history.",
        category: "Resources",
        criticality: "medium",
        linkedModule: "/assets",
      },
    ],
  },
  {
    name: "Commercial & Partnerships",
    code: "COMM",
    description:
      "Clients, business development, proposals, sponsorship and institutional partnerships.",
    mandate:
      "Build a qualified commercial pipeline and protect the value of every client and partner relationship.",
    color: "#1C6F9A",
    systems: [
      {
        name: "Client & CRM register",
        code: "COMM-CRM",
        description:
          "Organisations, contacts, account ownership and relationship history.",
        category: "Commercial",
        criticality: "high",
        linkedModule: "/crm",
      },
      {
        name: "Pipeline & proposals",
        code: "COMM-PIP",
        description:
          "Leads, opportunities, proposal versions and conversion controls.",
        category: "Revenue",
        criticality: "critical",
        linkedModule: "/business-development",
      },
      {
        name: "Sponsorship fulfilment",
        code: "COMM-SPN",
        description:
          "Packages, sponsor benefits, agreements and delivery evidence.",
        category: "Revenue",
        criticality: "high",
        linkedModule: "/sponsors",
      },
    ],
  },
  {
    name: "Finance",
    code: "FIN",
    description:
      "Budgets, invoicing, payments, expenses, procurement and financial control.",
    mandate:
      "Keep every shilling traceable, enforce approval boundaries and close each period with evidence.",
    color: "#0A5D68",
    systems: [
      {
        name: "Budget control",
        code: "FIN-BUD",
        description:
          "Approved budgets, commitments, actuals and variance review.",
        category: "Financial control",
        criticality: "critical",
        linkedModule: "/finance",
      },
      {
        name: "Receivables & invoicing",
        code: "FIN-AR",
        description:
          "Invoice issue, payment allocation, ageing and collection follow-up.",
        category: "Revenue",
        criticality: "critical",
        linkedModule: "/finance",
      },
      {
        name: "Expenses & payables",
        code: "FIN-AP",
        description:
          "Expense capture, approval routing, supplier payments and reconciliation.",
        category: "Financial control",
        criticality: "high",
        linkedModule: "/finance",
      },
      {
        name: "Procurement control",
        code: "FIN-PRO",
        description:
          "Purchase requests, quotes, purchase orders and delivery confirmation.",
        category: "Procurement",
        criticality: "high",
        linkedModule: "/procurement",
      },
    ],
  },
  {
    name: "Marketing & Communications",
    code: "MKT",
    description:
      "Brand, campaigns, content, public website and audience engagement.",
    mandate:
      "Present a coherent public voice and connect every campaign to a measurable business outcome.",
    color: "#276B8D",
    systems: [
      {
        name: "Website & CMS",
        code: "MKT-CMS",
        description:
          "Public pages, content workflow, SEO metadata and departmental ownership.",
        category: "Content",
        criticality: "high",
        linkedModule: "/cms",
      },
      {
        name: "Campaign operations",
        code: "MKT-CMP",
        description:
          "Campaign plans, channels, budgets and performance tracking.",
        category: "Marketing",
        criticality: "medium",
        linkedModule: "/marketing",
      },
      {
        name: "Brand asset library",
        code: "MKT-BRD",
        description:
          "Approved logos, photography, templates and usage guidance.",
        category: "Content",
        criticality: "medium",
        linkedModule: "/knowledge",
      },
    ],
  },
  {
    name: "People & Culture",
    code: "PPL",
    description:
      "Team records, freelance workforce, timesheets, capacity and staff systems access.",
    mandate:
      "Give every person a clear role, the right access and a complete record of contribution.",
    color: "#508C6A",
    systems: [
      {
        name: "People directory",
        code: "PPL-DIR",
        description:
          "Staff, freelancers, contractors, role titles and availability.",
        category: "People",
        criticality: "high",
        linkedModule: "/people",
      },
      {
        name: "Capacity & timesheets",
        code: "PPL-TIM",
        description: "Weekly hours, project allocation and delivery capacity.",
        category: "Workforce",
        criticality: "medium",
        linkedModule: "/people",
      },
      {
        name: "Systems access register",
        code: "PPL-ACC",
        description:
          "Role access, departmental leadership and separation-of-duties review.",
        category: "Access",
        criticality: "critical",
        linkedModule: "/admin?tab=users",
      },
    ],
  },
  {
    name: "Risk & Governance",
    code: "GOV",
    description:
      "Risk, compliance, incidents, contracts, legal obligations and institutional memory.",
    mandate:
      "Make risk visible early, keep obligations enforceable and preserve an auditable record of decisions.",
    color: "#1B5466",
    systems: [
      {
        name: "Risk register",
        code: "GOV-RSK",
        description:
          "Likelihood, impact, controls, ownership and residual exposure.",
        category: "Governance",
        criticality: "critical",
        linkedModule: "/risk",
      },
      {
        name: "Contracts & legal",
        code: "GOV-CNT",
        description:
          "Agreement lifecycle, signatures, renewals and confidential documents.",
        category: "Legal",
        criticality: "critical",
        linkedModule: "/contracts",
      },
      {
        name: "Incident & compliance log",
        code: "GOV-INC",
        description:
          "Incident reporting, corrective actions and compliance calendar.",
        category: "Compliance",
        criticality: "high",
        linkedModule: "/risk",
      },
      {
        name: "Monitoring & evaluation",
        code: "GOV-MNE",
        description: "Indicators, evaluations and evidence of outcomes.",
        category: "Assurance",
        criticality: "medium",
        linkedModule: "/mne",
      },
    ],
  },
  {
    name: "Technology & Data",
    code: "TECH",
    description:
      "Workspace configuration, identity, integrations, reporting infrastructure and system governance.",
    mandate:
      "Keep the operating system secure, available, understandable and fit for the company's work.",
    color: "#164B63",
    systems: [
      {
        name: "Workspace administration",
        code: "TECH-ADM",
        description:
          "Company settings, branding, approval thresholds and workspace mode.",
        category: "Platform",
        criticality: "critical",
        linkedModule: "/admin?tab=settings",
      },
      {
        name: "Identity & access",
        code: "TECH-IAM",
        description: "User roles, departmental allocation and access review.",
        category: "Security",
        criticality: "critical",
        linkedModule: "/admin?tab=users",
      },
      {
        name: "Audit & observability",
        code: "TECH-LOG",
        description:
          "Audit trail, activity history and automation execution records.",
        category: "Security",
        criticality: "high",
        linkedModule: "/admin?tab=audit",
      },
      {
        name: "Business intelligence",
        code: "TECH-BI",
        description:
          "Cross-module reporting, exports and operating intelligence.",
        category: "Data",
        criticality: "medium",
        linkedModule: "/reports",
      },
    ],
  },
];
