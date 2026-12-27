/**
 * Shared Studio content. Kept free of React and Convex imports so the same
 * defaults can seed the database and render before a deployment has been seeded.
 */

export type StudioBlock = {
  id: string;
  type: string;
  visible: boolean;
  eyebrow?: string;
  title?: string;
  body?: string;
  imageUrl?: string;
  imageAlt?: string;
  watermark?: boolean;
  items?: Array<Record<string, string>>;
  actions?: Array<{ label: string; href: string }>;
  settings?: Record<string, string | number | boolean>;
};

export type StudioPage = {
  title: string;
  slug: string;
  kind: "landing" | "public" | "internal";
  status: "draft" | "published" | "archived";
  seoTitle: string;
  seoDescription: string;
  showInNav: boolean;
  showInFooter: boolean;
  visibility: "public" | "signed_in";
  roles: string[];
  sections: StudioBlock[];
  version: number;
  updatedAt: number;
};

export type StudioTheme = {
  navy: string;
  green: string;
  deepNavy: string;
  paper: string;
  sand: string;
  radius: string;
  darkMode: boolean;
};

export type WatermarkPlacement =
  | "landing_os"
  | "sign_in"
  | "portal"
  | "empty_states"
  | "reports"
  | "about"
  | "signing";

export type WatermarkSettings = {
  enabled: boolean;
  opacity: number;
  size: number;
  position: "centre" | "bottom-right" | "behind-heading";
  placements: Record<WatermarkPlacement, boolean>;
};

export type StudioOrgSettings = {
  organisationName: string;
  tagline: string;
  hashtag: string;
  contactEmail: string;
  contactPhone: string;
  instagram: string;
  linkedin: string;
  defaultSeoTitle: string;
  defaultSeoDescription: string;
};

export const BRAND = {
  navy: "#1F3954",
  green: "#33CC7A",
  deepNavy: "#172C42",
  paper: "#FAF6F0",
  sand: "#EFE7DC",
} as const;

export const BRAND_TAGLINE = "Good things happen when people come together.";
export const BRAND_HASHTAG = "#TheGatheringAndCo";

export const DEFAULT_THEME: StudioTheme = {
  navy: BRAND.navy,
  green: BRAND.green,
  deepNavy: BRAND.deepNavy,
  paper: BRAND.paper,
  sand: BRAND.sand,
  radius: "18px",
  darkMode: true,
};

export const DEFAULT_WATERMARK: WatermarkSettings = {
  enabled: true,
  opacity: 5,
  size: 260,
  position: "bottom-right",
  placements: {
    landing_os: true,
    sign_in: true,
    portal: true,
    empty_states: true,
    reports: true,
    about: true,
    signing: true,
  },
};

export const DEFAULT_ORG: StudioOrgSettings = {
  organisationName: "The Gathering & Co.",
  tagline: BRAND_TAGLINE,
  hashtag: BRAND_HASHTAG,
  contactEmail: "hello@thegatheringandco.online",
  contactPhone: "",
  instagram: "",
  linkedin: "",
  defaultSeoTitle: "GatherOS · The Gathering & Co.",
  defaultSeoDescription:
    "The internal workspace where The Gathering & Co. plans events and projects, manages people, partners and suppliers, and keeps everything in one place.",
};

export const ROLE_CARDS = [
  {
    title: "Volunteer and event crew",
    body: "See your shifts, check in on event day, find the run sheet and log your hours.",
  },
  {
    title: "Social Media & Marketing",
    body: "Plan campaigns, track enquiries and registrations, and keep the website content current.",
  },
  {
    title: "Business Development",
    body: "Follow enquiries and opportunities, move deals forward and hand won work to delivery.",
  },
  {
    title: "Personnel Management",
    body: "Welcome new people, keep profiles and documents up to date, and track onboarding.",
  },
  {
    title: "Operations",
    body: "Coordinate projects, suppliers, venues, equipment and the details that make an event work.",
  },
  {
    title: "Finance",
    body: "Manage budgets, invoices, payments and expenses against the work actually delivered.",
  },
  {
    title: "Production & Communications",
    body: "Build run sheets, manage speakers and guests, and keep everyone aligned on event day.",
  },
  {
    title: "Leadership",
    body: "See delivery health, cash position, risk and decisions that need attention across the company.",
  },
];

export const MODULE_TABLE = [
  ["Overview", "Your tasks, calendar, documents and announcements for the day.", "Everyone"],
  ["Calendar", "Personal and team dates, event milestones and task deadlines.", "Everyone"],
  ["Business Development", "Enquiries, opportunities, proposals and tenders.", "BD, Leadership"],
  ["Clients & CRM", "Client organisations, contacts and account history.", "BD, Leadership, Finance"],
  ["Sponsors & Partnerships", "Sponsor packages, partner agreements and deliverables.", "BD, Leadership"],
  ["Projects", "Scope, milestones, budgets and delivery health.", "Operations, Production, Leadership"],
  ["Events & Production", "Event plans, sessions, run sheets, crew and live operations.", "Production, Operations, Crew"],
  ["Event Properties", "Recurring event brands, editions and licensing.", "Production, Leadership"],
  ["Speakers & Talent", "Speaker briefs, confirmations and presentation status.", "Production, Marketing"],
  ["Finance", "Budgets, invoices, payments, expenses and receivables.", "Finance, Leadership"],
  ["Procurement", "Purchase requests, quotes and purchase orders.", "Operations, Finance"],
  ["Suppliers & Venues", "Supplier records, rates, compliance and venue details.", "Operations, Production"],
  ["Guests & Registration", "Guest lists, tickets, approvals and check-in.", "Production, Marketing, Crew"],
  ["Social & comms", "What Social Studio sends: published and scheduled posts, and campaigns.", "Marketing, Creative"],
  ["Stakeholder portals", "Private links for clients and suppliers to see agreed updates.", "BD, Operations"],
  ["People & Workforce", "Team profiles, contractors, availability and timesheets.", "Personnel, Operations"],
  ["Assets & Inventory", "Equipment, locations, maintenance and availability.", "Operations, Production"],
  ["Contracts & Legal", "Agreements, signatures, renewals and obligations.", "Leadership, Finance, BD"],
  ["Risk & Compliance", "Risks, incidents and compliance actions.", "Leadership, Operations"],
  ["Approvals", "Decisions waiting on a named person or role.", "Managers, Leadership"],
  ["Monitoring & Evaluation", "Indicators, surveys and learning after delivery.", "Leadership, M&E"],
  ["Knowledge & Documents", "Policies, guides, starter documents and signatures.", "Everyone"],
  ["Reports", "Delivery, financial and audit reporting.", "Leadership, Finance, Managers"],
  ["Intelligence", "Decision support and scenario planning.", "Leadership"],
  ["GatherOS Assistant", "Ask questions about the records you can already see.", "Everyone with access"],
  ["CMS & Departments", "Website content, departments and access approvals.", "Marketing, Super Administrator"],
  ["Page builder", "Brand, public pages, theme and organisation-wide wording.", "Super Administrator"],
];

export const FAQ_ITEMS = [
  {
    q: "Who can see my information?",
    a: "Your profile is visible to the team that needs it to work with you. Records such as finance, contracts, personnel notes and private calendar entries are limited by role and department. Permissions are checked by the server, not only hidden in the screen.",
  },
  {
    q: "Why can I not open every module?",
    a: "GatherOS shows you the parts of the workspace your role needs. If something is missing, ask your manager or a Super Administrator to review your access.",
  },
  {
    q: "What happens after I sign in for the first time?",
    a: "You complete your profile, check your calendar, read the starter documents in the Knowledge Hub and find your department page. Your welcome tour points to each step and can be replayed from your profile menu.",
  },
  {
    q: "How do I get event-day information?",
    a: "Open the event record. Your assigned shifts, run sheet, check-in screen and live updates are in the same place, and the event-day screens are designed for a phone.",
  },
  {
    q: "Where does website activity go?",
    a: "Enquiries, applications and registrations arrive from the website into GatherOS. The Knowledge Hub holds documents and signatures. The work itself stays in GatherOS.",
  },
];

export const GLOSSARY_TERMS = [
  ["Edition", "One year or occurrence of a recurring event property."],
  ["Run sheet", "The timed plan for event day, including owners and cues."],
  ["Knowledge Hub", "The separate library for company documents, policies and signatures."],
  ["Portal", "A private link that lets a client or supplier see agreed updates without a full account."],
  ["Registration", "A guest's place on an event list. A registration is not a confirmed payment."],
  ["Shift", "A block of event work assigned to a volunteer or crew member."],
];

export const FIRST_DAY_STEPS = [
  "Sign in with your work email.",
  "Wait for access approval if you are new.",
  "Complete your profile and add a phone number.",
  "Check your calendar for the week.",
  "Read and sign your starter documents in the Knowledge Hub.",
  "Find your department page and say hello.",
];

export const EVENT_FLOW = [
  "Enquiry",
  "Partner or client",
  "Project",
  "Event plan",
  "Guests and registrations",
  "Event day",
  "Report",
];

const now = 0;

export const DEFAULT_LANDING_PAGE: StudioPage = {
  title: "Welcome to GatherOS",
  slug: "home",
  kind: "landing",
  status: "published",
  seoTitle: "GatherOS · The Gathering & Co.",
  seoDescription:
    "The internal workspace for The Gathering & Co. Plan events and projects, manage people, partners and suppliers, and keep everything in one place.",
  showInNav: false,
  showInFooter: false,
  visibility: "public",
  roles: [],
  version: 1,
  updatedAt: now,
  sections: [
    {
      id: "hero",
      type: "hero",
      visible: true,
      eyebrow: "The Gathering & Co. · Internal workspace",
      title: "The place where our work comes together.",
      body: "GatherOS is our internal workspace. We use it to plan events and projects, manage people, partners and suppliers, and keep everything in one place.",
      actions: [
        { label: "Sign in to GatherOS", href: "/auth?returnTo=/dashboard" },
        { label: "See what you will use", href: "#roles" },
      ],
      settings: { layout: "split" },
    },
    {
      id: "what-is-gatheros",
      type: "text_image",
      visible: true,
      eyebrow: "Start here",
      title: "What GatherOS is",
      body: "GatherOS is The Gathering & Co.'s internal workspace. It is where we plan events and projects, manage people, partners and suppliers, and keep the work in one place instead of spread across chats, sheets and email. You do not need to learn every module. You only need the parts that belong to your role.",
      watermark: true,
      settings: { points: "One shared record|A clear next step|Your work, in your role" },
    },
    {
      id: "why-we-use-it",
      type: "feature_grid",
      visible: true,
      eyebrow: "Why we use it",
      title: "One place instead of five.",
      body: "Everyone works from the same current information, which means fewer repeated questions and fewer lost details.",
      items: [
        { title: "One shared version", body: "The event plan, guest list and budget are not separate copies in different inboxes." },
        { title: "The right view", body: "You see what your role needs, without wading through the rest of the company." },
        { title: "A clear handover", body: "A won deal, a new event and a new person all carry their details forward." },
        { title: "Work you can find", body: "Tasks, documents and decisions stay attached to the record they belong to." },
      ],
    },
    {
      id: "roles",
      type: "role_cards",
      visible: true,
      eyebrow: "What you will use it for",
      title: "Your role has a starting point.",
      body: "These are the everyday jobs each part of the team does in GatherOS.",
      items: ROLE_CARDS.map((role) => ({ title: role.title, body: role.body })),
    },
    {
      id: "event-flow",
      type: "how_it_works",
      visible: true,
      eyebrow: "From first message to final report",
      title: "How an event moves through GatherOS",
      body: "Every stage keeps the same record and the same context, so nothing has to be rebuilt from scratch.",
      items: EVENT_FLOW.map((step) => ({ title: step })),
    },
    {
      id: "modules",
      type: "module_table",
      visible: true,
      eyebrow: "The modules in plain words",
      title: "What each part of GatherOS is for",
      body: "You will not use all of these. Your role decides what you can open.",
      items: MODULE_TABLE.map(([module, purpose, who]) => ({
        title: module,
        body: purpose,
        meta: who,
      })),
    },
    {
      id: "first-day",
      type: "timeline",
      visible: true,
      eyebrow: "Your first day",
      title: "Six small steps to get settled.",
      body: "You can take these at your own pace. Your welcome tour will point to each one.",
      items: FIRST_DAY_STEPS.map((step) => ({ title: step })),
    },
    {
      id: "how-it-connects",
      type: "text_image",
      visible: true,
      eyebrow: "How it connects",
      title: "The website brings work in. The Knowledge Hub keeps the paperwork. GatherOS is where the work happens.",
      body: "When someone enquires, applies or registers on our website, the information arrives in GatherOS. Our policies, guides and signed starter documents live in the Knowledge Hub. The event plan, project, tasks and conversations stay here, with the people doing the work.",
      watermark: true,
      settings: { points: "Website|Enquiries, applications and registrations|Knowledge Hub|Documents, policies and signatures|GatherOS|Planning, delivery and the record" },
    },
    {
      id: "privacy",
      type: "text_image",
      visible: true,
      eyebrow: "Your information and privacy",
      title: "You can see what your role needs. Nothing more.",
      body: "Your profile is available to the team that needs it to work with you. Finance, personnel, contracts and private calendar entries are limited to the roles responsible for them. Access is checked on the server each time, so hiding a button is not what keeps a record private. If you think you need more access, ask your manager or a Super Administrator.",
      settings: { points: "Role-based access|Department boundaries|Private calendar entries|Audited changes" },
    },
    {
      id: "glossary-faq",
      type: "faq",
      visible: true,
      eyebrow: "Glossary and questions",
      title: "A few words you will hear.",
      body: "Plain explanations for the terms that come up most often.",
      items: FAQ_ITEMS.map((item) => ({ title: item.q, body: item.a })),
      settings: { glossary: GLOSSARY_TERMS.map(([term, meaning]) => `${term}|${meaning}`).join("\n") },
    },
    {
      id: "admin-notes",
      type: "text_image",
      visible: true,
      eyebrow: "For administrators",
      title: "Technical controls",
      body: "Server-enforced permissions, relational records and audit history support the plain-language workflow above. Administrators can manage roles, departments, access approvals, integrations and the Studio from inside GatherOS.",
      settings: { collapsible: true, points: "Role and department permissions|Immutable audit history|Connected Knowledge Hub|Website and registration sync" },
    },
    {
      id: "sign-in",
      type: "cta",
      visible: true,
      eyebrow: "Ready when you are",
      title: "Good things happen when people come together.",
      body: "Sign in to see your tasks, calendar, documents and department.",
      actions: [{ label: "Sign in to GatherOS", href: "/auth?returnTo=/dashboard" }],
    },
  ],
};

export const DEFAULT_INTERNAL_PAGES: StudioPage[] = [
  {
    title: "How to use GatherOS",
    slug: "how-to-use-gatheros",
    kind: "internal",
    status: "published",
    seoTitle: "How to use GatherOS",
    seoDescription: "A short guide for new team members.",
    showInNav: true,
    showInFooter: false,
    visibility: "signed_in",
    roles: [],
    version: 1,
    updatedAt: now,
    sections: [
      {
        id: "guide-intro",
        type: "hero",
        visible: true,
        eyebrow: "Guide",
        title: "A short guide to your first week.",
        body: "Start with the six steps on the home page. This guide explains where to find the things you will need most often.",
      },
      {
        id: "guide-body",
        type: "how_it_works",
        visible: true,
        title: "Where things live",
        items: [
          { title: "Your home page", body: "Tasks, calendar, documents and announcements." },
          { title: "Your department page", body: "The people, systems and content owned by your team." },
          { title: "Knowledge Hub", body: "Policies, guides and starter documents to read or sign." },
          { title: "Your profile menu", body: "Replay the welcome tour and change your notification preferences." },
        ],
      },
    ],
  },
];

export const STUDIO_BLOCK_LIBRARY = [
  ["hero", "Hero", "A strong opening with a headline, introduction and actions."],
  ["text_image", "Text + image", "A focused explanation with optional image or key points."],
  ["feature_grid", "Feature grid", "A set of short benefits or capabilities."],
  ["how_it_works", "How it works", "Numbered steps in a simple flow."],
  ["role_cards", "Role cards", "What different roles use GatherOS for."],
  ["module_table", "Module explainer table", "Module, purpose and audience in a table."],
  ["timeline", "Timeline / flow", "A horizontal or vertical sequence."],
  ["faq", "FAQ", "Questions and answers."],
  ["glossary", "Glossary", "Terms and plain-language definitions."],
  ["video", "Video embed", "An embedded video with a title and caption."],
  ["quote", "Quote", "A short quotation or testimonial."],
  ["cta", "Call to action", "A clear closing action."],
  ["contact", "Contact", "Contact details and a short invitation."],
] as const;

export function newBlock(type: string): StudioBlock {
  const id = `${type}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const base: StudioBlock = {
    id,
    type,
    visible: true,
    eyebrow: "",
    title:
      STUDIO_BLOCK_LIBRARY.find(([key]) => key === type)?.[1] ?? "New section",
    body: "",
    items: [],
    actions: [],
    settings: {},
  };
  if (type === "cta") {
    base.actions = [{ label: "Sign in to GatherOS", href: "/auth?returnTo=/dashboard" }];
  }
  return base;
}
