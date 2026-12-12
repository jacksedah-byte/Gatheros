import { authTables } from "@convex-dev/auth/server";
import { defineSchema, defineTable } from "convex/server";
import { Infer, v } from "convex/values";

// Legacy template roles (kept for compatibility) plus GatherOS operating roles.
export const ROLES = {
  ADMIN: "admin",
  USER: "user",
  MEMBER: "member",
} as const;

export const roleValidator = v.union(
  v.literal(ROLES.ADMIN),
  v.literal(ROLES.USER),
  v.literal(ROLES.MEMBER),
);
export type Role = Infer<typeof roleValidator>;

export const GATHER_ROLES = [
  "super_admin",
  "executive",
  "ops_manager",
  "finance_manager",
  "bd_manager",
  "project_manager",
  "event_producer",
  "marketing_manager",
  "creative",
  "hr_admin",
  "procurement_officer",
  "freelancer",
  "collaborator",
  "reviewer",
  "pending",
] as const;
export const gatherRoleValidator = v.union(
  ...GATHER_ROLES.map((r) => v.literal(r)),
);
export type GatherRole = (typeof GATHER_ROLES)[number];

export const DEPARTMENT_ROLES = ["head", "lead", "member"] as const;
export const departmentRoleValidator = v.union(
  ...DEPARTMENT_ROLES.map((role) => v.literal(role)),
);
export type DepartmentRole = (typeof DEPARTMENT_ROLES)[number];

export const ACCESS_SCOPES = ["all", "department", "assigned", "own"] as const;
export const accessScopeValidator = v.union(
  ...ACCESS_SCOPES.map((scope) => v.literal(scope)),
);
export type AccessScope = (typeof ACCESS_SCOPES)[number];

const optionalText = v.optional(v.string());
const optionalNumber = v.optional(v.number());
const optionalId = v.optional(v.id("users"));

const schema = defineSchema(
  {
    ...authTables,

    users: defineTable({
      name: v.optional(v.string()),
      image: v.optional(v.string()),
      // Profile photo. The file lives in Convex storage; `image` keeps the
      // resolved URL so older screens still work.
      imageStorageId: v.optional(v.id("_storage")),
      email: v.optional(v.string()),
      emailVerificationTime: v.optional(v.number()),
      isAnonymous: v.optional(v.boolean()),
      role: v.optional(roleValidator),

      gatherRole: v.optional(gatherRoleValidator),
      title: optionalText,
      department: optionalText,
      departmentId: v.optional(v.id("departments")),
      departmentRole: v.optional(departmentRoleValidator),
      departmentTitle: optionalText,
      phone: optionalText,
      lastSeenAt: optionalNumber,
      disabled: optionalText,
      accessScope: v.optional(accessScopeValidator),
      accessReviewedAt: optionalNumber,

      // ── Profile identity ────────────────────────────────────────────────
      preferredName: optionalText,
      pronouns: optionalText,
      bio: optionalText,
      timezone: optionalText,
      location: optionalText,
      workHours: optionalText,
      skills: v.optional(v.array(v.string())),
      languages: v.optional(v.array(v.string())),
      links: optionalText,
      signature: optionalText,
      coverStorageId: v.optional(v.id("_storage")),
      managerId: optionalId,
      buddyId: optionalId,
      startDate: optionalNumber,
      leaveDate: optionalNumber,

      // ── Personal settings ───────────────────────────────────────────────
      landingPath: optionalText,
      theme: optionalText, // light | dark | system
      language: optionalText, // en | sw
      dateFormat: optionalText, // dmy | mdy | ymd
      quietFrom: optionalText, // HH:MM
      quietTo: optionalText, // HH:MM
      signInAlerts: v.optional(v.boolean()),
    }).index("email", ["email"]),

    // Pre-login access gate. A request is created when someone asks for access
    // or when a super administrator pre-approves an email. A sign-in code is
    // only issued for an active account or an approved request.
    accessRequests: defineTable({
      email: v.string(),
      name: optionalText,
      status: v.string(), // pending | approved | rejected
      role: optionalText,
      accessScope: optionalText,
      departmentId: optionalText,
      note: optionalText,
      userId: optionalId,
      requestedAt: v.number(),
      reviewedBy: optionalId,
      reviewedAt: optionalNumber,
      lastNotifiedAt: optionalNumber,
      expiresAt: optionalNumber,
      revokedAt: optionalNumber,
      revokedBy: optionalId,
    })
      .index("by_email", ["email"])
      .index("by_status", ["status"]),

    // ── CRM / business development ──────────────────────────────────────────
    organisations: defineTable({
      ref: v.string(),
      name: v.string(),
      tradingName: optionalText,
      industry: optionalText,
      type: v.string(), // client | prospect | institution | partner | supplier | sponsor
      country: optionalText,
      county: optionalText,
      address: optionalText,
      website: optionalText,
      email: optionalText,
      phone: optionalText,
      primaryContactName: optionalText,
      ownerId: optionalId,
      accountStatus: v.string(), // active | prospect | dormant | archived
      classification: optionalText, // strategic | key | standard
      notes: optionalText,
      createdAt: v.number(),
      createdBy: optionalId,
    }).index("by_status", ["accountStatus"]),

    contacts: defineTable({
      name: v.string(),
      organisationId: v.optional(v.id("organisations")),
      jobTitle: optionalText,
      email: optionalText,
      phone: optionalText,
      preferredChannel: optionalText,
      category: optionalText,
      ownerId: optionalId,
      notes: optionalText,
      consentStatus: optionalText,
      createdAt: v.number(),
      createdBy: optionalId,
    }).index("by_org", ["organisationId"]),

    leads: defineTable({
      ref: v.string(),
      organisationName: v.string(),
      contactName: optionalText,
      email: optionalText,
      phone: optionalText,
      industry: optionalText,
      opportunityType: optionalText,
      description: optionalText,
      value: optionalNumber,
      currency: optionalText,
      source: optionalText,
      ownerId: optionalId,
      receivedAt: v.number(),
      priority: v.string(),
      qualification: v.string(),
      nextAction: optionalText,
      followUpAt: optionalNumber,
      status: v.string(), // open | converted | disqualified
      createdAt: v.number(),
      createdBy: optionalId,
    }).index("by_status", ["status"]),

    opportunities: defineTable({
      ref: v.string(),
      title: v.string(),
      organisationId: v.optional(v.id("organisations")),
      leadId: v.optional(v.id("leads")),
      stage: v.string(),
      value: v.number(),
      probability: v.number(),
      expectedCloseDate: optionalNumber,
      ownerId: optionalId,
      serviceCategory: optionalText,
      notes: optionalText,
      lostReason: optionalText,
      projectId: v.optional(v.id("projects")),
      createdAt: v.number(),
      updatedAt: v.number(),
      createdBy: optionalId,
    }).index("by_stage", ["stage"]),

    proposals: defineTable({
      ref: v.string(),
      title: v.string(),
      organisationId: v.optional(v.id("organisations")),
      opportunityId: v.optional(v.id("opportunities")),
      type: optionalText,
      scope: optionalText,
      deliverables: optionalText,
      price: optionalNumber,
      currency: optionalText,
      version: v.number(),
      status: v.string(), // draft | internal_review | approved | submitted | won | lost | superseded
      assumptions: optionalText,
      exclusions: optionalText,
      submittedAt: optionalNumber,
      decisionAt: optionalNumber,
      notes: optionalText,
      createdAt: v.number(),
      createdBy: optionalId,
    }).index("by_status", ["status"]),

    tenders: defineTable({
      title: v.string(),
      issuer: v.string(),
      reference: optionalText,
      publishedAt: optionalNumber,
      deadline: optionalNumber,
      eligibility: optionalText,
      mandatoryDocuments: optionalText,
      financialRequirements: optionalText,
      bidManagerId: optionalId,
      status: v.string(),
      outcome: optionalText,
      lessons: optionalText,
      createdAt: v.number(),
      createdBy: optionalId,
    }),

    // ── Projects, tasks, milestones ─────────────────────────────────────────
    projects: defineTable({
      code: v.string(),
      name: v.string(),
      organisationId: v.optional(v.id("organisations")),
      propertyId: v.optional(v.id("eventProperties")),
      category: optionalText,
      description: optionalText,
      objectives: optionalText,
      scope: optionalText,
      startDate: optionalNumber,
      endDate: optionalNumber,
      managerId: optionalId,
      teamIds: v.optional(v.array(v.string())),
      budget: optionalNumber,
      revenueTarget: optionalNumber,
      priority: v.string(),
      status: v.string(), // planning | active | on_hold | completed | cancelled
      departmentId: v.optional(v.id("departments")),
      health: v.string(), // on_track | at_risk | delayed | over_budget | blocked | completed
      healthReasons: v.optional(v.array(v.string())),
      currency: optionalText,
      createdAt: v.number(),
      updatedAt: v.number(),
      createdBy: optionalId,
    }).index("by_status", ["status"]),

    tasks: defineTable({
      title: v.string(),
      description: optionalText,
      projectId: v.optional(v.id("projects")),
      eventId: v.optional(v.id("events")),
      organisationId: v.optional(v.id("organisations")),
      relatedType: optionalText,
      relatedId: optionalText,
      assigneeId: optionalId,
      collaboratorIds: v.optional(v.array(v.string())),
      dueDate: optionalNumber,
      priority: v.string(),
      status: v.string(), // todo | in_progress | review | blocked | done
      dependencyIds: v.optional(v.array(v.string())),
      parentTaskId: optionalText,
      estimateHours: optionalNumber,
      loggedHours: optionalNumber,
      requiresApproval: v.optional(v.boolean()),
      recurrence: optionalText,
      createdAt: v.number(),
      createdBy: optionalId,
      completedAt: optionalNumber,
    })
      .index("by_project", ["projectId"])
      .index("by_event", ["eventId"])
      .index("by_status", ["status"]),

    milestones: defineTable({
      title: v.string(),
      projectId: v.optional(v.id("projects")),
      eventId: v.optional(v.id("events")),
      dueDate: v.number(),
      status: v.string(),
      completedAt: optionalNumber,
      notes: optionalText,
      createdAt: v.number(),
    })
      .index("by_project", ["projectId"])
      .index("by_event", ["eventId"]),

    timeEntries: defineTable({
      taskId: v.optional(v.id("tasks")),
      projectId: v.optional(v.id("projects")),
      userId: v.optional(v.string()),
      date: v.number(),
      hours: v.number(),
      note: optionalText,
      createdAt: v.number(),
    }).index("by_project", ["projectId"]),

    // ── Events and properties ───────────────────────────────────────────────
    events: defineTable({
      code: v.string(),
      title: v.string(),
      type: optionalText,
      projectId: v.optional(v.id("projects")),
      propertyId: v.optional(v.id("eventProperties")),
      editionId: v.optional(v.id("eventEditions")),
      organisationId: v.optional(v.id("organisations")),
      description: optionalText,
      theme: optionalText,
      objectives: optionalText,
      audience: optionalText,
      startDate: v.number(),
      endDate: v.number(),
      timezone: optionalText,
      venueId: v.optional(v.id("venues")),
      expectedAttendance: optionalNumber,
      budget: optionalNumber,
      managerId: optionalId,
      producerId: optionalId,
      departmentId: v.optional(v.id("departments")),
      status: v.string(),
      stage: v.string(),
      branding: optionalText,
      stakeholders: optionalText,
      riskLevel: v.string(),
      currency: optionalText,
      remindersEnabled: v.optional(v.boolean()),
      reminderOffsets: optionalText,
      createdAt: v.number(),
      updatedAt: v.number(),
      createdBy: optionalId,
    })
      .index("by_start", ["startDate"])
      .index("by_property", ["propertyId"]),

    eventProperties: defineTable({
      code: v.string(),
      name: v.string(),
      description: optionalText,
      category: optionalText,
      ownership: v.string(),
      ipOwner: optionalText,
      operatingEntity: optionalText,
      licensingStatus: optionalText,
      licenceHolder: optionalText,
      licenceStart: optionalNumber,
      licenceExpiry: optionalNumber,
      renewalConditions: optionalText,
      brandGuidelines: optionalText,
      commercialModel: optionalText,
      revenueStreams: v.optional(v.array(v.string())),
      managerId: optionalId,
      status: v.string(),
      createdAt: v.number(),
      createdBy: optionalId,
    }),

    eventEditions: defineTable({
      propertyId: v.id("eventProperties"),
      label: v.string(),
      year: v.number(),
      eventId: v.optional(v.id("events")),
      date: optionalNumber,
      venueId: v.optional(v.id("venues")),
      budget: optionalNumber,
      attendance: optionalNumber,
      revenue: optionalNumber,
      status: v.string(),
      notes: optionalText,
      createdAt: v.number(),
    }).index("by_property", ["propertyId"]),

    sessions: defineTable({
      eventId: v.id("events"),
      title: v.string(),
      format: optionalText,
      day: optionalNumber,
      startTime: v.string(),
      endTime: v.string(),
      room: optionalText,
      speakerIds: v.optional(v.array(v.string())),
      moderatorId: optionalText,
      description: optionalText,
      status: v.string(),
      track: optionalText,
      technicalRequirements: optionalText,
      createdAt: v.number(),
    }).index("by_event", ["eventId"]),

    runSheetEntries: defineTable({
      eventId: v.id("events"),
      sequence: v.number(),
      startTime: v.string(),
      endTime: v.string(),
      activity: v.string(),
      sessionId: v.optional(v.id("sessions")),
      owner: optionalText,
      location: optionalText,
      technicalCue: optionalText,
      lightingCue: optionalText,
      soundCue: optionalText,
      visualCue: optionalText,
      notes: optionalText,
      status: v.string(),
      version: v.number(),
      createdAt: v.number(),
      updatedAt: v.number(),
    }).index("by_event", ["eventId"]),

    speakers: defineTable({
      name: v.string(),
      organisation: optionalText,
      position: optionalText,
      bio: optionalText,
      email: optionalText,
      phone: optionalText,
      expertise: v.optional(v.array(v.string())),
      location: optionalText,
      topics: optionalText,
      fee: optionalNumber,
      travelRequirements: optionalText,
      accommodation: optionalText,
      consentStatus: optionalText,
      presentationStatus: optionalText,
      createdAt: v.number(),
      createdBy: optionalId,
    }),

    eventSpeakers: defineTable({
      eventId: v.id("events"),
      speakerId: v.id("speakers"),
      role: v.string(),
      status: v.string(),
      fee: optionalNumber,
      briefSentAt: optionalNumber,
      presentationStatus: optionalText,
      notes: optionalText,
      createdAt: v.number(),
    })
      .index("by_event", ["eventId"])
      .index("by_speaker", ["speakerId"]),

    // ── Finance, procurement, suppliers ─────────────────────────────────────
    budgets: defineTable({
      name: v.string(),
      projectId: v.optional(v.id("projects")),
      eventId: v.optional(v.id("events")),
      propertyId: v.optional(v.id("eventProperties")),
      status: v.string(),
      revision: v.number(),
      total: v.number(),
      currency: optionalText,
      approvedBy: optionalId,
      approvedAt: optionalNumber,
      notes: optionalText,
      createdAt: v.number(),
      createdBy: optionalId,
    })
      .index("by_project", ["projectId"])
      .index("by_event", ["eventId"]),

    budgetLines: defineTable({
      budgetId: v.id("budgets"),
      category: v.string(),
      description: optionalText,
      planned: v.number(),
      committed: v.number(),
      actual: v.number(),
      notes: optionalText,
    }).index("by_budget", ["budgetId"]),

    accounts: defineTable({
      code: v.string(),
      name: v.string(),
      type: v.string(),
      category: optionalText,
      active: v.boolean(),
    }),

    exchangeRates: defineTable({
      currency: v.string(),
      rate: v.number(),
      asOf: v.number(),
    }),

    invoices: defineTable({
      number: v.string(),
      organisationId: v.optional(v.id("organisations")),
      projectId: v.optional(v.id("projects")),
      eventId: v.optional(v.id("events")),
      propertyId: v.optional(v.id("eventProperties")),
      issueDate: v.number(),
      dueDate: v.number(),
      currency: v.string(),
      lineItems: v.array(
        v.object({
          description: v.string(),
          quantity: v.number(),
          unitPrice: v.number(),
        }),
      ),
      subtotal: v.number(),
      taxRate: v.number(),
      taxAmount: v.number(),
      total: v.number(),
      amountPaid: v.number(),
      status: v.string(),
      paymentTerms: optionalText,
      notes: optionalText,
      issueType: optionalText,
      createdBy: optionalId,
      approvedBy: optionalId,
      approvedAt: optionalNumber,
      createdAt: v.number(),
    })
      .index("by_status", ["status"])
      .index("by_org", ["organisationId"])
      .index("by_project", ["projectId"])
      .index("by_event", ["eventId"]),

    payments: defineTable({
      invoiceId: v.optional(v.id("invoices")),
      purchaseOrderId: v.optional(v.id("purchaseOrders")),
      direction: v.string(),
      amount: v.number(),
      currency: v.string(),
      date: v.number(),
      method: optionalText,
      reference: optionalText,
      confirmedBy: optionalId,
      notes: optionalText,
      status: v.string(),
      createdAt: v.number(),
    }).index("by_invoice", ["invoiceId"]),

    expenses: defineTable({
      ref: v.string(),
      date: v.number(),
      supplierId: v.optional(v.id("suppliers")),
      category: v.string(),
      projectId: v.optional(v.id("projects")),
      eventId: v.optional(v.id("events")),
      propertyId: v.optional(v.id("eventProperties")),
      description: v.string(),
      amount: v.number(),
      currency: v.string(),
      taxAmount: optionalNumber,
      paymentMethod: optionalText,
      receiptDocumentId: v.optional(v.id("documents")),
      submittedBy: optionalText,
      status: v.string(),
      approvedBy: optionalId,
      approvedAt: optionalNumber,
      notes: optionalText,
      createdAt: v.number(),
    })
      .index("by_status", ["status"])
      .index("by_project", ["projectId"]),

    procurementRequests: defineTable({
      ref: v.string(),
      department: optionalText,
      projectId: v.optional(v.id("projects")),
      eventId: v.optional(v.id("events")),
      description: v.string(),
      quantity: optionalNumber,
      estimatedCost: v.number(),
      budgetCategory: optionalText,
      requiredDate: optionalNumber,
      requesterId: optionalId,
      status: v.string(),
      quotes: v.optional(
        v.array(
          v.object({
            supplierId: v.string(),
            amount: v.number(),
            notes: v.optional(v.string()),
          }),
        ),
      ),
      selectedSupplierId: v.optional(v.id("suppliers")),
      purchaseOrderId: v.optional(v.id("purchaseOrders")),
      notes: optionalText,
      createdAt: v.number(),
      createdBy: optionalId,
    }).index("by_status", ["status"]),

    purchaseOrders: defineTable({
      ref: v.string(),
      supplierId: v.id("suppliers"),
      projectId: v.optional(v.id("projects")),
      eventId: v.optional(v.id("events")),
      requestId: v.optional(v.id("procurementRequests")),
      issueDate: v.number(),
      total: v.number(),
      currency: v.string(),
      status: v.string(),
      deliveryDate: optionalNumber,
      invoiceId: v.optional(v.id("invoices")),
      supplierResponse: optionalText,
      supplierResponseNote: optionalText,
      supplierRespondedAt: optionalNumber,
      supplierRespondedBy: optionalText,
      notes: optionalText,
      createdBy: optionalId,
      createdAt: v.number(),
    }).index("by_supplier", ["supplierId"]),

    suppliers: defineTable({
      name: v.string(),
      categories: v.array(v.string()),
      location: optionalText,
      contactName: optionalText,
      email: optionalText,
      phone: optionalText,
      rateCardNotes: optionalText,
      certifications: optionalText,
      complianceStatus: optionalText,
      rating: optionalNumber,
      paymentTerms: optionalText,
      notes: optionalText,
      status: v.string(),
      createdAt: v.number(),
      createdBy: optionalId,
    }),

    venues: defineTable({
      name: v.string(),
      location: optionalText,
      contactName: optionalText,
      email: optionalText,
      phone: optionalText,
      capacity: optionalNumber,
      rooms: v.optional(v.array(v.string())),
      accessibility: optionalText,
      avInfrastructure: optionalText,
      power: optionalText,
      internet: optionalText,
      parking: optionalText,
      catering: optionalText,
      accommodation: optionalText,
      security: optionalText,
      hireCost: optionalNumber,
      depositTerms: optionalText,
      restrictions: optionalText,
      siteVisitNotes: optionalText,
      status: optionalText,
      createdAt: v.number(),
      createdBy: optionalId,
    }),

    // ── Sponsors, partners, guests ──────────────────────────────────────────
    sponsors: defineTable({
      name: v.string(),
      organisationId: v.optional(v.id("organisations")),
      category: optionalText,
      contactName: optionalText,
      email: optionalText,
      phone: optionalText,
      ownerId: optionalId,
      stage: v.string(),
      notes: optionalText,
      createdAt: v.number(),
      createdBy: optionalId,
    }),

    sponsorshipPackages: defineTable({
      name: v.string(),
      tier: v.string(),
      price: v.number(),
      benefits: v.array(v.string()),
      propertyId: v.optional(v.id("eventProperties")),
      eventId: v.optional(v.id("events")),
      active: v.boolean(),
      createdAt: v.number(),
    }),

    sponsorships: defineTable({
      sponsorId: v.id("sponsors"),
      eventId: v.optional(v.id("events")),
      propertyId: v.optional(v.id("eventProperties")),
      packageId: v.optional(v.id("sponsorshipPackages")),
      contributionType: v.string(),
      amount: v.number(),
      paidAmount: v.number(),
      status: v.string(),
      deliverables: v.optional(
        v.array(v.object({ benefit: v.string(), status: v.string() })),
      ),
      agreementDate: optionalNumber,
      notes: optionalText,
      createdAt: v.number(),
    })
      .index("by_event", ["eventId"])
      .index("by_sponsor", ["sponsorId"]),

    partners: defineTable({
      name: v.string(),
      organisationId: v.optional(v.id("organisations")),
      type: v.string(),
      relationshipOwnerId: optionalId,
      mouStatus: optionalText,
      obligations: optionalText,
      startDate: optionalNumber,
      renewalDate: optionalNumber,
      outcomes: optionalText,
      status: v.string(),
      notes: optionalText,
      createdAt: v.number(),
      createdBy: optionalId,
    }),

    ticketTiers: defineTable({
      eventId: v.id("events"),
      name: v.string(),
      category: v.string(),
      price: v.number(),
      quota: v.number(),
      sold: v.number(),
      earlyBirdPrice: optionalNumber,
      notes: optionalText,
      createdAt: v.number(),
    }).index("by_event", ["eventId"]),

    registrations: defineTable({
      ref: v.string(),
      eventId: v.id("events"),
      guestName: v.string(),
      email: optionalText,
      phone: optionalText,
      organisation: optionalText,
      ticketTierId: v.optional(v.id("ticketTiers")),
      ticketCategory: optionalText,
      status: v.string(),
      paymentStatus: v.string(),
      checkInAt: optionalNumber,
      dietary: optionalText,
      accessibility: optionalText,
      customAnswers: optionalText,
      createdAt: v.number(),
      approvedBy: optionalId,
    }).index("by_event", ["eventId"]),

    // ── Marketing, people, assets ───────────────────────────────────────────
    campaigns: defineTable({
      name: v.string(),
      objective: optionalText,
      channel: optionalText,
      startDate: optionalNumber,
      endDate: optionalNumber,
      budget: optionalNumber,
      spend: optionalNumber,
      reach: optionalNumber,
      engagement: optionalNumber,
      conversions: optionalNumber,
      status: v.string(),
      eventId: v.optional(v.id("events")),
      createdAt: v.number(),
    }),

    marketingContent: defineTable({
      title: v.string(),
      channel: v.string(),
      campaignId: v.optional(v.id("campaigns")),
      format: optionalText,
      draft: optionalText,
      creatorId: optionalId,
      reviewerId: optionalId,
      approvalStatus: v.string(),
      publishAt: optionalNumber,
      link: optionalText,
      reach: optionalNumber,
      engagement: optionalNumber,
      clicks: optionalNumber,
      registrations: optionalNumber,
      createdAt: v.number(),
    }).index("by_status", ["approvalStatus"]),

    people: defineTable({
      name: v.string(),
      email: optionalText,
      phone: optionalText,
      type: v.string(),
      roleTitle: optionalText,
      department: optionalText,
      startDate: optionalNumber,
      endDate: optionalNumber,
      rate: optionalNumber,
      skills: v.optional(v.array(v.string())),
      availability: optionalText,
      emergencyContact: optionalText,
      managerId: optionalId,
      userId: optionalId,
      status: v.string(),
      notes: optionalText,
      createdAt: v.number(),
      createdBy: optionalId,
    }),

    timesheets: defineTable({
      personId: v.id("people"),
      projectId: v.optional(v.id("projects")),
      weekStarting: v.number(),
      hours: v.number(),
      status: v.string(),
      notes: optionalText,
      createdAt: v.number(),
    }).index("by_person", ["personId"]),

    assets: defineTable({
      ref: v.string(),
      name: v.string(),
      category: v.string(),
      serial: optionalText,
      purchaseDate: optionalNumber,
      purchaseCost: optionalNumber,
      condition: optionalText,
      location: optionalText,
      assignedTo: optionalText,
      maintenanceSchedule: optionalText,
      warrantyUntil: optionalNumber,
      insurance: optionalText,
      availability: v.string(),
      notes: optionalText,
      createdAt: v.number(),
      createdBy: optionalId,
    }),

    // ── Governance ──────────────────────────────────────────────────────────
    contracts: defineTable({
      ref: v.string(),
      title: v.string(),
      type: v.string(),
      parties: v.array(v.string()),
      projectId: v.optional(v.id("projects")),
      eventId: v.optional(v.id("events")),
      effectiveDate: optionalNumber,
      expiryDate: optionalNumber,
      value: optionalNumber,
      currency: optionalText,
      renewalTerms: optionalText,
      approvalStatus: v.string(),
      signatureStatus: v.string(),
      ownerId: optionalId,
      confidentiality: v.string(),
      documentId: v.optional(v.id("documents")),
      notes: optionalText,
      status: v.string(),
      createdAt: v.number(),
      createdBy: optionalId,
    }).index("by_status", ["status"]),

    risks: defineTable({
      ref: v.string(),
      title: v.string(),
      description: optionalText,
      category: optionalText,
      projectId: v.optional(v.id("projects")),
      eventId: v.optional(v.id("events")),
      likelihood: v.number(),
      impact: v.number(),
      score: v.number(),
      controls: optionalText,
      mitigation: optionalText,
      ownerId: optionalId,
      dueDate: optionalNumber,
      residualScore: optionalNumber,
      status: v.string(),
      createdAt: v.number(),
      createdBy: optionalId,
    }),

    incidents: defineTable({
      occurredAt: v.number(),
      location: optionalText,
      projectId: v.optional(v.id("projects")),
      eventId: v.optional(v.id("events")),
      type: v.string(),
      description: v.string(),
      personsInvolved: optionalText,
      immediateResponse: optionalText,
      severity: v.string(),
      officerId: optionalId,
      evidence: optionalText,
      correctiveActions: optionalText,
      status: v.string(),
      createdAt: v.number(),
      createdBy: optionalId,
    }),

    complianceItems: defineTable({
      title: v.string(),
      category: v.string(),
      dueDate: v.number(),
      ownerId: optionalId,
      status: v.string(),
      notes: optionalText,
      recurrent: v.optional(v.boolean()),
      createdAt: v.number(),
    }).index("by_due", ["dueDate"]),

    indicators: defineTable({
      name: v.string(),
      projectId: v.optional(v.id("projects")),
      level: v.string(),
      baseline: optionalNumber,
      target: optionalNumber,
      current: optionalNumber,
      unit: optionalText,
      dataSource: optionalText,
      frequency: optionalText,
      ownerId: optionalId,
      notes: optionalText,
      createdAt: v.number(),
    }),

    evaluations: defineTable({
      title: v.string(),
      type: v.string(),
      projectId: v.optional(v.id("projects")),
      eventId: v.optional(v.id("events")),
      status: v.string(),
      responses: optionalNumber,
      averageScore: optionalNumber,
      dueDate: optionalNumber,
      notes: optionalText,
      createdAt: v.number(),
    }),

    documents: defineTable({
      name: v.string(),
      category: v.string(),
      folder: optionalText,
      tags: v.optional(v.array(v.string())),
      storageId: v.optional(v.id("_storage")),
      externalUrl: optionalText,
      mimeType: optionalText,
      size: optionalNumber,
      ownerId: optionalId,
      approvalStatus: v.string(),
      reviewDate: optionalNumber,
      expiryDate: optionalNumber,
      version: v.number(),
      confidential: v.boolean(),
      notes: optionalText,
      createdAt: v.number(),
      createdBy: optionalId,
    }).index("by_category", ["category"]),

    documentVersions: defineTable({
      documentId: v.id("documents"),
      version: v.number(),
      storageId: v.optional(v.id("_storage")),
      notes: optionalText,
      createdAt: v.number(),
      createdBy: optionalId,
    }).index("by_document", ["documentId"]),

    sops: defineTable({
      ref: v.string(),
      title: v.string(),
      department: v.string(),
      purpose: optionalText,
      scope: optionalText,
      ownerId: optionalId,
      approverId: optionalId,
      version: v.number(),
      effectiveDate: optionalNumber,
      reviewDate: optionalNumber,
      procedure: optionalText,
      relatedForms: optionalText,
      status: v.string(),
      changeHistory: optionalText,
      createdAt: v.number(),
    }),

    // ── Studio: editable public and internal content ─────────────────────────
    studioPages: defineTable({
      title: v.string(),
      slug: v.string(),
      kind: v.string(), // landing | public | internal
      status: v.string(), // draft | published | archived
      seoTitle: optionalText,
      seoDescription: optionalText,
      showInNav: v.boolean(),
      showInFooter: v.boolean(),
      visibility: v.string(), // public | signed_in
      roles: v.array(v.string()),
      sections: v.array(v.any()),
      version: v.number(),
      publishedVersion: optionalNumber,
      updatedAt: v.number(),
      createdAt: v.number(),
      updatedBy: optionalId,
      publishedAt: optionalNumber,
    })
      .index("by_slug", ["slug"])
      .index("by_kind", ["kind"])
      .index("by_status", ["status"]),

    studioPageVersions: defineTable({
      pageId: v.id("studioPages"),
      version: v.number(),
      snapshot: v.any(),
      createdAt: v.number(),
      createdBy: optionalId,
    })
      .index("by_page", ["pageId"])
      .index("by_page_version", ["pageId", "version"]),

    // Each row is a version. The newest row for a slot is the current asset,
    // which keeps rollback simple and never rewrites the uploaded file.
    studioAssets: defineTable({
      slot: v.string(),
      label: v.string(),
      storageId: v.id("_storage"),
      alt: optionalText,
      mimeType: optionalText,
      size: optionalNumber,
      createdAt: v.number(),
      createdBy: optionalId,
    }).index("by_slot", ["slot"]),

    studioChanges: defineTable({
      action: v.string(),
      entity: v.string(),
      entityId: optionalText,
      summary: v.string(),
      before: optionalText,
      after: optionalText,
      actorId: optionalId,
      actorName: optionalText,
      createdAt: v.number(),
    })
      .index("by_entity", ["entity"])
      .index("by_created", ["createdAt"]),

    // General Studio media (page images, downloadable files), separate from the
    // restricted brand slots so a page image never replaces a logo.
    studioMedia: defineTable({
      label: v.string(),
      storageId: v.id("_storage"),
      alt: optionalText,
      mimeType: optionalText,
      size: optionalNumber,
      createdAt: v.number(),
      createdBy: optionalId,
    }).index("by_created", ["createdAt"]),

    // ── Event-day people and reminders ───────────────────────────────────────
    volunteerShifts: defineTable({
      eventId: v.id("events"),
      title: v.string(),
      start: v.number(),
      end: v.number(),
      location: optionalText,
      capacity: optionalNumber,
      notes: optionalText,
      status: v.string(),
      createdAt: v.number(),
      createdBy: optionalId,
    }).index("by_event", ["eventId"]),

    volunteerSignups: defineTable({
      shiftId: v.id("volunteerShifts"),
      userId: v.optional(v.id("users")),
      name: v.string(),
      email: optionalText,
      phone: optionalText,
      status: v.string(),
      checkedInAt: optionalNumber,
      checkedOutAt: optionalNumber,
      hours: optionalNumber,
      certificateSentAt: optionalNumber,
      notes: optionalText,
      createdAt: v.number(),
    })
      .index("by_shift", ["shiftId"])
      .index("by_user", ["userId"])
      .index("by_email", ["email"]),

    eventReminderLog: defineTable({
      eventId: v.id("events"),
      offsetHours: v.number(),
      sentAt: v.number(),
      recipients: v.number(),
      createdAt: v.number(),
    }).index("by_event", ["eventId"]),

    calendarFeedTokens: defineTable({
      userId: v.id("users"),
      token: v.string(),
      createdAt: v.number(),
      revokedAt: optionalNumber,
    })
      .index("by_token", ["token"])
      .index("by_user", ["userId"]),

    onboardingItems: defineTable({
      userId: v.id("users"),
      key: v.string(),
      label: v.string(),
      status: v.string(), // todo | done
      kind: v.optional(v.string()), // onboarding | offboarding
      href: v.optional(v.string()),
      dueAt: optionalNumber,
      completedAt: optionalNumber,
      createdAt: v.number(),
    })
      .index("by_user", ["userId"])
      .index("by_user_key", ["userId", "key"]),

    cmsEntries: defineTable({
      title: v.string(),
      type: v.string(),
      slug: v.string(),
      summary: optionalText,
      body: optionalText,
      status: v.string(),
      seoTitle: optionalText,
      seoDescription: optionalText,
      linkedProjectId: v.optional(v.id("projects")),
      linkedPropertyId: v.optional(v.id("eventProperties")),
      departmentId: v.optional(v.id("departments")),
      publishedAt: optionalNumber,
      updatedAt: v.number(),
      authorId: optionalId,
    })
      .index("by_status", ["status"])
      .index("by_department", ["departmentId"]),

    meetings: defineTable({
      title: v.string(),
      date: v.number(),
      projectId: v.optional(v.id("projects")),
      eventId: v.optional(v.id("events")),
      organisationId: v.optional(v.id("organisations")),
      attendees: v.optional(v.array(v.string())),
      agenda: optionalText,
      minutes: optionalText,
      decisions: optionalText,
      createdAt: v.number(),
      createdBy: optionalId,
    }),

    // ── Departments and their operating systems ──────────────────────────────
    departments: defineTable({
      name: v.string(),
      code: v.string(),
      description: optionalText,
      mandate: optionalText,
      status: v.string(), // active | archived
      color: optionalText,
      position: v.number(),
      createdAt: v.number(),
      updatedAt: v.number(),
      createdBy: optionalId,
    })
      .index("by_code", ["code"])
      .index("by_status", ["status"]),

    departmentSystems: defineTable({
      departmentId: v.id("departments"),
      name: v.string(),
      code: v.string(),
      description: optionalText,
      category: optionalText,
      status: v.string(), // active | planned | archived
      criticality: v.string(), // low | medium | high | critical
      linkedModule: optionalText,
      url: optionalText,
      ownerId: optionalId,
      position: v.number(),
      createdAt: v.number(),
      updatedAt: v.number(),
      createdBy: optionalId,
    })
      .index("by_department", ["departmentId"])
      .index("by_status", ["status"]),

    // ── System ──────────────────────────────────────────────────────────────
    comments: defineTable({
      recordType: v.string(),
      recordId: v.string(),
      body: v.string(),
      authorId: v.optional(v.id("users")),
      authorName: optionalText,
      createdAt: v.number(),
    }).index("by_record", ["recordType", "recordId"]),

    activities: defineTable({
      recordType: v.string(),
      recordId: v.string(),
      type: v.string(),
      summary: v.string(),
      actorId: v.optional(v.id("users")),
      actorName: optionalText,
      metadata: optionalText,
      createdAt: v.number(),
    }).index("by_record", ["recordType", "recordId"]),

    notifications: defineTable({
      userId: v.optional(v.id("users")),
      audienceRole: optionalText,
      type: v.string(),
      title: v.string(),
      body: optionalText,
      link: optionalText,
      priority: v.string(),
      readAt: optionalNumber,
      createdAt: v.number(),
    }).index("by_user", ["userId"]),

    notificationReads: defineTable({
      notificationId: v.id("notifications"),
      userId: v.id("users"),
      readAt: v.number(),
    })
      .index("by_user", ["userId"])
      .index("by_notification_user", ["notificationId", "userId"]),

    approvals: defineTable({
      recordType: v.string(),
      recordId: v.string(),
      title: v.string(),
      requestedBy: optionalId,
      assignedTo: optionalId,
      amount: optionalNumber,
      status: v.string(),
      decidedBy: optionalId,
      decidedAt: optionalNumber,
      reason: optionalText,
      createdAt: v.number(),
      dueDate: optionalNumber,
      policyId: v.optional(v.id("approvalPolicies")),
      policyName: optionalText,
      currentStep: v.optional(v.number()),
      steps: v.optional(
        v.array(
          v.object({
            order: v.number(),
            label: v.string(),
            approverRole: optionalText,
            approverId: v.optional(v.string()),
            slaHours: v.number(),
            status: v.string(),
            decidedBy: v.optional(v.string()),
            decidedAt: optionalNumber,
            reason: optionalText,
          }),
        ),
      ),
      completedAt: optionalNumber,
      lastEscalatedAt: optionalNumber,
    })
      .index("by_status", ["status"])
      .index("by_record", ["recordType", "recordId"]),

    approvalPolicies: defineTable({
      name: v.string(),
      recordType: v.string(),
      description: optionalText,
      minAmount: optionalNumber,
      maxAmount: optionalNumber,
      department: optionalText,
      steps: v.array(
        v.object({
          label: v.string(),
          approverRole: optionalText,
          approverId: v.optional(v.string()),
          slaHours: v.number(),
        }),
      ),
      active: v.boolean(),
      priority: v.number(),
      createdAt: v.number(),
      updatedAt: v.number(),
      createdBy: optionalId,
    }).index("by_active", ["active"]),

    approvalDecisions: defineTable({
      approvalId: v.id("approvals"),
      stepOrder: v.number(),
      stepLabel: v.string(),
      decision: v.string(),
      decidedBy: v.id("users"),
      decidedByName: optionalText,
      onBehalfOf: v.optional(v.string()),
      reason: optionalText,
      createdAt: v.number(),
    }).index("by_approval", ["approvalId"]),

    accessDelegations: defineTable({
      delegatorId: v.id("users"),
      delegateId: v.id("users"),
      scope: v.string(),
      reason: optionalText,
      startsAt: v.number(),
      endsAt: v.number(),
      status: v.string(),
      createdAt: v.number(),
      createdBy: optionalId,
    })
      .index("by_delegator", ["delegatorId"])
      .index("by_delegate", ["delegateId"])
      .index("by_status", ["status"]),

    temporaryAccessGrants: defineTable({
      userId: v.id("users"),
      scope: v.string(),
      targetId: v.optional(v.string()),
      module: v.optional(v.string()),
      recordType: v.optional(v.string()),
      recordId: v.optional(v.string()),
      reason: optionalText,
      startsAt: v.number(),
      endsAt: v.number(),
      status: v.string(),
      createdAt: v.number(),
      createdBy: optionalId,
    })
      .index("by_user", ["userId"])
      .index("by_status", ["status"]),

    accessReviewRuns: defineTable({
      title: v.string(),
      status: v.string(),
      dueAt: v.number(),
      createdAt: v.number(),
      createdBy: optionalId,
      completedAt: optionalNumber,
      notes: optionalText,
    }).index("by_status", ["status"]),

    accessReviewItems: defineTable({
      runId: v.id("accessReviewRuns"),
      userId: v.id("users"),
      userName: optionalText,
      role: v.string(),
      departmentId: v.optional(v.string()),
      departmentName: optionalText,
      accessScope: v.string(),
      decision: v.string(),
      reviewedBy: optionalId,
      reviewedAt: optionalNumber,
      notes: optionalText,
    })
      .index("by_run", ["runId"])
      .index("by_user", ["userId"]),

    mfaFactors: defineTable({
      userId: v.id("users"),
      secret: v.string(),
      confirmedAt: optionalNumber,
      createdAt: v.number(),
      lastUsedAt: optionalNumber,
      lastCounter: optionalNumber,
    }).index("by_user", ["userId"]),

    mfaSessions: defineTable({
      userId: v.id("users"),
      token: v.string(),
      expiresAt: v.number(),
      createdAt: v.number(),
    })
      .index("by_user", ["userId"])
      .index("by_token", ["token"]),

    communicationTemplates: defineTable({
      name: v.string(),
      key: v.string(),
      channel: v.string(),
      subject: optionalText,
      body: v.string(),
      active: v.boolean(),
      createdAt: v.number(),
      updatedAt: v.number(),
      createdBy: optionalId,
    }).index("by_key", ["key"]),

    communicationPreferences: defineTable({
      userId: v.id("users"),
      email: v.boolean(),
      sms: v.boolean(),
      whatsapp: v.boolean(),
      highPriorityOnly: v.boolean(),
      inApp: v.optional(v.boolean()),
      dailyDigest: v.optional(v.boolean()),
      updatedAt: v.number(),
    }).index("by_user", ["userId"]),

    outboxMessages: defineTable({
      channel: v.string(),
      to: optionalText,
      subject: optionalText,
      body: v.string(),
      status: v.string(),
      provider: optionalText,
      providerMessageId: optionalText,
      error: optionalText,
      userId: optionalId,
      notificationId: v.optional(v.id("notifications")),
      templateKey: optionalText,
      attempts: v.number(),
      sentAt: optionalNumber,
      createdAt: v.number(),
      createdBy: optionalId,
    })
      .index("by_status", ["status"])
      .index("by_user", ["userId"]),

    documentTemplates: defineTable({
      name: v.string(),
      kind: v.string(),
      description: optionalText,
      subject: v.string(),
      body: v.string(),
      version: v.number(),
      active: v.boolean(),
      createdAt: v.number(),
      updatedAt: v.number(),
      createdBy: optionalId,
    }).index("by_kind", ["kind"]),

    generatedDocuments: defineTable({
      templateId: v.id("documentTemplates"),
      name: v.string(),
      recordType: optionalText,
      recordId: optionalText,
      storageId: v.id("_storage"),
      version: v.number(),
      generatedBy: optionalId,
      createdAt: v.number(),
    })
      .index("by_template", ["templateId"])
      .index("by_record", ["recordType", "recordId"]),

    signatureRequests: defineTable({
      documentId: v.id("generatedDocuments"),
      title: v.string(),
      signerName: v.string(),
      signerEmail: v.string(),
      token: v.string(),
      status: v.string(),
      expiresAt: v.number(),
      sentAt: optionalNumber,
      viewedAt: optionalNumber,
      signedAt: optionalNumber,
      declinedAt: optionalNumber,
      signatureName: optionalText,
      signatureStatement: optionalText,
      signerIp: optionalText,
      signerAgent: optionalText,
      evidenceHash: optionalText,
      createdBy: optionalId,
      createdAt: v.number(),
    })
      .index("by_token", ["token"])
      .index("by_document", ["documentId"])
      .index("by_status", ["status"]),

    portalLinks: defineTable({
      token: v.string(),
      kind: v.string(), // client | supplier
      label: v.string(),
      audienceName: optionalText,
      audienceEmail: optionalText,
      organisationId: v.optional(v.id("organisations")),
      projectId: v.optional(v.id("projects")),
      eventId: v.optional(v.id("events")),
      supplierId: v.optional(v.id("suppliers")),
      sections: v.array(v.string()),
      status: v.string(), // active | revoked
      expiresAt: v.number(),
      viewCount: v.number(),
      lastViewedAt: optionalNumber,
      createdBy: optionalId,
      createdAt: v.number(),
      revokedAt: optionalNumber,
      revokedBy: optionalId,
    })
      .index("by_token", ["token"])
      .index("by_status", ["status"])
      .index("by_org", ["organisationId"])
      .index("by_project", ["projectId"])
      .index("by_supplier", ["supplierId"]),

    portalMessages: defineTable({
      linkId: v.id("portalLinks"),
      authorType: v.string(), // internal | external
      authorName: v.string(),
      body: v.string(),
      createdAt: v.number(),
    }).index("by_link", ["linkId"]),

    portalAccessLogs: defineTable({
      linkId: v.id("portalLinks"),
      action: v.string(),
      detail: optionalText,
      createdAt: v.number(),
    }).index("by_link", ["linkId"]),

    scenarios: defineTable({
      name: v.string(),
      description: optionalText,
      revenueChangePct: v.number(),
      costChangePct: v.number(),
      delayWeeks: v.number(),
      hiringCount: v.number(),
      createdBy: optionalId,
      createdAt: v.number(),
      updatedAt: v.number(),
    }),

    recordVersions: defineTable({
      entity: v.string(),
      recordId: v.string(),
      version: v.number(),
      changeType: v.string(),
      snapshot: v.string(),
      changedBy: optionalId,
      changedByName: optionalText,
      createdAt: v.number(),
    }).index("by_record", ["entity", "recordId"]),

    recordTrash: defineTable({
      entity: v.string(),
      recordId: v.string(),
      label: v.string(),
      snapshot: v.string(),
      reason: optionalText,
      deletedBy: optionalId,
      deletedByName: optionalText,
      deletedAt: v.number(),
      restoredAt: optionalNumber,
      restoredBy: optionalId,
    }).index("by_record", ["entity", "recordId"]),

    dataQualityIssues: defineTable({
      entity: v.string(),
      issueType: v.string(),
      key: v.string(),
      recordIds: v.array(v.string()),
      label: v.string(),
      detail: optionalText,
      status: v.string(),
      detectedAt: v.number(),
      resolvedBy: optionalId,
      resolvedAt: optionalNumber,
    }).index("by_status", ["status"]),

    auditLogs: defineTable({
      actorId: v.optional(v.id("users")),
      actorName: optionalText,
      action: v.string(),
      entity: v.string(),
      entityId: optionalText,
      summary: v.string(),
      createdAt: v.number(),
    }).index("by_entity", ["entity"]),

    automationRules: defineTable({
      name: v.string(),
      trigger: v.string(),
      condition: optionalText,
      action: v.string(),
      channel: optionalText,
      enabled: v.boolean(),
      lastRunAt: optionalNumber,
      runCount: v.number(),
      createdBy: optionalId,
      createdAt: v.number(),
    }),

    automationExecutions: defineTable({
      ruleId: v.id("automationRules"),
      ruleName: v.string(),
      result: v.string(),
      message: optionalText,
      dedupeKey: optionalText,
      createdAt: v.number(),
    }).index("by_rule", ["ruleId"]),

    errorLogs: defineTable({
      message: v.string(),
      stack: optionalText,
      source: v.string(),
      href: optionalText,
      userId: optionalId,
      userAgent: optionalText,
      severity: v.string(),
      status: v.string(), // open | resolved | ignored
      resolvedAt: optionalNumber,
      resolvedBy: optionalId,
      createdAt: v.number(),
    })
      .index("by_status", ["status"])
      .index("by_created", ["createdAt"]),

    rateLimits: defineTable({
      key: v.string(),
      windowStart: v.number(),
      count: v.number(),
      updatedAt: v.number(),
    }).index("by_key_window", ["key", "windowStart"]),

    backupSnapshots: defineTable({
      label: v.string(),
      storageId: v.id("_storage"),
      sizeBytes: v.number(),
      tableCounts: v.array(
        v.object({
          table: v.string(),
          count: v.number(),
        }),
      ),
      truncatedTables: v.array(v.string()),
      status: v.string(), // created | verified | failed
      error: optionalText,
      verifiedAt: optionalNumber,
      verifiedBy: optionalId,
      createdBy: optionalId,
      createdAt: v.number(),
    }).index("by_created", ["createdAt"]),

    settings: defineTable({
      key: v.string(),
      value: v.any(),
      updatedAt: v.number(),
    }).index("by_key", ["key"]),

    commSendLog: defineTable({
      channel: v.string(),
      status: v.string(),
      message: optionalText,
      createdAt: v.number(),
    }),

    // ── Connection with the Knowledge Hub and the website (see tgc.ts) ─────────
    tgcSettings: defineTable({
      key: v.string(),
      secret: v.optional(v.string()),
      peers: v.array(v.object({ name: v.string(), url: v.string(), connectedAt: v.optional(v.number()), lastSeenAt: v.optional(v.number()) })),
    }).index("by_key", ["key"]),
    tgcOutbox: defineTable({
      msgId: v.string(),
      to: v.string(),
      type: v.string(),
      payload: v.any(),
      status: v.union(v.literal("pending"), v.literal("sent"), v.literal("failed")),
      attempts: v.number(),
      nextAt: v.number(),
      lastError: v.optional(v.string()),
      createdAt: v.number(),
      sentAt: v.optional(v.number()),
    }).index("by_status_next", ["status", "nextAt"]),
    tgcInbox: defineTable({
      msgId: v.string(),
      from: v.string(),
      type: v.string(),
      receivedAt: v.number(),
      status: v.union(v.literal("done"), v.literal("failed")),
      error: v.optional(v.string()),
    }).index("by_msg", ["msgId"]),

    // Personal and team calendar entries, with who may see them (lib/calendar.ts).
    calendarEntries: defineTable({
      title: v.string(),
      notes: optionalText,
      start: v.number(),
      end: optionalNumber,
      allDay: v.boolean(),
      ownerId: v.optional(v.id("users")),
      ownerEmail: v.string(),
      ownerName: v.string(),
      audience: v.union(v.literal("private"), v.literal("founder"), v.literal("leadership"), v.literal("department"), v.literal("everyone")),
      department: optionalText,
      assigneeEmails: v.array(v.string()),
      kind: optionalText,
      done: v.optional(v.boolean()),
      createdAt: v.number(),
    })
      .index("by_start", ["start"])
      .index("by_owner", ["ownerEmail"]),

    // Documents published in the Knowledge Hub, for department pages.
    hubDocuments: defineTable({
      ref: v.string(),
      title: v.string(),
      department: optionalText,
      category: optionalText,
      version: optionalText,
      requiresAck: v.boolean(),
      url: v.string(),
      publishedAt: v.number(),
    }).index("by_ref", ["ref"]),
  },
  {
    schemaValidation: false,
  },
);

export default schema;
