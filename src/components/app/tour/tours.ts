/**
 * Guided tours of GatherOS. Each step can open a page and point at part of the screen
 * (an element with a matching data-tour attribute). If that part isn't on screen, for example
 * on a phone, the step is shown in the middle of the screen instead, or skipped for menu items.
 * A tour with a module only appears for people whose role can open that module.
 */
export type TourStep = {
  route?: string;
  target?: string;
  title: string;
  body: string;
};

export type Tour = {
  id: string;
  title: string;
  summary: string;
  minutes: number;
  /** Module the person must be able to open (from their access map). */
  module?: string;
  /** Offered on the last step. */
  next?: string;
  steps: TourStep[];
};

const HEADER = '[data-tour="page-header"]';
const ACTIONS = '[data-tour="page-actions"]';
const MAIN = '[data-tour="main"]';
const nav = (module: string) => `[data-tour="nav-${module}"]`;

export const TOURS: Tour[] = [
  {
    id: "welcome",
    title: "Welcome to GatherOS",
    summary: "Your modules, search, page help, notifications and your profile.",
    minutes: 2,
    next: "my-day",
    steps: [
      { route: "/dashboard", title: "Welcome to GatherOS", body: "GatherOS is where The Gathering & Co. runs its work: clients, projects, events, guests, suppliers, money and people. This short tour shows you around. You can leave at any time and replay it from the Help menu." },
      { target: '[data-tour="nav"]', title: "Your modules", body: "Everything you can use is in this menu, grouped by Command, Commercial, Delivery, Finance & supply, Engagement, Governance and Intelligence. You only see the modules your role can open." },
      { target: '[data-tour="menu"]', title: "The menu on a small screen", body: "On a phone or narrow window, your modules are behind this button." },
      { target: '[data-tour="search"]', title: "Search and jump", body: "Find any record or go straight to a module. Press Ctrl + K (or ⌘ K on a Mac) from anywhere." },
      { target: '[data-tour="page-help"]', title: "What is this page?", body: "Every module has a short explanation of what it's for and how to use it. Press this whenever you're unsure." },
      { target: '[data-tour="notifications"]', title: "Notifications", body: "Tasks assigned to you, approvals waiting for you, mentions and updates on the records you follow." },
      { target: '[data-tour="account"]', title: "Your profile", body: "Update your name, title and phone, change the theme and sign out." },
      { target: '[data-tour="help"]', title: "Help is always here", body: "Open this menu to take any tour again. Carry straight on with \"Your day in GatherOS\", or finish here." },
    ],
  },
  {
    id: "my-day",
    title: "Your day in GatherOS",
    summary: "Your overview, calendar, notifications and the assistant.",
    minutes: 1,
    steps: [
      { route: "/dashboard", target: MAIN, title: "Your overview", body: "What needs you today: your tasks, upcoming events and deadlines, and anything waiting for your approval." },
      { route: "/calendar", target: HEADER, title: "Your calendar", body: "What you're expected to do and when, from GatherOS and the Knowledge Hub together: events, tasks, milestones, meetings, approvals and documents to sign. You can subscribe to it from your own calendar app." },
      { route: "/notifications", target: HEADER, title: "Notifications", body: "Personal, position-based and approval updates. Your read state is yours alone." },
      { route: "/assistant", target: HEADER, title: "GatherOS Assistant", body: "Ask about projects, cash, events, sponsors and properties in plain words. Answers only use records your role can open, with links back to them." },
    ],
  },
  {
    id: "events",
    title: "Running an event",
    summary: "Event records, the planning workspace and the live command view.",
    minutes: 2,
    module: "events",
    steps: [
      { route: "/events", target: nav("events"), title: "Events & Production", body: "Every event we deliver lives here, linked to its project and budget." },
      { target: HEADER, title: "Event operations", body: "Each event has a stage, a planning workspace, a programme, a run sheet and a live command view." },
      { target: ACTIONS, title: "Add an event", body: "Where your role allows, create a new event here. Link it to its project so costs and tasks roll up correctly." },
      { target: MAIN, title: "Open an event", body: "Inside an event, the tabs take you through Overview, Plan, Programme, Run sheet, Speakers, Guests, Commercial, Risks, Report and Activity. Work through them roughly in that order." },
      { route: "/volunteers", target: HEADER, title: "Volunteers and crew", body: "Shifts, sign-ups, check-in and out on the day, logged hours and thank-you notes. Volunteers see their own shifts; managers see the whole event." },
      { route: "/guests", target: HEADER, title: "Guests and registration", body: "Registration, tickets, approvals and check-in on one record. On the day, use the event's live command view to check people in." },
    ],
  },
  {
    id: "projects",
    title: "Projects and tasks",
    summary: "Project records, tasks, milestones and delivery health.",
    minutes: 1,
    module: "projects",
    steps: [
      { route: "/projects", target: nav("projects"), title: "Projects", body: "Commissioned work and internal initiatives." },
      { target: HEADER, title: "Project delivery", body: "Each project brings its tasks, milestones, risks, budget and delivery health together on one record." },
      { target: MAIN, title: "Keep it current", body: "Open a project to update tasks and milestones. Assigned tasks appear on each person's overview and calendar, so keeping them current keeps everyone in step." },
    ],
  },
  {
    id: "clients-partners",
    title: "Clients, sponsors and partners",
    summary: "The CRM, sponsorship pipeline and business development.",
    minutes: 1,
    module: "crm",
    steps: [
      { route: "/crm", target: HEADER, title: "Clients & CRM", body: "One record for every client and contact, with their projects, proposals, invoices and activity attached." },
      { target: ACTIONS, title: "Add a client or contact", body: "Add the organisation first, then its people. Log calls and meetings on the record so anyone picking it up knows where things stand." },
      { route: "/sponsors", target: HEADER, title: "Sponsors & Partnerships", body: "The sponsor pipeline, packages and benefit delivery. In-kind support is tracked but never counted as cash." },
    ],
  },
  {
    id: "money",
    title: "Money and purchasing",
    summary: "Budgets, invoices, expenses and purchase requests.",
    minutes: 1,
    module: "finance",
    steps: [
      { route: "/finance", target: HEADER, title: "Finance", body: "Project budgets, invoices, payments, expenses and approvals, for management reporting. Statutory accounts stay in the accounting platform." },
      { route: "/procurement", target: HEADER, title: "Procurement", body: "Purchase requests go from budget check through quotation, approval, purchase order and delivery. Orders above the set threshold go to the approval queue." },
    ],
  },
  {
    id: "documents",
    title: "Documents and knowledge",
    summary: "Controlled documents in GatherOS and their link to the Knowledge Hub.",
    minutes: 1,
    module: "knowledge",
    steps: [
      { route: "/knowledge", target: HEADER, title: "Knowledge & Documents", body: "Controlled documents, versions and SOPs. Each upload creates a new version and an audit entry; confidential files are checked against your role." },
      { target: MAIN, title: "GatherOS and the Knowledge Hub", body: "Day-to-day work happens in GatherOS. Policies, agreements, templates and documents to sign live in the Knowledge Hub at hub.thegatheringandco.online, with the same company email." },
    ],
  },
  {
    id: "admin",
    title: "Administration",
    summary: "People's access, approvals, audit and settings.",
    minutes: 1,
    module: "admin",
    steps: [
      { route: "/admin", target: HEADER, title: "Administration", body: "Users and their access, approvals, the audit log, automations, settings and connections to the Hub and website." },
      { target: MAIN, title: "Giving someone access", body: "Under Users, approve access requests and set each person's role and department. A person only sees the modules their role allows." },
    ],
  },
  {
    id: "studio",
    title: "Studio (Super Administrator)",
    summary: "Brand, public pages, theme and the welcome text.",
    minutes: 1,
    module: "studio",
    steps: [
      { route: "/app/studio", target: HEADER, title: "Page builder", body: "The control room for the brand, public pages, theme, organisation wording and the public face of GatherOS." },
      { target: MAIN, title: "Edit the welcome", body: "The welcome title and introduction at the start of the Welcome tour, and the \"What is this page?\" texts, are edited here." },
    ],
  },
];

export function toursFor(access?: Record<string, { read: boolean }>) {
  return TOURS.filter((tour) => !tour.module || Boolean(access?.[tour.module]?.read));
}
