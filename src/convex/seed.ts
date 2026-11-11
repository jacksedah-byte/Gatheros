import type { MutationCtx } from "./_generated/server";
import { logAudit } from "./lib/audit";
import { STARTER_DEPARTMENTS } from "./lib/departments";

const DAY = 86_400_000;

/**
 * The workspace is a development/demonstration environment. Every figure in the
 * demo dataset is stored as a normal record and is labelled as demonstration
 * data in the interface. Nothing here is presented as a real company figure.
 */
export async function maybeSeedDemo(ctx: MutationCtx, userId: string) {
  const mode = await ctx.db
    .query("settings")
    .withIndex("by_key", (q) => q.eq("key", "workspace_mode"))
    .first();
  // Clearing the demonstration workspace is a deliberate one-way switch to
  // live operations. It must not silently reseed on the next sign-in.
  if (mode?.value === "live") return false;
  const existing = await ctx.db
    .query("settings")
    .withIndex("by_key", (q) => q.eq("key", "demo_seed_version"))
    .first();
  if (existing) return false;
  if ((await ctx.db.query("organisations").collect()).length > 0) {
    await ctx.db.insert("settings", {
      key: "demo_seed_version",
      value: "existing-workspace",
      updatedAt: Date.now(),
    });
    return false;
  }

  const now = Date.now();
  const uid = userId as never;
  const at = (days: number) => now + days * DAY;
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const today = startOfDay.getTime();

  // ── Departments and their operating systems ─────────────────────────────
  const departmentIds: Record<string, string> = {};
  let departmentPosition = 0;
  for (const starter of STARTER_DEPARTMENTS) {
    departmentPosition += 1;
    const departmentId = await ctx.db.insert("departments", {
      name: starter.name,
      code: starter.code,
      description: starter.description,
      mandate: starter.mandate,
      status: "active",
      color: starter.color,
      position: departmentPosition,
      createdAt: at(-220),
      updatedAt: now,
      createdBy: uid,
    });
    departmentIds[starter.code] = departmentId as string;
    let systemPosition = 0;
    for (const system of starter.systems) {
      systemPosition += 1;
      await ctx.db.insert("departmentSystems", {
        departmentId,
        name: system.name,
        code: system.code,
        description: system.description,
        category: system.category,
        status: "active",
        criticality: system.criticality,
        linkedModule: system.linkedModule,
        position: systemPosition,
        createdAt: at(-220),
        updatedAt: now,
        createdBy: uid,
      });
    }
  }

  // ── Organisations & contacts ────────────────────────────────────────────
  const orgData = [
    {
      ref: "ORG-001",
      name: "Safaricom PLC",
      industry: "Telecommunications",
      type: "client",
      county: "Nairobi",
      website: "safaricom.co.ke",
      email: "partnerships@safaricom.co.ke",
      phone: "+254 722 000 000",
      classification: "strategic",
      accountStatus: "active",
    },
    {
      ref: "ORG-002",
      name: "East Africa Business Council",
      industry: "Business membership",
      type: "client",
      county: "Nairobi",
      website: "eabc.org",
      email: "programmes@eabc.org",
      phone: "+254 720 111 222",
      classification: "key",
      accountStatus: "active",
    },
    {
      ref: "ORG-003",
      name: "Acacia Foundation",
      industry: "Philanthropy",
      type: "client",
      county: "Nairobi",
      website: "acaciafoundation.org",
      email: "grants@acaciafoundation.org",
      classification: "key",
      accountStatus: "active",
    },
    {
      ref: "ORG-004",
      name: "Ministry of Tourism",
      industry: "Public sector",
      type: "prospect",
      county: "Nairobi",
      website: "tourism.go.ke",
      email: "info@tourism.go.ke",
      classification: "strategic",
      accountStatus: "prospect",
    },
    {
      ref: "ORG-005",
      name: "M-KOPA",
      industry: "Financial technology",
      type: "client",
      county: "Nairobi",
      website: "m-kopa.com",
      email: "brand@m-kopa.com",
      classification: "standard",
      accountStatus: "active",
    },
    {
      ref: "ORG-006",
      name: "Nairobi County Government",
      industry: "Public sector",
      type: "prospect",
      county: "Nairobi",
      website: "nairobi.go.ke",
      email: "events@nairobi.go.ke",
      classification: "strategic",
      accountStatus: "prospect",
    },
    {
      ref: "ORG-007",
      name: "Twiga Ventures",
      industry: "Venture capital",
      type: "sponsor",
      county: "Nairobi",
      website: "twigaventures.com",
      email: "hello@twigaventures.com",
      classification: "standard",
      accountStatus: "active",
    },
    {
      ref: "ORG-008",
      name: "British Council Kenya",
      industry: "Cultural relations",
      type: "partner",
      county: "Nairobi",
      website: "britishcouncil.co.ke",
      email: "nairobi@britishcouncil.org",
      classification: "key",
      accountStatus: "active",
    },
  ];
  const orgIds: Record<string, string> = {};
  for (const org of orgData) {
    const id = await ctx.db.insert("organisations", {
      ...org,
      country: "Kenya",
      notes: "Demonstration record — The Gathering & Co. operating workspace.",
      createdAt: at(-180),
      createdBy: uid,
    });
    orgIds[org.name] = id as string;
  }

  const contactData = [
    {
      name: "Wanjiku Kamau",
      org: "Safaricom PLC",
      jobTitle: "Head of Brand",
      email: "wanjiku.kamau@safaricom.co.ke",
      phone: "+254 722 145 900",
      category: "Decision maker",
    },
    {
      name: "Daniel Otieno",
      org: "East Africa Business Council",
      jobTitle: "Director of Programmes",
      email: "daniel.otieno@eabc.org",
      phone: "+254 720 882 114",
      category: "Programme lead",
    },
    {
      name: "Amina Hassan",
      org: "Acacia Foundation",
      jobTitle: "Grants Manager",
      email: "amina.hassan@acaciafoundation.org",
      phone: "+254 733 551 208",
      category: "Funder",
    },
    {
      name: "Peter Mwangi",
      org: "Ministry of Tourism",
      jobTitle: "Director, Marketing",
      email: "p.mwangi@tourism.go.ke",
      phone: "+254 711 400 340",
      category: "Public sector",
    },
    {
      name: "Grace Njeri",
      org: "M-KOPA",
      jobTitle: "Brand Experience Lead",
      email: "grace.njeri@m-kopa.com",
      phone: "+254 700 662 401",
      category: "Marketing",
    },
    {
      name: "Joseph Kariuki",
      org: "Nairobi County Government",
      jobTitle: "Chief Officer, Culture",
      email: "j.kariuki@nairobi.go.ke",
      phone: "+254 722 310 660",
      category: "Public sector",
    },
    {
      name: "Lydia Chebet",
      org: "Twiga Ventures",
      jobTitle: "Partner",
      email: "lydia@twigaventures.com",
      phone: "+254 734 880 115",
      category: "Sponsor",
    },
    {
      name: "Mark Achieng",
      org: "British Council Kenya",
      jobTitle: "Arts Programme Manager",
      email: "mark.achieng@britishcouncil.org",
      phone: "+254 721 900 512",
      category: "Partner",
    },
  ];
  for (const contact of contactData) {
    await ctx.db.insert("contacts", {
      name: contact.name,
      organisationId: orgIds[contact.org] as never,
      jobTitle: contact.jobTitle,
      email: contact.email,
      phone: contact.phone,
      preferredChannel: "email",
      category: contact.category,
      ownerId: uid,
      consentStatus: "Legitimate interest — business contact recorded",
      createdAt: at(-150),
      createdBy: uid,
    });
  }

  // ── Event properties & editions ─────────────────────────────────────────
  const propertyData = [
    {
      code: "PROP-001",
      name: "FuckUp Nights Nairobi",
      description:
        "A licensed global speaker series where founders share professional failure stories and lessons. Monthly editions with a live audience and digital distribution.",
      category: "Speaker series",
      ownership: "third_party_licensed",
      ipOwner: "FuckUp Nights Global",
      operatingEntity: "The Gathering & Co.",
      licensingStatus: "Active licence",
      licenceHolder: "The Gathering & Co.",
      licenceStart: at(-400),
      licenceExpiry: at(38),
      renewalConditions:
        "Annual renewal, brand compliance reporting and six editions per year.",
      brandGuidelines:
        "Global brand pack v4.2 — logo lock-ups, stage treatment and photography rules.",
      commercialModel: "Ticketing, sponsorship and venue partnership",
      revenueStreams: ["Ticketing", "Sponsorship", "Venue partnership"],
      status: "active",
    },
    {
      code: "PROP-002",
      name: "The Gathering Summit",
      description:
        "The Gathering & Co.'s flagship owned convening on Africa's creative economy — a two-day summit for founders, cultural institutions, brands and investors.",
      category: "Summit",
      ownership: "company_owned",
      ipOwner: "The Gathering & Co.",
      operatingEntity: "The Gathering & Co.",
      licensingStatus: "Not applicable",
      commercialModel:
        "Delegate passes, sponsorship and institutional partnership",
      revenueStreams: [
        "Delegate passes",
        "Sponsorship",
        "Partnership contributions",
      ],
      status: "active",
    },
    {
      code: "PROP-003",
      name: "The Long Table",
      description:
        "A founder-owned dinner format licensed to The Gathering & Co. for curated conversations in intimate settings.",
      category: "Dinner salon",
      ownership: "founder_owned_licensed",
      ipOwner: "Founder (licensed to The Gathering & Co.)",
      operatingEntity: "The Gathering & Co.",
      licensingStatus: "Licence executed",
      licenceHolder: "The Gathering & Co.",
      licenceStart: at(-210),
      licenceExpiry: at(150),
      renewalConditions: "Annual review of format and revenue share.",
      commercialModel: "Sponsorship and seat contributions",
      revenueStreams: ["Sponsorship", "Seat contributions"],
      status: "active",
    },
    {
      code: "PROP-004",
      name: "Nairobi Creative Exchange",
      description:
        "A co-owned convening between The Gathering & Co. and the British Council exploring collaboration across the East African creative sector.",
      category: "Institutional forum",
      ownership: "co_owned",
      ipOwner: "The Gathering & Co. and British Council Kenya",
      operatingEntity: "The Gathering & Co.",
      licensingStatus: "Co-ownership agreement",
      commercialModel: "Institutional funding and partnership",
      revenueStreams: ["Grant funding", "Partnership contributions"],
      status: "active",
    },
  ];
  const propIds: Record<string, string> = {};
  for (const property of propertyData) {
    const id = await ctx.db.insert("eventProperties", {
      ...property,
      managerId: uid,
      createdAt: at(-300),
      createdBy: uid,
    });
    propIds[property.name] = id as string;
  }

  const editions = [
    {
      property: "FuckUp Nights Nairobi",
      label: "Edition 01",
      year: 2025,
      date: at(-240),
      budget: 520_000,
      attendance: 148,
      revenue: 610_000,
      status: "closed",
    },
    {
      property: "FuckUp Nights Nairobi",
      label: "Edition 02",
      year: 2025,
      date: at(-160),
      budget: 610_000,
      attendance: 182,
      revenue: 795_000,
      status: "closed",
    },
    {
      property: "FuckUp Nights Nairobi",
      label: "Edition 03",
      year: 2026,
      date: at(-90),
      budget: 680_000,
      attendance: 196,
      revenue: 842_000,
      status: "closed",
    },
    {
      property: "FuckUp Nights Nairobi",
      label: "Edition 04",
      year: 2026,
      date: at(12),
      budget: 850_000,
      status: "planning",
    },
    {
      property: "The Gathering Summit",
      label: "2025 Edition",
      year: 2025,
      date: at(-320),
      budget: 8_400_000,
      attendance: 610,
      revenue: 11_800_000,
      status: "closed",
    },
    {
      property: "The Gathering Summit",
      label: "2026 Edition",
      year: 2026,
      date: at(75),
      budget: 12_500_000,
      status: "planning",
    },
    {
      property: "The Long Table",
      label: "Series 01",
      year: 2026,
      date: at(-30),
      budget: 390_000,
      attendance: 42,
      revenue: 510_000,
      status: "closed",
    },
    {
      property: "Nairobi Creative Exchange",
      label: "Pilot Forum",
      year: 2026,
      date: at(95),
      budget: 2_200_000,
      status: "planning",
    },
  ];
  for (const edition of editions) {
    await ctx.db.insert("eventEditions", {
      propertyId: propIds[edition.property] as never,
      label: edition.label,
      year: edition.year,
      date: edition.date,
      budget: edition.budget,
      attendance: edition.attendance,
      revenue: edition.revenue,
      status: edition.status,
      notes: "Demonstration edition record.",
      createdAt: at(-100),
    });
  }

  // ── Venues & suppliers ──────────────────────────────────────────────────
  const venueData = [
    {
      name: "The Alchemist, Westlands",
      location: "Westlands, Nairobi",
      capacity: 350,
      rooms: ["Main yard", "Studio", "Terrace"],
      hireCost: 280_000,
      accessibility: "Step-free access to main yard; accessible washrooms.",
      avInfrastructure:
        "House PA, two projection surfaces, basic stage lighting.",
      power: "63A three-phase available.",
      internet: "Fibre backup available.",
      parking: "60 bays plus street parking.",
      catering: "In-house bar; approved external caterers.",
      accommodation: "No accommodation.",
      security: "Manned gate and event security provider required.",
      restrictions: "Live music curfew 23:00.",
      siteVisitNotes:
        "Site visit completed. Load-in through service gate on Ring Road.",
    },
    {
      name: "KICC, Nairobi",
      location: "Uhuru Highway, Nairobi",
      capacity: 3_500,
      rooms: [
        "Plenary Hall",
        "Lenana Room",
        "Aberdare Room",
        "Exhibition Hall",
      ],
      hireCost: 1_150_000,
      accessibility: "Lifts, ramps and accessible facilities throughout.",
      avInfrastructure:
        "Full AV rig, simultaneous interpretation booths, LED wall.",
      power: "Full three-phase with generator backup.",
      internet: "Dedicated event fibre available.",
      parking: "1,200 bays.",
      catering: "Mandatory in-house catering.",
      accommodation: "No accommodation on site.",
      security: "Government security coordination required.",
      restrictions: "Booking requires deposit and security clearance.",
      siteVisitNotes: "Technical walkthrough completed with production team.",
    },
    {
      name: "Radisson Blu Upper Hill",
      location: "Upper Hill, Nairobi",
      capacity: 220,
      rooms: ["Ballroom", "Executive Boardroom", "Sky Lounge"],
      hireCost: 420_000,
      accessibility: "Full lift access and accessible rooms.",
      avInfrastructure: "Built-in AV, screen, lectern and wireless mics.",
      power: "Stable mains with hotel generator.",
      internet: "Hotel guest and event WiFi.",
      parking: "180 bays.",
      catering: "In-house catering and banqueting.",
      accommodation: "150 rooms on site.",
      security: "Hotel security and bag checks.",
      restrictions: "External AV requires hotel approval.",
      siteVisitNotes: "Ballroom holds 180 banquet rounds.",
    },
    {
      name: "Sarova Panafric",
      location: "Kenyatta Avenue, Nairobi",
      capacity: 160,
      rooms: ["Ridley Room", "Poolside", "Boardroom"],
      hireCost: 210_000,
      accessibility: "Ground-floor access with assistance.",
      avInfrastructure: "Screen and sound system included.",
      power: "Mains power with backup.",
      internet: "Event WiFi provided.",
      parking: "70 bays.",
      catering: "In-house catering.",
      accommodation: "Hotel rooms available.",
      security: "24-hour hotel security.",
      restrictions: "Poolside events end at 22:00.",
      siteVisitNotes: "Ridley Room suits roundtable of 40.",
    },
    {
      name: "Muthaiga Golf Club",
      location: "Muthaiga, Nairobi",
      capacity: 400,
      rooms: ["Clubhouse", "Terrace", "Function Room"],
      hireCost: 350_000,
      accessibility: "Partial accessibility; confirm with club.",
      avInfrastructure: "External AV required.",
      power: "Generator available.",
      internet: "Limited.",
      parking: "150 bays.",
      catering: "In-house catering mandatory.",
      accommodation: "No accommodation.",
      security: "Club security and guest list at gate.",
      restrictions: "Members' areas restricted during play.",
      siteVisitNotes: "Terrace suitable for evening reception.",
    },
  ];
  const venueIds: Record<string, string> = {};
  for (const venue of venueData) {
    const id = await ctx.db.insert("venues", {
      ...venue,
      contactName: "Venue events office",
      email: "events@venue.example",
      phone: "+254 700 000 000",
      depositTerms: "50% deposit on confirmation.",
      status: "approved",
      createdAt: at(-200),
      createdBy: uid,
    });
    venueIds[venue.name] = id as string;
  }

  const supplierData = [
    {
      name: "SoundCraft AV",
      categories: ["AV and technical production"],
      location: "Nairobi",
      contactName: "Brian Odhiambo",
      email: "bookings@soundcraft.example",
      phone: "+254 722 330 001",
      rating: 4.8,
      complianceStatus: "Compliant",
      certifications:
        "Sound engineering certification, public liability insurance",
    },
    {
      name: "Lumen Lighting",
      categories: ["Lighting"],
      location: "Nairobi",
      contactName: "Faith Wambui",
      email: "faith@lumen.example",
      phone: "+254 733 440 002",
      rating: 4.6,
      complianceStatus: "Compliant",
      certifications: "Electrical contractor certification",
    },
    {
      name: "StageWorks East Africa",
      categories: ["Staging", "Fabrication"],
      location: "Nairobi",
      contactName: "Kevin Mwale",
      email: "kevin@stageworks.example",
      phone: "+254 700 550 003",
      rating: 4.4,
      complianceStatus: "Compliant",
      certifications: "Structural certification for staging",
    },
    {
      name: "PrintPack Kenya",
      categories: ["Branding and printing"],
      location: "Nairobi",
      contactName: "Angela Njoroge",
      email: "orders@printpack.example",
      phone: "+254 711 660 004",
      rating: 4.3,
      complianceStatus: "Compliant",
      certifications: "",
    },
    {
      name: "Asante Catering",
      categories: ["Catering"],
      location: "Nairobi",
      contactName: "Susan Achieng",
      email: "events@asante.example",
      phone: "+254 722 770 005",
      rating: 4.7,
      complianceStatus: "Compliant",
      certifications: "Public health certificate",
    },
    {
      name: "Kilele Security",
      categories: ["Security"],
      location: "Nairobi",
      contactName: "Samuel Kiptoo",
      email: "ops@kilele.example",
      phone: "+254 733 880 006",
      rating: 4.5,
      complianceStatus: "Compliant",
      certifications: "Private security provider licence",
    },
    {
      name: "Frame & Field Studios",
      categories: ["Photography and videography"],
      location: "Nairobi",
      contactName: "Naomi Gitau",
      email: "studio@framefield.example",
      phone: "+254 700 990 007",
      rating: 4.9,
      complianceStatus: "Compliant",
      certifications: "Media accreditation",
    },
    {
      name: "Rift Logistics",
      categories: ["Transport and logistics"],
      location: "Nairobi",
      contactName: "David Kirui",
      email: "dispatch@riftlogistics.example",
      phone: "+254 711 100 008",
      rating: 4.1,
      complianceStatus: "Review due",
      certifications: "Fleet insurance",
    },
    {
      name: "Oasis Event Medical",
      categories: ["Medical response"],
      location: "Nairobi",
      contactName: "Dr. Ruth Mbeki",
      email: "response@oasis.example",
      phone: "+254 722 200 009",
      rating: 4.8,
      complianceStatus: "Compliant",
      certifications: "Emergency medical services licence",
    },
    {
      name: "Bloom Decor & Furniture",
      categories: ["Decor and furniture"],
      location: "Nairobi",
      contactName: "Irene Wairimu",
      email: "hire@bloomdecor.example",
      phone: "+254 733 300 010",
      rating: 4.2,
      complianceStatus: "Compliant",
      certifications: "",
    },
  ];
  const supplierIds: Record<string, string> = {};
  for (const supplier of supplierData) {
    const id = await ctx.db.insert("suppliers", {
      ...supplier,
      rateCardNotes:
        "Day rates available on request. Demonstration rate card not published.",
      paymentTerms: "50% on award, balance on delivery",
      status: "active",
      notes: "Demonstration supplier profile.",
      createdAt: at(-170),
      createdBy: uid,
    });
    supplierIds[supplier.name] = id as string;
  }

  // ── Projects ────────────────────────────────────────────────────────────
  const projectData = [
    {
      code: "PRJ-001",
      name: "The Gathering Summit 2026",
      org: "East Africa Business Council",
      property: "The Gathering Summit",
      category: "Company-owned event",
      budget: 9_800_000,
      revenueTarget: 14_000_000,
      priority: "high",
      status: "active",
      health: "at_risk",
      healthReasons: [
        "Two programme milestones are overdue.",
        "Committed supplier costs are 12% above the approved AV line.",
        "Lead sponsor agreement is still unsigned.",
      ],
      startDate: at(-120),
      endDate: at(75),
    },
    {
      code: "PRJ-002",
      name: "Safaricom Leadership Offsite",
      org: "Safaricom PLC",
      category: "Client event",
      budget: 3_100_000,
      revenueTarget: 4_600_000,
      priority: "high",
      status: "active",
      health: "on_track",
      healthReasons: [
        "Milestones on schedule.",
        "Budget commitment within approved tolerance.",
      ],
      startDate: at(-45),
      endDate: at(30),
    },
    {
      code: "PRJ-003",
      name: "FuckUp Nights Nairobi — Season 04",
      org: null,
      property: "FuckUp Nights Nairobi",
      category: "Licensed event property",
      budget: 800_000,
      revenueTarget: 1_150_000,
      priority: "medium",
      status: "active",
      health: "over_budget",
      healthReasons: [
        "Projected production cost is KES 96,000 above the approved budget.",
        "Venue bar minimum increased after confirmation.",
      ],
      startDate: at(-60),
      endDate: at(13),
    },
    {
      code: "PRJ-004",
      name: "Acacia Foundation Roundtable",
      org: "Acacia Foundation",
      category: "Client event",
      budget: 1_500_000,
      revenueTarget: 2_200_000,
      priority: "medium",
      status: "completed",
      health: "completed",
      healthReasons: [
        "Event delivered and final invoice settled.",
        "Closure report submitted.",
      ],
      startDate: at(-120),
      endDate: at(-12),
    },
    {
      code: "PRJ-005",
      name: "Creative Industries Expo 2025",
      org: "Nairobi County Government",
      category: "Client event",
      budget: 5_600_000,
      revenueTarget: 7_400_000,
      priority: "medium",
      status: "completed",
      health: "completed",
      healthReasons: [
        "Delivered on budget.",
        "Final report accepted by client.",
      ],
      startDate: at(-240),
      endDate: at(-55),
    },
    {
      code: "PRJ-006",
      name: "Ministry of Tourism Destination Brand Strategy",
      org: "Ministry of Tourism",
      category: "Consultancy",
      budget: 2_400_000,
      revenueTarget: 3_200_000,
      priority: "high",
      status: "planning",
      health: "delayed",
      healthReasons: [
        "Procurement approval has not been received.",
        "Start date pushed by three weeks pending contract execution.",
      ],
      startDate: at(-10),
      endDate: at(75),
    },
    {
      code: "PRJ-007",
      name: "GatherOS implementation & rollout",
      org: null,
      category: "Internal initiative",
      budget: 950_000,
      revenueTarget: 0,
      priority: "high",
      status: "active",
      health: "on_track",
      healthReasons: ["Foundation and core operations phases are live."],
      startDate: at(-35),
      endDate: at(120),
    },
  ];
  const projectIds: Record<string, string> = {};
  for (const project of projectData) {
    const id = await ctx.db.insert("projects", {
      code: project.code,
      name: project.name,
      organisationId: (project.org ? orgIds[project.org] : undefined) as never,
      propertyId: (project.property
        ? propIds[project.property]
        : undefined) as never,
      category: project.category,
      description: `Delivery engagement for ${project.name}.`,
      objectives: "Deliver to the agreed scope, budget and reporting standard.",
      scope: "See approved proposal and contract for detailed scope.",
      startDate: project.startDate,
      endDate: project.endDate,
      managerId: uid,
      teamIds: [userId],
      budget: project.budget,
      revenueTarget: project.revenueTarget,
      priority: project.priority,
      status: project.status,
      health: project.health,
      healthReasons: project.healthReasons,
      currency: "KES",
      createdAt: project.startDate,
      updatedAt: now,
      createdBy: uid,
    });
    projectIds[project.code] = id as string;
  }

  // ── Events ──────────────────────────────────────────────────────────────
  const eventData = [
    {
      code: "EVT-001",
      title: "FuckUp Nights Nairobi — Edition 04",
      type: "Networking event",
      project: "PRJ-003",
      property: "FuckUp Nights Nairobi",
      org: null,
      venue: "The Alchemist, Westlands",
      start: at(12),
      end: at(12),
      expected: 220,
      budget: 850_000,
      stage: "production",
      status: "planning",
      risk: "medium",
      theme: "Second acts",
      description:
        "Three founders share the professional failure that reset their direction, followed by audience Q&A and networking.",
    },
    {
      code: "EVT-002",
      title: "The Gathering Summit 2026",
      type: "Summit",
      project: "PRJ-001",
      property: "The Gathering Summit",
      org: "East Africa Business Council",
      venue: "KICC, Nairobi",
      start: at(75),
      end: at(76),
      expected: 800,
      budget: 12_500_000,
      stage: "programme",
      status: "planning",
      risk: "high",
      theme: "The Creative Economy Dividend",
      description:
        "Two-day flagship summit on the commercial infrastructure of Africa's creative economy.",
    },
    {
      code: "EVT-003",
      title: "Safaricom Leadership Offsite",
      type: "Corporate event",
      project: "PRJ-002",
      property: null,
      org: "Safaricom PLC",
      venue: "Radisson Blu Upper Hill",
      start: at(30),
      end: at(31),
      expected: 120,
      budget: 4_200_000,
      stage: "venue",
      status: "planning",
      risk: "low",
      theme: "Leading through transition",
      description:
        "Senior leadership strategy offsite with facilitated sessions.",
    },
    {
      code: "EVT-004",
      title: "EABC Chairman's Dinner",
      type: "Corporate dinner",
      project: null,
      property: null,
      org: "East Africa Business Council",
      venue: "Radisson Blu Upper Hill",
      start: today,
      end: today,
      expected: 160,
      budget: 2_400_000,
      stage: "delivery",
      status: "live",
      risk: "medium",
      theme: "Regional integration, practical next steps",
      description:
        "Invitation-only chairman's dinner for council members, partners and government representatives.",
    },
    {
      code: "EVT-005",
      title: "Acacia Foundation Roundtable",
      type: "Roundtable",
      project: "PRJ-004",
      property: null,
      org: "Acacia Foundation",
      venue: "Sarova Panafric",
      start: at(-14),
      end: at(-14),
      expected: 40,
      budget: 1_800_000,
      stage: "evaluation",
      status: "completed",
      risk: "low",
      theme: "Evidence for community-led funding",
      description:
        "Closed roundtable with foundation partners and community organisations.",
    },
    {
      code: "EVT-006",
      title: "Nairobi Creative Exchange — Pilot Forum",
      type: "Institutional forum",
      project: null,
      property: "Nairobi Creative Exchange",
      org: "British Council Kenya",
      venue: "Sarova Panafric",
      start: at(95),
      end: at(95),
      expected: 140,
      budget: 2_200_000,
      stage: "concept",
      status: "planning",
      risk: "medium",
      theme: "Collaboration infrastructure for creatives",
      description:
        "Co-owned forum with the British Council on cross-border creative collaboration.",
    },
  ];
  const eventIds: Record<string, string> = {};
  for (const event of eventData) {
    const id = await ctx.db.insert("events", {
      code: event.code,
      title: event.title,
      type: event.type,
      projectId: (event.project
        ? projectIds[event.project]
        : undefined) as never,
      propertyId: (event.property
        ? propIds[event.property]
        : undefined) as never,
      organisationId: (event.org ? orgIds[event.org] : undefined) as never,
      description: event.description,
      theme: event.theme,
      objectives:
        "Deliver a well-produced, safe and commercially successful gathering.",
      audience:
        "Senior leaders, founders, institutional partners and invited guests.",
      startDate: event.start,
      endDate: event.end,
      timezone: "Africa/Nairobi",
      venueId: venueIds[event.venue] as never,
      expectedAttendance: event.expected,
      budget: event.budget,
      managerId: uid,
      producerId: uid,
      status: event.status,
      stage: event.stage,
      riskLevel: event.risk,
      currency: "KES",
      createdAt: at(-90),
      updatedAt: now,
      createdBy: uid,
    });
    eventIds[event.code] = id as string;
  }

  // ── Tasks & milestones ──────────────────────────────────────────────────
  const taskData = [
    {
      title: "Confirm lead sponsor agreement for Summit",
      project: "PRJ-001",
      event: "EVT-002",
      due: at(-3),
      priority: "high",
      status: "blocked",
      assignee: uid,
    },
    {
      title: "Publish final Summit programme",
      project: "PRJ-001",
      event: "EVT-002",
      due: at(5),
      priority: "high",
      status: "in_progress",
    },
    {
      title: "Approve AV and technical production plan",
      project: "PRJ-001",
      event: "EVT-002",
      due: at(12),
      priority: "high",
      status: "todo",
    },
    {
      title: "Finalise delegate registration communications",
      project: "PRJ-001",
      event: "EVT-002",
      due: at(18),
      priority: "medium",
      status: "todo",
    },
    {
      title: "Confirm speaker travel and accommodation",
      project: "PRJ-001",
      event: "EVT-002",
      due: at(-1),
      priority: "high",
      status: "overdue",
    },
    {
      title: "Confirm final guest list and seating",
      project: "PRJ-002",
      event: "EVT-003",
      due: at(7),
      priority: "high",
      status: "in_progress",
    },
    {
      title: "Approve offsite facilitation brief",
      project: "PRJ-002",
      event: "EVT-003",
      due: at(3),
      priority: "medium",
      status: "review",
    },
    {
      title: "Book accommodation block",
      project: "PRJ-002",
      event: "EVT-003",
      due: at(9),
      priority: "medium",
      status: "todo",
    },
    {
      title: "Issue speaker briefs for Edition 04",
      project: "PRJ-003",
      event: "EVT-001",
      due: at(2),
      priority: "high",
      status: "in_progress",
    },
    {
      title: "Confirm bar minimum and final venue costs",
      project: "PRJ-003",
      event: "EVT-001",
      due: at(1),
      priority: "high",
      status: "todo",
    },
    {
      title: "Publish Edition 04 ticketing page",
      project: "PRJ-003",
      event: "EVT-001",
      due: at(-2),
      priority: "medium",
      status: "done",
      assignee: uid,
    },
    {
      title: "Load-in and technical rehearsal",
      project: null,
      event: "EVT-004",
      due: today,
      priority: "high",
      status: "in_progress",
    },
    {
      title: "Confirm VIP arrivals and protocol",
      project: null,
      event: "EVT-004",
      due: today,
      priority: "high",
      status: "done",
    },
    {
      title: "Brief registration and check-in crew",
      project: null,
      event: "EVT-004",
      due: today,
      priority: "medium",
      status: "done",
    },
    {
      title: "Compile post-event feedback summary",
      project: "PRJ-004",
      event: "EVT-005",
      due: at(-5),
      priority: "medium",
      status: "review",
    },
    {
      title: "Submit final event closure report",
      project: "PRJ-004",
      event: "EVT-005",
      due: at(-2),
      priority: "high",
      status: "in_progress",
    },
    {
      title: "Respond to Ministry procurement clarification",
      project: "PRJ-006",
      event: null,
      due: at(4),
      priority: "high",
      status: "todo",
    },
    {
      title: "Finalise contract redlines with county legal",
      project: "PRJ-006",
      event: null,
      due: at(10),
      priority: "medium",
      status: "blocked",
    },
    {
      title: "Complete role-based access review",
      project: "PRJ-007",
      event: null,
      due: at(6),
      priority: "high",
      status: "in_progress",
    },
    {
      title: "Migrate historical event reports",
      project: "PRJ-007",
      event: null,
      due: at(20),
      priority: "medium",
      status: "todo",
    },
    {
      title: "Test offline check-in fallback",
      project: "PRJ-007",
      event: null,
      due: at(15),
      priority: "medium",
      status: "todo",
    },
    {
      title: "Reconcile Edition 03 ticket sales",
      project: "PRJ-003",
      event: null,
      due: at(-20),
      priority: "medium",
      status: "done",
    },
  ];
  for (const task of taskData) {
    await ctx.db.insert("tasks", {
      title: task.title,
      projectId: (task.project ? projectIds[task.project] : undefined) as never,
      eventId: (task.event ? eventIds[task.event] : undefined) as never,
      assigneeId: (task.assignee ?? uid) as never,
      dueDate: task.due,
      priority: task.priority,
      status: task.status,
      createdAt: at(-30),
      createdBy: uid,
      completedAt: task.status === "done" ? at(-1) : undefined,
    });
  }

  const milestoneData = [
    {
      title: "Venue confirmed",
      project: "PRJ-001",
      event: "EVT-002",
      due: at(-45),
      status: "complete",
    },
    {
      title: "Programme approved",
      project: "PRJ-001",
      event: "EVT-002",
      due: at(-2),
      status: "overdue",
    },
    {
      title: "Sponsors confirmed",
      project: "PRJ-001",
      event: "EVT-002",
      due: at(10),
      status: "pending",
    },
    {
      title: "Production approved",
      project: "PRJ-001",
      event: "EVT-002",
      due: at(25),
      status: "pending",
    },
    {
      title: "Event delivered",
      project: "PRJ-001",
      event: "EVT-002",
      due: at(76),
      status: "pending",
    },
    {
      title: "Contract signed",
      project: "PRJ-002",
      event: "EVT-003",
      due: at(-30),
      status: "complete",
    },
    {
      title: "Programme approved",
      project: "PRJ-002",
      event: "EVT-003",
      due: at(8),
      status: "pending",
    },
    {
      title: "Event delivered",
      project: "PRJ-002",
      event: "EVT-003",
      due: at(31),
      status: "pending",
    },
    {
      title: "Speaker line-up confirmed",
      project: "PRJ-003",
      event: "EVT-001",
      due: at(1),
      status: "at_risk",
    },
    {
      title: "Edition delivered",
      project: "PRJ-003",
      event: "EVT-001",
      due: at(12),
      status: "pending",
    },
    {
      title: "Closure report submitted",
      project: "PRJ-004",
      event: "EVT-005",
      due: at(-2),
      status: "overdue",
    },
    {
      title: "Contract executed",
      project: "PRJ-006",
      event: null,
      due: at(-7),
      status: "overdue",
    },
    {
      title: "Phase 1 foundation live",
      project: "PRJ-007",
      event: null,
      due: at(-5),
      status: "complete",
    },
  ];
  for (const milestone of milestoneData) {
    await ctx.db.insert("milestones", {
      title: milestone.title,
      projectId: (milestone.project
        ? projectIds[milestone.project]
        : undefined) as never,
      eventId: (milestone.event
        ? eventIds[milestone.event]
        : undefined) as never,
      dueDate: milestone.due,
      status: milestone.status,
      completedAt: milestone.status === "complete" ? at(-1) : undefined,
      createdAt: at(-40),
    });
  }

  // ── Speakers, sessions and run of show ──────────────────────────────────
  const speakerData = [
    {
      name: "Dr. Njoki Wainaina",
      organisation: "African Creative Economy Lab",
      position: "Director",
      expertise: ["Creative economy", "Cultural policy"],
      topics: "Financing cultural infrastructure",
      fee: 180_000,
      location: "Nairobi",
      email: "njoki@creativeeconomy.example",
    },
    {
      name: "Tunde Balogun",
      organisation: "Lagos Design Week",
      position: "Founder",
      expertise: ["Design", "Event production"],
      topics: "Building a design platform from scratch",
      fee: 250_000,
      location: "Lagos",
      email: "tunde@lagosdesign.example",
    },
    {
      name: "Sarah Kimani",
      organisation: "M-KOPA",
      position: "Brand Experience Lead",
      expertise: ["Brand", "Customer experience"],
      topics: "Brand experiences at scale",
      fee: 0,
      location: "Nairobi",
      email: "sarah.kimani@m-kopa.example",
    },
    {
      name: "James Murua",
      organisation: "Independent",
      position: "Journalist and moderator",
      expertise: ["Moderation", "Media"],
      topics: "Moderating difficult conversations",
      fee: 65_000,
      location: "Nairobi",
      email: "james@murua.example",
    },
    {
      name: "Aisha Mohamed",
      organisation: "Coastal Creative Trust",
      position: "Programme Lead",
      expertise: ["Community programmes"],
      topics: "Community-led creative programming",
      fee: 90_000,
      location: "Mombasa",
      email: "aisha@coastalcreative.example",
    },
    {
      name: "Brian Ouma",
      organisation: "Foundry Africa",
      position: "Managing Partner",
      expertise: ["Venture capital", "Founder wellbeing"],
      topics: "What failure taught me about capital",
      fee: 120_000,
      location: "Nairobi",
      email: "brian@foundryafrica.example",
    },
    {
      name: "Lupita Njoroge",
      organisation: "Studio Lupita",
      position: "Creative Director",
      expertise: ["Creative direction", "Set design"],
      topics: "Designing rooms that change behaviour",
      fee: 140_000,
      location: "Nairobi",
      email: "lupita@studiolupita.example",
    },
    {
      name: "Prof. David Mwangi",
      organisation: "University of Nairobi",
      position: "Professor of Economics",
      expertise: ["Economics", "Regional trade"],
      topics: "The economics of regional integration",
      fee: 100_000,
      location: "Nairobi",
      email: "d.mwangi@uon.example",
    },
  ];
  const speakerIds: string[] = [];
  for (const speaker of speakerData) {
    const id = await ctx.db.insert("speakers", {
      ...speaker,
      bio: `${speaker.name} is a recognised contributor to the East African creative and business ecosystem.`,
      phone: "+254 700 000 000",
      travelRequirements:
        "Return flights where outside Nairobi; ground transfer.",
      accommodation: "One night where travel is required.",
      consentStatus: "Consent recorded for event use",
      presentationStatus: "Not submitted",
      createdAt: at(-80),
      createdBy: uid,
    });
    speakerIds.push(id as string);
  }

  for (const [i, speakerId] of speakerIds.slice(0, 5).entries()) {
    await ctx.db.insert("eventSpeakers", {
      eventId: eventIds["EVT-002"] as never,
      speakerId: speakerId as never,
      role: i === 3 ? "moderator" : "speaker",
      status: i < 2 ? "confirmed" : "invited",
      fee: speakerData[i].fee,
      briefSentAt: i < 2 ? at(-20) : undefined,
      presentationStatus: i === 0 ? "submitted" : "pending",
      notes: "Programme team to confirm final session placement.",
      createdAt: at(-25),
    });
  }
  for (const [i, speakerId] of speakerIds.slice(3, 6).entries()) {
    await ctx.db.insert("eventSpeakers", {
      eventId: eventIds["EVT-001"] as never,
      speakerId: speakerId as never,
      role: i === 0 ? "moderator" : "speaker",
      status: i === 0 ? "confirmed" : "invited",
      fee: speakerData[i + 3].fee,
      createdAt: at(-20),
    });
  }

  const summitSessions = [
    {
      title: "Opening plenary — The creative economy dividend",
      format: "Keynote",
      day: 1,
      start: "09:00",
      end: "10:00",
      room: "Plenary Hall",
      speakerIdx: [0],
      status: "confirmed",
    },
    {
      title: "Building platforms, not one-off events",
      format: "Panel",
      day: 1,
      start: "10:30",
      end: "11:30",
      room: "Plenary Hall",
      speakerIdx: [1, 2],
      status: "confirmed",
    },
    {
      title: "Capital for creative infrastructure",
      format: "Panel",
      day: 1,
      start: "12:00",
      end: "13:00",
      room: "Lenana Room",
      speakerIdx: [5],
      status: "invited",
    },
    {
      title: "Designing rooms that change behaviour",
      format: "Workshop",
      day: 2,
      start: "09:30",
      end: "11:00",
      room: "Aberdare Room",
      speakerIdx: [6],
      status: "confirmed",
    },
    {
      title: "Closing plenary — Commitments and next steps",
      format: "Plenary",
      day: 2,
      start: "15:30",
      end: "16:30",
      room: "Plenary Hall",
      speakerIdx: [0, 1],
      status: "draft",
    },
  ];
  for (const session of summitSessions) {
    await ctx.db.insert("sessions", {
      eventId: eventIds["EVT-002"] as never,
      title: session.title,
      format: session.format,
      day: session.day,
      startTime: session.start,
      endTime: session.end,
      room: session.room,
      speakerIds: session.speakerIdx.map((idx) => speakerIds[idx]),
      description: "Session structure subject to final programme approval.",
      status: session.status,
      track: session.format,
      technicalRequirements:
        "Handheld and lavalier mics, clicker, confidence monitor.",
      createdAt: at(-30),
    });
  }

  const liveRunSheet = [
    {
      start: "15:00",
      end: "16:00",
      activity: "Crew call and venue walkthrough",
      owner: "Production manager",
      location: "Ballroom",
      tech: "Sound check complete; lighting preset 1",
      status: "done",
    },
    {
      start: "16:30",
      end: "17:30",
      activity: "Supplier load-in and final styling",
      owner: "Production manager",
      location: "Ballroom foyer",
      tech: "Power distribution confirmed",
      status: "done",
    },
    {
      start: "17:30",
      end: "18:00",
      activity: "Technical run-through and comms check",
      owner: "Technical director",
      location: "Ballroom",
      tech: "Mic 1–6, playback A/B, LED test",
      status: "in_progress",
    },
    {
      start: "18:00",
      end: "18:45",
      activity: "Registration, welcome drinks and networking",
      owner: "Guest experience lead",
      location: "Sky Lounge",
      tech: "Ambient playlist, lighting preset 2",
      status: "scheduled",
    },
    {
      start: "18:45",
      end: "18:50",
      activity: "Guests seated — house announcements",
      owner: "Stage manager",
      location: "Ballroom",
      tech: "Chime, stage wash, walk-in music",
      status: "scheduled",
    },
    {
      start: "18:50",
      end: "19:00",
      activity: "Chairman's welcome remarks",
      owner: "Stage manager",
      location: "Ballroom",
      tech: "Confidence monitor live; mic 1",
      status: "scheduled",
    },
    {
      start: "19:00",
      end: "19:30",
      activity: "Keynote conversation",
      owner: "Programme lead",
      location: "Ballroom",
      tech: "Mic 1 and 2; slides on main screen",
      status: "scheduled",
    },
    {
      start: "19:30",
      end: "20:30",
      activity: "Dinner service",
      owner: "Banqueting manager",
      location: "Ballroom",
      tech: "Lighting preset 3; music bed",
      status: "scheduled",
    },
    {
      start: "20:30",
      end: "21:00",
      activity: "Partner recognition and closing toast",
      owner: "Stage manager",
      location: "Ballroom",
      tech: "Mic 1; sponsor slide sequence",
      status: "scheduled",
    },
    {
      start: "21:00",
      end: "22:00",
      activity: "Guest departures and vendor load-out",
      owner: "Operations lead",
      location: "Ballroom foyer",
      tech: "House lights up; transport coordination",
      status: "scheduled",
    },
  ];
  for (const [i, row] of liveRunSheet.entries()) {
    await ctx.db.insert("runSheetEntries", {
      eventId: eventIds["EVT-004"] as never,
      sequence: i + 1,
      startTime: row.start,
      endTime: row.end,
      activity: row.activity,
      owner: row.owner,
      location: row.location,
      technicalCue: row.tech,
      lightingCue: "Per lighting plan v3",
      soundCue: "Per audio plan v3",
      visualCue: "Main LED and confidence monitors",
      notes: "Escalate delays to the event producer immediately.",
      status: row.status,
      version: 2,
      createdAt: at(-10),
      updatedAt: now,
    });
  }
  for (const [i, row] of [
    {
      start: "08:00",
      end: "09:00",
      activity: "Crew call and registration set-up",
      owner: "Producer",
    },
    {
      start: "09:00",
      end: "10:00",
      activity: "Delegate registration and welcome coffee",
      owner: "Guest experience",
    },
    {
      start: "10:00",
      end: "11:00",
      activity: "Opening plenary",
      owner: "Stage manager",
    },
    {
      start: "11:00",
      end: "11:30",
      activity: "Networking break",
      owner: "Hospitality",
    },
    {
      start: "11:30",
      end: "13:00",
      activity: "Morning sessions",
      owner: "Programme lead",
    },
    {
      start: "13:00",
      end: "14:00",
      activity: "Lunch service",
      owner: "Catering",
    },
  ].entries()) {
    await ctx.db.insert("runSheetEntries", {
      eventId: eventIds["EVT-002"] as never,
      sequence: i + 1,
      startTime: row.start,
      endTime: row.end,
      activity: row.activity,
      owner: row.owner,
      location: "KICC",
      status: "draft",
      version: 1,
      notes: "Draft run sheet — production plan not yet approved.",
      createdAt: at(-15),
      updatedAt: now,
    });
  }

  // ── Budgets ─────────────────────────────────────────────────────────────
  const budgetSpecs = [
    {
      name: "The Gathering Summit 2026 — approved budget",
      project: "PRJ-001",
      status: "approved",
      total: 9_800_000,
      lines: [
        ["Venue", 1_250_000, 1_150_000, 1_150_000],
        ["AV and technical production", 2_100_000, 2_350_000, 980_000],
        ["Stage and set", 1_100_000, 1_050_000, 420_000],
        ["Catering", 1_450_000, 1_180_000, 0],
        ["Marketing", 900_000, 610_000, 480_000],
        ["Branding and printing", 550_000, 480_000, 210_000],
        ["Photography and videography", 420_000, 380_000, 0],
        ["Personnel", 1_230_000, 1_230_000, 810_000],
        ["Logistics", 400_000, 320_000, 120_000],
        ["Security", 250_000, 240_000, 0],
        ["Contingency", 150_000, 0, 0],
      ],
    },
    {
      name: "FuckUp Nights Edition 04 — working budget",
      project: "PRJ-003",
      status: "approved",
      total: 800_000,
      lines: [
        ["Venue", 280_000, 304_000, 280_000],
        ["AV and technical production", 180_000, 192_000, 192_000],
        ["Catering", 120_000, 95_000, 0],
        ["Marketing", 90_000, 70_000, 55_000],
        ["Photography and videography", 60_000, 60_000, 0],
        ["Personnel", 50_000, 50_000, 20_000],
        ["Contingency", 20_000, 0, 0],
      ],
    },
    {
      name: "Safaricom Leadership Offsite — approved budget",
      project: "PRJ-002",
      status: "approved",
      total: 3_100_000,
      lines: [
        ["Venue", 620_000, 620_000, 620_000],
        ["Accommodation", 780_000, 780_000, 0],
        ["Catering", 610_000, 610_000, 0],
        ["AV and technical production", 380_000, 320_000, 0],
        ["Travel", 420_000, 380_000, 0],
        ["Personnel", 290_000, 290_000, 120_000],
      ],
    },
  ];
  for (const spec of budgetSpecs) {
    const budgetId = await ctx.db.insert("budgets", {
      name: spec.name,
      projectId: projectIds[spec.project] as never,
      status: spec.status,
      revision: 1,
      total: spec.total,
      currency: "KES",
      approvedBy: uid,
      approvedAt: at(-20),
      notes: "Approved by executive lead. Demonstration budget.",
      createdAt: at(-30),
      createdBy: uid,
    });
    for (const [category, planned, committed, actual] of spec.lines) {
      await ctx.db.insert("budgetLines", {
        budgetId,
        category: category as string,
        planned: planned as number,
        committed: committed as number,
        actual: actual as number,
        notes: "Demonstration cost line.",
      });
    }
  }

  // ── Invoices & payments ─────────────────────────────────────────────────
  type Line = { description: string; quantity: number; unitPrice: number };
  const invoiceSpecs: {
    number: string;
    org: string;
    project: string | null;
    issue: number;
    due: number;
    lines: Line[];
    taxRate: number;
    paid: number;
    status: string;
    type: string;
  }[] = [
    {
      number: "INV-2026-010",
      org: "Safaricom PLC",
      project: "PRJ-002",
      issue: at(-50),
      due: at(-20),
      lines: [
        {
          description: "Leadership offsite — phase 1 production",
          quantity: 1,
          unitPrice: 2_300_000,
        },
      ],
      taxRate: 16,
      paid: 2_668_000,
      status: "paid",
      type: "client",
    },
    {
      number: "INV-2026-011",
      org: "Nairobi County Government",
      project: "PRJ-005",
      issue: at(-90),
      due: at(-60),
      lines: [
        {
          description: "Creative Industries Expo — production fee",
          quantity: 1,
          unitPrice: 4_200_000,
        },
      ],
      taxRate: 16,
      paid: 4_872_000,
      status: "paid",
      type: "client",
    },
    {
      number: "INV-2026-012",
      org: "Acacia Foundation",
      project: "PRJ-004",
      issue: at(-40),
      due: at(-10),
      lines: [
        {
          description: "Roundtable design and delivery",
          quantity: 1,
          unitPrice: 1_896_552,
        },
      ],
      taxRate: 16,
      paid: 2_200_000,
      status: "paid",
      type: "client",
    },
    {
      number: "INV-2026-013",
      org: "East Africa Business Council",
      project: "PRJ-001",
      issue: at(-36),
      due: at(-6),
      lines: [
        {
          description: "Summit partnership and production — tranche 1",
          quantity: 1,
          unitPrice: 3_017_241,
        },
      ],
      taxRate: 16,
      paid: 0,
      status: "issued",
      type: "client",
    },
    {
      number: "INV-2026-014",
      org: "Safaricom PLC",
      project: "PRJ-002",
      issue: at(-12),
      due: at(18),
      lines: [
        {
          description: "Leadership offsite — phase 2 production",
          quantity: 1,
          unitPrice: 1_551_724,
        },
      ],
      taxRate: 16,
      paid: 900_000,
      status: "partially_paid",
      type: "client",
    },
    {
      number: "INV-2026-015",
      org: "Ministry of Tourism",
      project: "PRJ-006",
      issue: today,
      due: at(30),
      lines: [
        {
          description: "Destination brand strategy — mobilisation",
          quantity: 1,
          unitPrice: 800_000,
        },
      ],
      taxRate: 16,
      paid: 0,
      status: "draft",
      type: "client",
    },
    {
      number: "INV-2026-016",
      org: "Twiga Ventures",
      project: "PRJ-003",
      issue: at(-8),
      due: at(22),
      lines: [
        {
          description: "FuckUp Nights Edition 04 — supporting partnership",
          quantity: 1,
          unitPrice: 350_000,
        },
      ],
      taxRate: 16,
      paid: 0,
      status: "issued",
      type: "sponsor",
    },
    {
      number: "INV-2026-017",
      org: "M-KOPA",
      project: null,
      issue: at(-120),
      due: at(-90),
      lines: [
        {
          description: "Brand experience strategy workshop",
          quantity: 1,
          unitPrice: 620_690,
        },
      ],
      taxRate: 16,
      paid: 720_000,
      status: "paid",
      type: "client",
    },
  ];
  for (const spec of invoiceSpecs) {
    const subtotal = spec.lines.reduce(
      (sum, li) => sum + li.quantity * li.unitPrice,
      0,
    );
    const taxAmount = Math.round(subtotal * spec.taxRate) / 100;
    const total = Math.round((subtotal + taxAmount) * 100) / 100;
    const invoiceId = await ctx.db.insert("invoices", {
      number: spec.number,
      organisationId: orgIds[spec.org] as never,
      projectId: (spec.project ? projectIds[spec.project] : undefined) as never,
      issueDate: spec.issue,
      dueDate: spec.due,
      currency: "KES",
      lineItems: spec.lines,
      subtotal,
      taxRate: spec.taxRate,
      taxAmount,
      total,
      amountPaid: spec.paid,
      status: spec.status,
      paymentTerms: "50% on signing, balance on completion",
      issueType: spec.type,
      createdBy: uid,
      approvedBy: spec.status === "draft" ? undefined : uid,
      approvedAt: spec.status === "draft" ? undefined : spec.issue,
      createdAt: spec.issue,
    });
    if (spec.paid > 0) {
      await ctx.db.insert("payments", {
        invoiceId,
        direction: "in",
        amount: spec.paid,
        currency: "KES",
        date: spec.paid === total ? spec.due - 2 * DAY : spec.issue + 9 * DAY,
        method: "Bank transfer",
        reference: `PAY-${spec.number}`,
        confirmedBy: uid,
        notes: "Payment confirmed against bank statement.",
        status: "confirmed",
        createdAt: spec.issue + 9 * DAY,
      });
    }
  }

  // ── Expenses ────────────────────────────────────────────────────────────
  const expenseSpecs = [
    {
      ref: "EXP-001",
      date: at(-18),
      supplier: "SoundCraft AV",
      category: "AV and technical production",
      project: "PRJ-001",
      description: "Summit AV deposit",
      amount: 980_000,
      status: "approved",
      submittedBy: "Production manager",
    },
    {
      ref: "EXP-002",
      date: at(-15),
      supplier: "PrintPack Kenya",
      category: "Branding and printing",
      project: "PRJ-001",
      description: "Summit delegate materials deposit",
      amount: 210_000,
      status: "approved",
      submittedBy: "Marketing manager",
    },
    {
      ref: "EXP-003",
      date: at(-9),
      supplier: "Lumen Lighting",
      category: "AV and technical production",
      project: "PRJ-003",
      description: "Edition 04 lighting package",
      amount: 192_000,
      status: "approved",
      submittedBy: "Event producer",
    },
    {
      ref: "EXP-004",
      date: at(-7),
      supplier: "The Alchemist",
      category: "Venue",
      project: "PRJ-003",
      description: "Edition 04 venue hire deposit",
      amount: 280_000,
      status: "approved",
      submittedBy: "Event producer",
    },
    {
      ref: "EXP-005",
      date: at(-3),
      supplier: "Frame & Field Studios",
      category: "Photography and videography",
      project: "PRJ-001",
      description: "Summit content team retainer",
      amount: 380_000,
      status: "submitted",
      submittedBy: "Marketing manager",
    },
    {
      ref: "EXP-006",
      date: at(-2),
      supplier: "Asante Catering",
      category: "Catering",
      project: "PRJ-001",
      description: "Summit catering tasting and menu development",
      amount: 85_000,
      status: "submitted",
      submittedBy: "Production manager",
    },
    {
      ref: "EXP-007",
      date: today,
      supplier: "Kilele Security",
      category: "Security",
      project: null,
      description: "Chairman's Dinner security deployment",
      amount: 140_000,
      status: "approved",
      submittedBy: "Operations manager",
    },
    {
      ref: "EXP-008",
      date: today,
      supplier: "Rift Logistics",
      category: "Logistics",
      project: null,
      description: "Guest transport coordination",
      amount: 96_000,
      status: "draft",
      submittedBy: "Operations manager",
    },
    {
      ref: "EXP-009",
      date: at(-20),
      supplier: "Asante Catering",
      category: "Catering",
      project: "PRJ-004",
      description: "Roundtable catering",
      amount: 410_000,
      status: "approved",
      submittedBy: "Event producer",
    },
    {
      ref: "EXP-010",
      date: at(-5),
      supplier: "SoundCraft AV",
      category: "AV and technical production",
      project: "PRJ-002",
      description: "Offsite AV pre-production",
      amount: 120_000,
      status: "submitted",
      submittedBy: "Production manager",
    },
  ];
  const expenseIds: Record<string, string> = {};
  for (const expense of expenseSpecs) {
    const expenseId = await ctx.db.insert("expenses", {
      ref: expense.ref,
      date: expense.date,
      supplierId: supplierIds[expense.supplier] as never,
      category: expense.category,
      projectId: (expense.project
        ? projectIds[expense.project]
        : undefined) as never,
      eventId:
        expense.project === null ? (eventIds["EVT-004"] as never) : undefined,
      description: expense.description,
      amount: expense.amount,
      currency: "KES",
      taxAmount: Math.round(expense.amount * 0.16),
      paymentMethod: "Bank transfer",
      submittedBy: expense.submittedBy,
      status: expense.status,
      approvedBy: expense.status === "approved" ? uid : undefined,
      approvedAt:
        expense.status === "approved" ? expense.date + DAY : undefined,
      notes: "Demonstration expense record.",
      createdAt: expense.date,
    });
    expenseIds[expense.ref] = expenseId as string;
  }

  const accountSpecs = [
    {
      code: "1000",
      name: "Bank — operations account",
      type: "Asset",
      category: "Current assets",
    },
    {
      code: "1100",
      name: "Accounts receivable",
      type: "Asset",
      category: "Current assets",
    },
    {
      code: "2000",
      name: "Accounts payable",
      type: "Liability",
      category: "Current liabilities",
    },
    { code: "2100", name: "VAT payable", type: "Liability", category: "Tax" },
    {
      code: "3000",
      name: "Retained earnings",
      type: "Equity",
      category: "Equity",
    },
    {
      code: "4000",
      name: "Client service revenue",
      type: "Revenue",
      category: "Operating revenue",
    },
    {
      code: "4010",
      name: "Event production revenue",
      type: "Revenue",
      category: "Operating revenue",
    },
    {
      code: "4020",
      name: "Sponsorship revenue",
      type: "Revenue",
      category: "Operating revenue",
    },
    {
      code: "4030",
      name: "Ticket revenue",
      type: "Revenue",
      category: "Operating revenue",
    },
    {
      code: "5000",
      name: "Direct project costs",
      type: "Direct cost",
      category: "Cost of delivery",
    },
    {
      code: "6000",
      name: "Salaries and contractor costs",
      type: "Operating expense",
      category: "People",
    },
    {
      code: "6100",
      name: "Marketing and communications",
      type: "Operating expense",
      category: "Growth",
    },
    {
      code: "6200",
      name: "Office and administration",
      type: "Operating expense",
      category: "Overheads",
    },
  ];
  for (const account of accountSpecs) {
    await ctx.db.insert("accounts", { ...account, active: true });
  }
  await ctx.db.insert("exchangeRates", {
    currency: "USD",
    rate: 129.4,
    asOf: at(-1),
  });
  await ctx.db.insert("exchangeRates", {
    currency: "GBP",
    rate: 164.1,
    asOf: at(-1),
  });
  await ctx.db.insert("exchangeRates", {
    currency: "EUR",
    rate: 140.2,
    asOf: at(-1),
  });

  // ── Procurement ─────────────────────────────────────────────────────────
  const requestSpecs = [
    {
      ref: "PR-001",
      description: "Summit main stage LED wall and switching",
      estimated: 1_850_000,
      category: "AV and technical production",
      project: "PRJ-001",
      status: "quotes",
      required: at(22),
    },
    {
      ref: "PR-002",
      description: "Edition 04 photo and video coverage",
      estimated: 60_000,
      category: "Photography and videography",
      project: "PRJ-003",
      status: "approved",
      required: at(10),
    },
    {
      ref: "PR-003",
      description: "Chairman's Dinner additional floral styling",
      estimated: 75_000,
      category: "Decor",
      project: null,
      status: "requested",
      required: today,
    },
    {
      ref: "PR-004",
      description: "Summit delegate shuttle service",
      estimated: 480_000,
      category: "Logistics",
      project: "PRJ-001",
      status: "quoted",
      required: at(60),
    },
  ];
  const requestIds: string[] = [];
  for (const request of requestSpecs) {
    const id = await ctx.db.insert("procurementRequests", {
      ref: request.ref,
      department: "Production",
      projectId: (request.project
        ? projectIds[request.project]
        : undefined) as never,
      description: request.description,
      quantity: 1,
      estimatedCost: request.estimated,
      budgetCategory: request.category,
      requiredDate: request.required,
      requesterId: uid as never,
      status: request.status,
      notes: "Demonstration procurement record.",
      createdAt: at(-12),
      createdBy: uid,
    });
    requestIds.push(id as string);
  }
  const poSpecs = [
    {
      ref: "PO-0001",
      supplier: "SoundCraft AV",
      amount: 1_780_000,
      status: "issued",
      project: "PRJ-001",
      request: 0,
      delivery: at(30),
    },
    {
      ref: "PO-0002",
      supplier: "Lumen Lighting",
      amount: 192_000,
      status: "delivered",
      project: "PRJ-003",
      request: null,
      delivery: at(-2),
    },
    {
      ref: "PO-0003",
      supplier: "PrintPack Kenya",
      amount: 210_000,
      status: "delivered",
      project: "PRJ-001",
      request: null,
      delivery: at(-10),
    },
  ];
  const poIds: Record<string, string> = {};
  for (const po of poSpecs) {
    const poId = await ctx.db.insert("purchaseOrders", {
      ref: po.ref,
      supplierId: supplierIds[po.supplier] as never,
      projectId: (po.project ? projectIds[po.project] : undefined) as never,
      requestId: (po.request !== null
        ? requestIds[po.request]
        : undefined) as never,
      issueDate: at(-14),
      total: po.amount,
      currency: "KES",
      status: po.status,
      deliveryDate: po.delivery,
      notes: "Demonstration purchase order.",
      createdBy: uid,
      createdAt: at(-14),
    });
    poIds[po.ref] = poId as string;
  }

  // ── Sponsors, partners ──────────────────────────────────────────────────
  const sponsorSpecs = [
    {
      name: "Twiga Ventures",
      org: "Twiga Ventures",
      stage: "confirmed",
      category: "Supporting Partner",
      contactName: "Lydia Chebet",
      email: "lydia@twigaventures.com",
    },
    {
      name: "M-KOPA",
      org: "M-KOPA",
      stage: "negotiation",
      category: "Gold",
      contactName: "Grace Njeri",
      email: "grace.njeri@m-kopa.com",
    },
    {
      name: "Safaricom PLC",
      org: "Safaricom PLC",
      stage: "prospect",
      category: "Title Partner",
      contactName: "Wanjiku Kamau",
      email: "wanjiku.kamau@safaricom.co.ke",
    },
    {
      name: "British Council Kenya",
      org: "British Council Kenya",
      stage: "confirmed",
      category: "In-kind Partner",
      contactName: "Mark Achieng",
      email: "mark.achieng@britishcouncil.org",
    },
    {
      name: "Acacia Foundation",
      org: "Acacia Foundation",
      stage: "approach",
      category: "Supporting Partner",
      contactName: "Amina Hassan",
      email: "amina.hassan@acaciafoundation.org",
    },
  ];
  const sponsorIds: Record<string, string> = {};
  for (const sponsor of sponsorSpecs) {
    const id = await ctx.db.insert("sponsors", {
      name: sponsor.name,
      organisationId: orgIds[sponsor.org] as never,
      category: sponsor.category,
      contactName: sponsor.contactName,
      email: sponsor.email,
      ownerId: uid,
      stage: sponsor.stage,
      notes: "Demonstration sponsor relationship.",
      createdAt: at(-70),
      createdBy: uid,
    });
    sponsorIds[sponsor.name] = id as string;
  }

  const packageSpecs = [
    {
      name: "Title Partner",
      tier: "Title",
      price: 4_000_000,
      benefits: [
        "Naming rights association",
        "Opening stage recognition",
        "Keynote slot",
        "Prime exhibition space",
        "40 delegate passes",
        "Campaign co-branding",
      ],
    },
    {
      name: "Gold Partner",
      tier: "Gold",
      price: 1_500_000,
      benefits: [
        "Stage recognition",
        "Panel speaking opportunity",
        "Exhibition space",
        "20 delegate passes",
        "Social media features",
      ],
    },
    {
      name: "Supporting Partner",
      tier: "Supporting",
      price: 500_000,
      benefits: [
        "Logo placement",
        "10 delegate passes",
        "Programme acknowledgement",
        "Networking access",
      ],
    },
  ];
  const packageIds: string[] = [];
  for (const pkg of packageSpecs) {
    const id = await ctx.db.insert("sponsorshipPackages", {
      name: pkg.name,
      tier: pkg.tier,
      price: pkg.price,
      benefits: pkg.benefits,
      propertyId: propIds["The Gathering Summit"] as never,
      active: true,
      createdAt: at(-120),
    });
    packageIds.push(id as string);
  }

  const sponsorshipSpecs = [
    {
      sponsor: "Twiga Ventures",
      event: "EVT-001",
      package: 2,
      type: "cash",
      amount: 350_000,
      paid: 350_000,
      status: "agreed",
      deliverables: [
        ["Logo placement", "delivered"],
        ["10 delegate passes", "in_progress"],
        ["Programme acknowledgement", "promised"],
        ["Networking access", "delivered"],
      ],
    },
    {
      sponsor: "British Council Kenya",
      event: "EVT-006",
      package: 2,
      type: "in_kind",
      amount: 480_000,
      paid: 0,
      status: "agreed",
      deliverables: [
        ["Venue contribution", "in_progress"],
        ["Programme curation", "delivered"],
        ["Delegate outreach", "promised"],
      ],
    },
    {
      sponsor: "M-KOPA",
      event: "EVT-002",
      package: 1,
      type: "cash",
      amount: 1_500_000,
      paid: 0,
      status: "negotiated",
      deliverables: [
        ["Stage recognition", "promised"],
        ["Panel opportunity", "promised"],
        ["Exhibition space", "promised"],
        ["20 delegate passes", "promised"],
      ],
    },
  ];
  for (const spec of sponsorshipSpecs) {
    await ctx.db.insert("sponsorships", {
      sponsorId: sponsorIds[spec.sponsor] as never,
      eventId: eventIds[spec.event] as never,
      packageId: packageIds[spec.package] as never,
      contributionType: spec.type,
      amount: spec.amount,
      paidAmount: spec.paid,
      status: spec.status,
      deliverables: spec.deliverables.map(([benefit, status]) => ({
        benefit,
        status,
      })),
      agreementDate: spec.status === "agreed" ? at(-15) : undefined,
      notes:
        spec.type === "in_kind"
          ? "In-kind contribution — not recognised as a cash receipt."
          : "Demonstration sponsorship commitment.",
      createdAt: at(-40),
    });
  }

  const partnerSpecs = [
    {
      name: "British Council Kenya",
      type: "Cultural institution",
      mou: "Executed",
      renewal: at(120),
      obligations: "Co-curation, venue contribution, delegate outreach.",
      outcomes: "Pilot forum planned for 2026.",
    },
    {
      name: "Nairobi County Government",
      type: "Government institution",
      mou: "In negotiation",
      renewal: at(60),
      obligations: "Venue access, permits and public programming support.",
      outcomes: "Pilot collaboration under discussion.",
    },
    {
      name: "University of Nairobi",
      type: "University",
      mou: "Executed",
      renewal: at(200),
      obligations: "Research input and speaker pipeline.",
      outcomes: "Research briefing contributed to Summit programme.",
    },
    {
      name: "Foundry Africa",
      type: "Corporate partner",
      mou: "Not required",
      renewal: at(300),
      obligations: "Mentor network and founder community access.",
      outcomes: "Speaker pipeline for FuckUp Nights.",
    },
  ];
  for (const partner of partnerSpecs) {
    await ctx.db.insert("partners", {
      name: partner.name,
      organisationId: orgIds[partner.name] as never,
      type: partner.type,
      relationshipOwnerId: uid,
      mouStatus: partner.mou,
      obligations: partner.obligations,
      startDate: at(-300),
      renewalDate: partner.renewal,
      outcomes: partner.outcomes,
      status: "active",
      notes: "Demonstration partnership record.",
      createdAt: at(-250),
      createdBy: uid,
    });
  }

  // ── Registration & ticketing ────────────────────────────────────────────
  const tierSpecs = [
    {
      event: "EVT-001",
      name: "Early bird",
      category: "paid",
      price: 2_500,
      quota: 80,
      sold: 64,
    },
    {
      event: "EVT-001",
      name: "Standard",
      category: "paid",
      price: 3_500,
      quota: 120,
      sold: 47,
    },
    {
      event: "EVT-001",
      name: "Student / creative",
      category: "paid",
      price: 1_500,
      quota: 40,
      sold: 22,
    },
    {
      event: "EVT-004",
      name: "Invited guest",
      category: "comp",
      price: 0,
      quota: 160,
      sold: 148,
    },
    {
      event: "EVT-002",
      name: "Delegate pass",
      category: "paid",
      price: 18_000,
      quota: 600,
      sold: 214,
    },
  ];
  const tierIds: string[] = [];
  for (const tier of tierSpecs) {
    const id = await ctx.db.insert("ticketTiers", {
      eventId: eventIds[tier.event] as never,
      name: tier.name,
      category: tier.category,
      price: tier.price,
      quota: tier.quota,
      sold: tier.sold,
      notes: "Demonstration ticket inventory.",
      createdAt: at(-45),
    });
    tierIds.push(id as string);
  }
  const guestNames = [
    ["Achieng Odera", "Achieng Odera Consulting"],
    ["Mercy Wambui", "KCB Group"],
    ["Kevin Omondi", "M-KOPA"],
    ["Nadia Hassan", "Coastal Creative Trust"],
    ["Peter Njoroge", "Nairobi County Government"],
    ["Joy Muthoni", "Twiga Ventures"],
    ["Samuel Kiptoo", "Kilele Security"],
    ["Lucy Atieno", "Independent"],
    ["Daniel Otieno", "East Africa Business Council"],
    ["Amina Hassan", "Acacia Foundation"],
    ["Mark Achieng", "British Council Kenya"],
    ["Grace Njeri", "M-KOPA"],
    ["Wanjiku Kamau", "Safaricom PLC"],
    ["Brian Ouma", "Foundry Africa"],
    ["Aisha Mohamed", "Coastal Creative Trust"],
    ["Lupita Njoroge", "Studio Lupita"],
  ];
  for (const [i, [name, org]] of guestNames.entries()) {
    const isDinner = i < 10;
    const event = isDinner ? "EVT-004" : "EVT-001";
    const checkedIn = isDinner && i < 4;
    await ctx.db.insert("registrations", {
      ref: `REG-${String(i + 1).padStart(4, "0")}`,
      eventId: eventIds[event] as never,
      guestName: name,
      email: `${name.toLowerCase().replace(/ /g, ".")}@example.com`,
      phone: "+254 700 000 000",
      organisation: org,
      ticketTierId: (isDinner ? tierIds[3] : tierIds[i % 3]) as never,
      ticketCategory: isDinner ? "comp" : "paid",
      status: checkedIn ? "checked_in" : "registered",
      paymentStatus: isDinner ? "not_required" : "paid",
      checkInAt: checkedIn
        ? today + 17 * 60 * 60 * 1000 + i * 6 * 60 * 1000
        : undefined,
      dietary: i % 5 === 0 ? "Vegetarian" : undefined,
      accessibility: i === 7 ? "Step-free access required" : undefined,
      customAnswers: undefined,
      createdAt: at(-12 + i / 3),
    });
  }

  // ── Marketing ───────────────────────────────────────────────────────────
  const campaignSpecs = [
    {
      name: "Summit 2026 delegate acquisition",
      objective: "Sell 600 delegate passes",
      channel: "Multi-channel",
      budget: 900_000,
      spend: 420_000,
      reach: 184_000,
      engagement: 12_400,
      conversions: 214,
      status: "active",
    },
    {
      name: "FuckUp Nights Season 04",
      objective: "Sell out Edition 04",
      channel: "Social and email",
      budget: 90_000,
      spend: 55_000,
      reach: 46_000,
      engagement: 5_200,
      conversions: 133,
      status: "active",
    },
    {
      name: "GatherOS internal launch",
      objective: "Adoption across the company",
      channel: "Internal",
      budget: 0,
      spend: 0,
      reach: 18,
      engagement: 0,
      conversions: 0,
      status: "planning",
    },
  ];
  const campaignIds: string[] = [];
  for (const campaign of campaignSpecs) {
    const id = await ctx.db.insert("campaigns", {
      ...campaign,
      startDate: at(-60),
      endDate: at(80),
      createdAt: at(-65),
    });
    campaignIds.push(id as string);
  }
  const contentSpecs = [
    {
      title: "Summit 2026 programme announcement",
      channel: "LinkedIn",
      format: "Announcement",
      status: "approved",
      publishAt: at(3),
    },
    {
      title: "Speaker spotlight — Dr. Njoki Wainaina",
      channel: "Instagram",
      format: "Carousel",
      status: "review",
      publishAt: at(5),
    },
    {
      title: "Why we produce FuckUp Nights",
      channel: "Journal",
      format: "Long-form article",
      status: "approved",
      publishAt: at(-4),
    },
    {
      title: "Edition 04 final ticket call",
      channel: "Email",
      format: "Newsletter",
      status: "draft",
      publishAt: at(7),
    },
    {
      title: "Chairman's Dinner live social pack",
      channel: "X",
      format: "Live social",
      status: "approved",
      publishAt: today,
    },
  ];
  for (const content of contentSpecs) {
    await ctx.db.insert("marketingContent", {
      title: content.title,
      channel: content.channel,
      campaignId: campaignIds[0] as never,
      format: content.format,
      draft:
        content.status === "draft"
          ? "Draft body pending final review."
          : "Approved content copy stored with the content owner.",
      creatorId: uid,
      reviewerId: uid,
      approvalStatus: content.status,
      publishAt: content.publishAt,
      reach: content.status === "approved" ? 8_400 : undefined,
      engagement: content.status === "approved" ? 620 : undefined,
      clicks: content.status === "approved" ? 310 : undefined,
      registrations: content.status === "approved" ? 24 : undefined,
      createdAt: at(-18),
    });
  }

  // ── People & timesheets ─────────────────────────────────────────────────
  const peopleSpecs = [
    {
      name: "Achieng Odera",
      type: "director",
      roleTitle: "Founder & Managing Director",
      department: "Executive",
      status: "active",
    },
    {
      name: "Mercy Wambui",
      type: "employee",
      roleTitle: "Operations Manager",
      department: "Operations",
      status: "active",
    },
    {
      name: "Kevin Omondi",
      type: "employee",
      roleTitle: "Senior Event Producer",
      department: "Production",
      status: "active",
    },
    {
      name: "Nadia Hassan",
      type: "employee",
      roleTitle: "Finance Manager",
      department: "Finance",
      status: "active",
    },
    {
      name: "Joy Muthoni",
      type: "employee",
      roleTitle: "Business Development Manager",
      department: "Commercial",
      status: "active",
    },
    {
      name: "Samuel Kiptoo",
      type: "freelancer",
      roleTitle: "Technical Production Manager",
      department: "Production",
      status: "active",
    },
    {
      name: "Lucy Atieno",
      type: "freelancer",
      roleTitle: "Programme Curator",
      department: "Programme",
      status: "active",
    },
    {
      name: "Daniel Otieno",
      type: "contractor",
      roleTitle: "Risk & Compliance Advisor",
      department: "Governance",
      status: "active",
    },
    {
      name: "Grace Njeri",
      type: "freelancer",
      roleTitle: "Brand and Content Lead",
      department: "Marketing",
      status: "active",
    },
    {
      name: "Brian Ouma",
      type: "consultant",
      roleTitle: "Commercial Advisor",
      department: "Commercial",
      status: "inactive",
    },
  ];
  for (const person of peopleSpecs) {
    await ctx.db.insert("people", {
      ...person,
      email: `${person.name.toLowerCase().replace(/ /g, ".")}@thegathering.example`,
      phone: "+254 700 000 000",
      startDate: at(-600),
      rate: person.type === "employee" ? undefined : 35_000,
      skills:
        person.department === "Production"
          ? ["Event production", "Technical direction"]
          : ["Project delivery"],
      availability: person.status === "active" ? "Available" : "Unavailable",
      emergencyContact: "Recorded in HR file",
      notes:
        "Demonstration personnel record. Sensitive fields should be restricted in production.",
      createdAt: at(-400),
      createdBy: uid,
    });
  }

  // ── Assets ──────────────────────────────────────────────────────────────
  const assetSpecs = [
    {
      ref: "AST-001",
      name: "Sony FX6 cinema camera",
      category: "Camera",
      serial: "FX6-88213",
      cost: 620_000,
      availability: "assigned",
      assigned: "Grace Njeri",
    },
    {
      ref: "AST-002",
      name: "Sony FX6 cinema camera",
      category: "Camera",
      serial: "FX6-88214",
      cost: 620_000,
      availability: "available",
    },
    {
      ref: "AST-003",
      name: "Shure ULX-D wireless mic kit",
      category: "Audio",
      serial: "ULXD-441",
      cost: 310_000,
      availability: "assigned",
      assigned: "Samuel Kiptoo",
    },
    {
      ref: "AST-004",
      name: "Epson 12,000 lumen projector",
      category: "AV",
      serial: "EP-12000-3",
      cost: 280_000,
      availability: "maintenance",
      assigned: null,
    },
    {
      ref: "AST-005",
      name: 'MacBook Pro 16" (production)',
      category: "Computer",
      serial: "MBP-16-771",
      cost: 295_000,
      availability: "assigned",
      assigned: "Kevin Omondi",
    },
    {
      ref: "AST-006",
      name: 'MacBook Pro 14" (finance)',
      category: "Computer",
      serial: "MBP-14-772",
      cost: 210_000,
      availability: "assigned",
      assigned: "Nadia Hassan",
    },
    {
      ref: "AST-007",
      name: "GatherOS branded backdrop set",
      category: "Branded materials",
      serial: "BRD-SET-02",
      cost: 180_000,
      availability: "available",
    },
    {
      ref: "AST-008",
      name: "Round banquet tables (set of 10)",
      category: "Furniture",
      serial: "TBL-RND-10",
      cost: 240_000,
      availability: "available",
    },
  ];
  for (const asset of assetSpecs) {
    await ctx.db.insert("assets", {
      ref: asset.ref,
      name: asset.name,
      category: asset.category,
      serial: asset.serial,
      purchaseDate: at(-300),
      purchaseCost: asset.cost,
      condition: asset.availability === "maintenance" ? "Needs repair" : "Good",
      location: "Nairobi studio",
      assignedTo: asset.assigned ?? undefined,
      maintenanceSchedule: "Annual service",
      warrantyUntil: at(200),
      insurance: "Covered under company asset policy",
      availability: asset.availability,
      notes: "Demonstration asset record.",
      createdAt: at(-300),
      createdBy: uid,
    });
  }

  // ── Contracts ───────────────────────────────────────────────────────────
  const contractSpecs = [
    {
      ref: "CTR-001",
      title: "Safaricom Leadership Offsite agreement",
      type: "Client agreement",
      parties: ["The Gathering & Co.", "Safaricom PLC"],
      project: "PRJ-002",
      effective: at(-40),
      expiry: at(60),
      value: 4_600_000,
      status: "executed",
      approval: "approved",
      signature: "signed",
      confidentiality: "confidential",
    },
    {
      ref: "CTR-002",
      title: "EABC Summit partnership agreement",
      type: "Client agreement",
      parties: ["The Gathering & Co.", "East Africa Business Council"],
      project: "PRJ-001",
      effective: at(-80),
      expiry: at(21),
      value: 6_000_000,
      status: "executed",
      approval: "approved",
      signature: "signed",
      confidentiality: "confidential",
    },
    {
      ref: "CTR-003",
      title: "FuckUp Nights licence agreement",
      type: "Licensing agreement",
      parties: ["The Gathering & Co.", "FuckUp Nights Global"],
      project: "PRJ-003",
      effective: at(-400),
      expiry: at(38),
      value: 0,
      status: "executed",
      approval: "approved",
      signature: "signed",
      confidentiality: "restricted",
    },
    {
      ref: "CTR-004",
      title: "SoundCraft AV supplier framework",
      type: "Supplier agreement",
      parties: ["The Gathering & Co.", "SoundCraft AV"],
      project: null,
      effective: at(-200),
      expiry: at(30),
      value: 2_500_000,
      status: "executed",
      approval: "approved",
      signature: "signed",
      confidentiality: "standard",
    },
    {
      ref: "CTR-005",
      title: "British Council co-production MOU",
      type: "MOU",
      parties: ["The Gathering & Co.", "British Council Kenya"],
      project: null,
      effective: at(-90),
      expiry: at(180),
      value: 2_200_000,
      status: "executed",
      approval: "approved",
      signature: "signed",
      confidentiality: "standard",
    },
    {
      ref: "CTR-006",
      title: "Ministry of Tourism consultancy contract",
      type: "Client agreement",
      parties: ["The Gathering & Co.", "Ministry of Tourism"],
      project: "PRJ-006",
      effective: null,
      expiry: null,
      value: 3_200_000,
      status: "review",
      approval: "pending",
      signature: "not_sent",
      confidentiality: "confidential",
    },
    {
      ref: "CTR-007",
      title: "Alchemist venue hire agreement",
      type: "Venue agreement",
      parties: ["The Gathering & Co.", "The Alchemist"],
      project: "PRJ-003",
      effective: at(-30),
      expiry: at(12),
      value: 280_000,
      status: "executed",
      approval: "approved",
      signature: "signed",
      confidentiality: "standard",
    },
  ];
  for (const contract of contractSpecs) {
    await ctx.db.insert("contracts", {
      ref: contract.ref,
      title: contract.title,
      type: contract.type,
      parties: contract.parties,
      projectId: (contract.project
        ? projectIds[contract.project]
        : undefined) as never,
      effectiveDate: contract.effective ?? undefined,
      expiryDate: contract.expiry ?? undefined,
      value: contract.value,
      currency: "KES",
      renewalTerms: "Renew by written agreement 30 days before expiry.",
      approvalStatus: contract.approval,
      signatureStatus: contract.signature,
      ownerId: uid,
      confidentiality: contract.confidentiality,
      notes:
        "Demonstration contract record. No document is represented as executed unless signature status is signed.",
      status: contract.status,
      createdAt: at(-100),
      createdBy: uid,
    });
  }

  // ── Risk, incidents, compliance ─────────────────────────────────────────
  const riskSpecs = [
    {
      ref: "RSK-001",
      title: "Lead sponsor withdrawal before Summit",
      category: "Commercial",
      project: "PRJ-001",
      event: "EVT-002",
      likelihood: 3,
      impact: 5,
      mitigation:
        "Maintain two confirmed fallback sponsors and staged activation commitments.",
      status: "open",
    },
    {
      ref: "RSK-002",
      title: "Speaker travel disruption",
      category: "Programme",
      project: "PRJ-001",
      event: "EVT-002",
      likelihood: 3,
      impact: 3,
      mitigation:
        "Build one remote contribution contingency and confirm alternate flights.",
      status: "open",
    },
    {
      ref: "RSK-003",
      title: "Licence renewal not confirmed before Edition 05",
      category: "Legal / IP",
      project: "PRJ-003",
      event: "EVT-001",
      likelihood: 2,
      impact: 4,
      mitigation: "Licence renewal meeting scheduled 45 days before expiry.",
      status: "open",
    },
    {
      ref: "RSK-004",
      title: "Crowd management at KICC load-in",
      category: "Safety",
      project: "PRJ-001",
      event: "EVT-002",
      likelihood: 2,
      impact: 5,
      mitigation:
        "Joint safety plan with venue and Kilele Security; dedicated marshals.",
      status: "mitigated",
    },
    {
      ref: "RSK-005",
      title: "Ministry procurement approval delay",
      category: "Operational",
      project: "PRJ-006",
      event: null,
      likelihood: 4,
      impact: 3,
      mitigation: "Weekly escalation with client procurement lead.",
      status: "open",
    },
    {
      ref: "RSK-006",
      title: "Supplier concentration in AV category",
      category: "Procurement",
      project: null,
      event: null,
      likelihood: 3,
      impact: 3,
      mitigation: "Qualify two additional AV suppliers this quarter.",
      status: "open",
    },
  ];
  for (const risk of riskSpecs) {
    await ctx.db.insert("risks", {
      ref: risk.ref,
      title: risk.title,
      description:
        "Demonstration risk record maintained by the operations team.",
      category: risk.category,
      projectId: (risk.project ? projectIds[risk.project] : undefined) as never,
      eventId: (risk.event ? eventIds[risk.event] : undefined) as never,
      likelihood: risk.likelihood,
      impact: risk.impact,
      score: risk.likelihood * risk.impact,
      controls: "Controls documented in the event risk assessment.",
      mitigation: risk.mitigation,
      ownerId: uid,
      dueDate: at(14),
      residualScore: Math.max(1, risk.likelihood * risk.impact - 3),
      status: risk.status,
      createdAt: at(-20),
      createdBy: uid,
    });
  }
  await ctx.db.insert("incidents", {
    occurredAt: today + 16 * 60 * 60 * 1000,
    location: "Ballroom foyer",
    eventId: eventIds["EVT-004"] as never,
    type: "Minor medical",
    description:
      "Guest reported dizziness during registration. First aid administered.",
    personsInvolved: "One guest; details restricted",
    immediateResponse:
      "Guest escorted to first aid room; Oasis Event Medical assessed and cleared.",
    severity: "low",
    officerId: uid as never,
    evidence: "Incident log entry and medical note held securely.",
    correctiveActions:
      "Increase water stations in foyer; monitor queue temperature.",
    status: "closed",
    createdAt: today + 16 * 60 * 60 * 1000,
    createdBy: uid,
  });
  await ctx.db.insert("incidents", {
    occurredAt: at(-13),
    location: "Sarova Panafric",
    eventId: eventIds["EVT-005"] as never,
    type: "Technical failure",
    description:
      "Main projection source failed during opening session; backup HDMI source used.",
    personsInvolved: "Production team",
    immediateResponse:
      "Switched to backup source within 90 seconds; session continued.",
    severity: "medium",
    officerId: uid as never,
    evidence: "Technical report filed.",
    correctiveActions:
      "Add redundant playback source to standard AV checklist.",
    status: "closed",
    createdAt: at(-13),
    createdBy: uid,
  });

  const complianceSpecs = [
    {
      title: "Statutory annual return filing",
      category: "Company statutory",
      due: at(24),
      status: "upcoming",
    },
    {
      title: "VAT return — current period",
      category: "Tax",
      due: at(8),
      status: "upcoming",
    },
    {
      title: "Public liability insurance renewal",
      category: "Insurance",
      due: at(-2),
      status: "overdue",
    },
    {
      title: "Data protection annual review",
      category: "Data protection",
      due: at(45),
      status: "upcoming",
    },
    {
      title: "KICC event permit",
      category: "Event permit",
      due: at(50),
      status: "in_progress",
    },
    {
      title: "Fire safety certificate — studio",
      category: "Safety",
      due: at(70),
      status: "upcoming",
    },
  ];
  for (const item of complianceSpecs) {
    await ctx.db.insert("complianceItems", {
      title: item.title,
      category: item.category,
      dueDate: item.due,
      status: item.status,
      ownerId: uid,
      notes: "Deadline configurable in the compliance calendar.",
      recurrent: true,
      createdAt: at(-60),
    });
  }

  // ── M&E ─────────────────────────────────────────────────────────────────
  const indicatorSpecs = [
    {
      name: "Delegate satisfaction score",
      project: "PRJ-001",
      level: "outcome",
      baseline: 78,
      target: 85,
      current: 0,
      unit: "%",
      frequency: "Post-event",
    },
    {
      name: "Sponsorship revenue secured",
      project: "PRJ-001",
      level: "output",
      baseline: 2_500_000,
      target: 7_000_000,
      current: 1_850_000,
      unit: "KES",
      frequency: "Monthly",
    },
    {
      name: "New founder attendees at FuckUp Nights",
      project: "PRJ-003",
      level: "outcome",
      baseline: 60,
      target: 100,
      current: 64,
      unit: "people",
      frequency: "Per edition",
    },
    {
      name: "Creative businesses reporting new collaboration",
      project: "PRJ-005",
      level: "impact",
      baseline: 0,
      target: 30,
      current: 17,
      unit: "businesses",
      frequency: "Six-monthly",
    },
  ];
  for (const indicator of indicatorSpecs) {
    await ctx.db.insert("indicators", {
      name: indicator.name,
      projectId: projectIds[indicator.project] as never,
      level: indicator.level,
      baseline: indicator.baseline,
      target: indicator.target,
      current: indicator.current,
      unit: indicator.unit,
      dataSource: "Post-event survey and verified financial records",
      frequency: indicator.frequency,
      ownerId: uid,
      notes:
        "Demonstration indicator. Attendance alone is not treated as evidence of impact.",
      createdAt: at(-50),
    });
  }
  const evaluationSpecs = [
    {
      title: "Acacia Foundation Roundtable — participant evaluation",
      type: "participant",
      project: "PRJ-004",
      event: "EVT-005",
      status: "closed",
      responses: 34,
      averageScore: 4.6,
      due: at(-10),
    },
    {
      title: "Creative Industries Expo — client evaluation",
      type: "client",
      project: "PRJ-005",
      event: null,
      status: "closed",
      responses: 1,
      averageScore: 4.4,
      due: at(-40),
    },
    {
      title: "The Gathering Summit 2026 — sponsor evaluation",
      type: "sponsor",
      project: "PRJ-001",
      event: "EVT-002",
      status: "draft",
      responses: 0,
      due: at(80),
    },
  ];
  for (const evaluation of evaluationSpecs) {
    await ctx.db.insert("evaluations", {
      title: evaluation.title,
      type: evaluation.type,
      projectId: (evaluation.project
        ? projectIds[evaluation.project]
        : undefined) as never,
      eventId: (evaluation.event
        ? eventIds[evaluation.event]
        : undefined) as never,
      status: evaluation.status,
      responses: evaluation.responses,
      averageScore: evaluation.averageScore || undefined,
      dueDate: evaluation.due,
      notes: "Demonstration evaluation framework.",
      createdAt: at(-30),
    });
  }

  // ── Knowledge, SOPs, CMS ────────────────────────────────────────────────
  const documentSpecs = [
    {
      name: "Event production standard operating procedure",
      category: "Event production",
      folder: "Production",
      status: "approved",
      confidential: false,
      version: 4,
    },
    {
      name: "Supplier engagement and payment policy",
      category: "Finance",
      folder: "Finance",
      status: "approved",
      confidential: false,
      version: 2,
    },
    {
      name: "FuckUp Nights brand guidelines",
      category: "Intellectual property",
      folder: "Properties / FuckUp Nights",
      status: "approved",
      confidential: true,
      version: 3,
    },
    {
      name: "Data protection policy",
      category: "Risk and compliance",
      folder: "Governance",
      status: "approved",
      confidential: false,
      version: 2,
    },
    {
      name: "Summit 2026 sponsorship prospectus",
      category: "Business development",
      folder: "Summit 2026",
      status: "review",
      confidential: true,
      version: 1,
    },
    {
      name: "Event safety assessment template",
      category: "Templates",
      folder: "Templates",
      status: "approved",
      confidential: false,
      version: 2,
    },
    {
      name: "Employee handbook",
      category: "HR",
      folder: "People",
      status: "approved",
      confidential: true,
      version: 5,
    },
  ];
  for (const doc of documentSpecs) {
    await ctx.db.insert("documents", {
      name: doc.name,
      category: doc.category,
      folder: doc.folder,
      tags: [doc.category.toLowerCase(), doc.folder.toLowerCase()],
      ownerId: uid,
      approvalStatus: doc.status,
      reviewDate: at(120),
      version: doc.version,
      confidential: doc.confidential,
      notes:
        "Metadata record. Upload a file to attach the controlled document.",
      createdAt: at(-200),
      createdBy: uid,
    });
  }
  const sopSpecs = [
    {
      ref: "SOP-001",
      title: "Event production planning and approval",
      department: "Production",
      status: "approved",
      version: 3,
      effective: at(-100),
      review: at(80),
      purpose: "Define the mandatory planning sequence for every event.",
    },
    {
      ref: "SOP-002",
      title: "Supplier onboarding and due diligence",
      department: "Procurement",
      status: "approved",
      version: 2,
      effective: at(-160),
      review: at(20),
      purpose: "Ensure suppliers meet compliance and insurance requirements.",
    },
    {
      ref: "SOP-003",
      title: "Invoice approval and payment release",
      department: "Finance",
      status: "approved",
      version: 2,
      effective: at(-120),
      review: at(60),
      purpose: "Maintain segregation of duties across approvals and payments.",
    },
    {
      ref: "SOP-004",
      title: "Incident reporting and escalation",
      department: "Operations",
      status: "review",
      version: 1,
      effective: at(-10),
      review: at(170),
      purpose: "Record, escalate and close operational incidents.",
    },
  ];
  for (const sop of sopSpecs) {
    await ctx.db.insert("sops", {
      ref: sop.ref,
      title: sop.title,
      department: sop.department,
      purpose: sop.purpose,
      scope: "Applies to all company projects and events.",
      ownerId: uid,
      approverId: uid,
      version: sop.version,
      effectiveDate: sop.effective,
      reviewDate: sop.review,
      procedure:
        "1. Raise the requirement in GatherOS.\n2. Confirm required documents and approvals.\n3. Record the decision and attach evidence.\n4. Review at the scheduled date.",
      relatedForms:
        "Linked checklist and approval form in the knowledge library.",
      status: sop.status,
      changeHistory: "Demonstration version history.",
      createdAt: at(-200),
    });
  }
  const cmsSpecs = [
    {
      title: "The Gathering & Co. — home",
      type: "page",
      slug: "home",
      status: "published",
      department: "MKT",
      summary:
        "We design and produce gatherings that move people and business forward.",
      body: "Public homepage content managed from GatherOS.",
    },
    {
      title: "What we do",
      type: "service",
      slug: "what-we-do",
      status: "published",
      department: "COMM",
      summary: "Strategy, event design, production and partnership delivery.",
      body: "Service overview content.",
    },
    {
      title: "FuckUp Nights Nairobi",
      type: "property",
      slug: "fuckup-nights-nairobi",
      status: "published",
      department: "PROD",
      summary: "Real stories of failure, resilience and reinvention.",
      body: "Property page copy.",
    },
    {
      title: "Summit 2026 — save the date",
      type: "journal",
      slug: "summit-2026-save-the-date",
      status: "review",
      department: "MKT",
      summary: "The Gathering Summit returns in 2026.",
      body: "Draft announcement pending approval.",
    },
    {
      title: "Creative Industries Expo — case study",
      type: "case_study",
      slug: "creative-industries-expo",
      status: "approved",
      department: "MKT",
      summary: "A public platform for Nairobi's creative economy.",
      body: "Case study draft approved for publication.",
    },
  ];
  for (const entry of cmsSpecs) {
    await ctx.db.insert("cmsEntries", {
      title: entry.title,
      type: entry.type,
      slug: entry.slug,
      summary: entry.summary,
      body: entry.body,
      status: entry.status,
      departmentId: departmentIds[entry.department] as never,
      seoTitle: `${entry.title} · The Gathering & Co.`,
      seoDescription: entry.summary,
      publishedAt: entry.status === "published" ? at(-30) : undefined,
      updatedAt: now,
      authorId: uid,
    });
  }

  // ── Approvals, notifications, automations, audit ─────────────────────────
  await ctx.db.insert("approvals", {
    recordType: "expenses",
    recordId: expenseIds["EXP-005"],
    title: "EXP-005 — Summit content team retainer",
    amount: 380_000,
    status: "pending",
    createdAt: at(-1),
    dueDate: at(2),
  });
  await ctx.db.insert("approvals", {
    recordType: "purchaseOrders",
    recordId: poIds["PO-0001"],
    title: "PO-0001 — SoundCraft AV main stage package",
    amount: 1_780_000,
    status: "pending",
    createdAt: at(-2),
    dueDate: at(1),
  });

  await ctx.db.insert("meetings", {
    title: "Summit weekly production stand-up",
    date: at(-3),
    projectId: projectIds["PRJ-001"] as never,
    eventId: eventIds["EVT-002"] as never,
    attendees: ["Operations", "Production", "Programme", "Marketing"],
    agenda:
      "Programme lock, AV plan, sponsor confirmation, registration performance.",
    minutes:
      "Programme lock delayed by two days pending speaker confirmations. AV plan requires revised quote. Sponsor escalation assigned to commercial lead.",
    decisions:
      "Proceed with fallback sponsor conversation. AV budget variance to be reviewed by finance.",
    createdAt: at(-3),
    createdBy: uid,
  });
  await ctx.db.insert("meetings", {
    title: "Chairman's Dinner final operations briefing",
    date: at(-1),
    eventId: eventIds["EVT-004"] as never,
    attendees: [
      "Producer",
      "Technical director",
      "Guest experience",
      "Security",
    ],
    agenda:
      "Final run of show, VIP protocol, check-in readiness, incident escalation.",
    minutes:
      "All suppliers confirmed. Two VIP arrivals moved to 18:30. Comms channel tested.",
    decisions: "Run sheet version 2 approved for delivery.",
    createdAt: at(-1),
    createdBy: uid,
  });

  const peopleRows = await ctx.db.query("people").collect();
  const kevin = peopleRows.find((p) => p.name === "Kevin Omondi");
  const lucy = peopleRows.find((p) => p.name === "Lucy Atieno");
  const grace = peopleRows.find((p) => p.name === "Grace Njeri");
  if (kevin && lucy && grace) {
    await ctx.db.insert("timesheets", {
      personId: kevin._id,
      projectId: projectIds["PRJ-001"] as never,
      weekStarting: at(-7),
      hours: 46,
      status: "submitted",
      notes: "Summit production and site coordination.",
      createdAt: at(-6),
    });
    await ctx.db.insert("timesheets", {
      personId: lucy._id,
      projectId: projectIds["PRJ-001"] as never,
      weekStarting: at(-7),
      hours: 30,
      status: "approved",
      notes: "Programme curation and speaker liaison.",
      createdAt: at(-6),
    });
    await ctx.db.insert("timesheets", {
      personId: grace._id,
      projectId: projectIds["PRJ-003"] as never,
      weekStarting: at(-7),
      hours: 18,
      status: "draft",
      notes: "Edition 04 content and campaign production.",
      createdAt: at(-6),
    });
  }

  const notificationSpecs = [
    {
      type: "approval_request",
      title: "Two approvals are waiting",
      body: "EXP-005 and PO-0001 are in the approvals queue.",
      link: "/admin?tab=approvals",
      priority: "high",
    },
    {
      type: "event_milestone",
      title: "Chairman's Dinner is live today",
      body: "Run sheet is on version 2. Registration desk opens at 18:00.",
      link: "/events/" + eventIds["EVT-004"] + "/live",
      priority: "critical",
    },
    {
      type: "invoice_overdue",
      title: "INV-2026-013 is past due",
      body: "KES 3,500,000 outstanding. Run automations to raise a follow-up task.",
      link: "/finance",
      priority: "high",
    },
    {
      type: "licence_expiring",
      title: "FuckUp Nights licence expires in 38 days",
      body: "Review renewal conditions and reporting obligations.",
      link: "/properties",
      priority: "normal",
    },
    {
      type: "risk",
      title: "High residual risk on Summit",
      body: "Lead sponsor withdrawal remains the top commercial risk.",
      link: "/risk",
      priority: "high",
    },
  ];
  for (const notification of notificationSpecs) {
    await ctx.db.insert("notifications", {
      userId: userId as never,
      ...notification,
      priority: notification.priority,
      createdAt: at(-1),
    });
  }

  const automationSpecs = [
    {
      name: "Flag overdue invoices and raise follow-up",
      trigger: "invoice_overdue",
      action:
        "Mark invoice overdue, create a follow-up task and notify finance.",
      enabled: true,
    },
    {
      name: "Contract renewal warning",
      trigger: "contract_expiring",
      action: "Notify the operations lead 30 days before expiry.",
      enabled: true,
    },
    {
      name: "Event property licence warning",
      trigger: "licence_expiring",
      action: "Notify executives 45 days before licence expiry.",
      enabled: true,
    },
    {
      name: "Overdue compliance escalation",
      trigger: "deadline_passed",
      action: "Mark compliance items overdue and escalate to operations.",
      enabled: true,
    },
    {
      name: "Task due-soon reminder",
      trigger: "task_due",
      action: "Notify assignees for tasks due within three days.",
      enabled: true,
    },
  ];
  for (const rule of automationSpecs) {
    await ctx.db.insert("automationRules", {
      ...rule,
      channel: "in_app",
      runCount: 0,
      createdBy: uid as never,
      createdAt: at(-30),
    });
  }

  await ctx.db.insert("settings", {
    key: "company",
    value: {
      name: "The Gathering & Co.",
      country: "Kenya",
      baseCurrency: "KES",
      timezone: "Africa/Nairobi",
      taxLabel: "VAT",
      defaultTaxRate: 16,
    },
    updatedAt: now,
  });
  await ctx.db.insert("settings", {
    key: "approval_thresholds",
    value: { expense: 100_000, purchaseOrder: 500_000, invoice: 0 },
    updatedAt: now,
  });
  await ctx.db.insert("settings", {
    key: "demo_seed_version",
    value: 1,
    updatedAt: now,
  });

  const auditEntries = [
    "Workspace initialised with demonstration dataset.",
    "Role-based access foundation configured.",
    "Chart of accounts baseline configured.",
    "Automation rules imported and enabled.",
  ];
  for (const [i, summary] of auditEntries.entries()) {
    await ctx.db.insert("auditLogs", {
      actorName: "The Gathering & Co.",
      action: "seed",
      entity: "workspace",
      summary,
      createdAt: at(-4 + i * 0.1),
    });
  }
  await logAudit(ctx, {
    action: "workspace_created",
    entity: "workspace",
    summary:
      "GatherOS demonstration workspace created with linked records across all operating modules.",
    userId,
    name: "The Gathering & Co.",
  });

  // Lightweight activity history for the key records.
  for (const code of ["PRJ-001", "PRJ-003"]) {
    await ctx.db.insert("activities", {
      recordType: "projects",
      recordId: projectIds[code],
      type: "created",
      summary: "Project record established in GatherOS.",
      actorName: "The Gathering & Co.",
      createdAt: at(-60),
    });
    await ctx.db.insert("activities", {
      recordType: "projects",
      recordId: projectIds[code],
      type: "updated",
      summary: "Budget and delivery plan reviewed by the project lead.",
      actorName: "Operations",
      createdAt: at(-7),
    });
  }

  return true;
}
