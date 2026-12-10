/**
 * Step guides for each team. Every step points at the page that does the work, so a
 * person can read the instruction and click straight through to it.
 *
 * `module` on a step is the access module it needs (see convex/lib/access.ts).
 * Steps without a module are always shown. "approvals" is checked against canApprove.
 */

export type GuideStep = {
  /** What the person does. */
  title: string;
  /** How to do it, in one or two short sentences. */
  detail: string;
  /** Page that carries out the step. */
  to?: string;
  /** Access module the page needs. */
  module?: string;
  /** Text on the button that opens the page. */
  action?: string;
  /** This step happens in one of our other platforms, not in GatherOS. */
  elsewhere?: string;
};

export type TeamGuide = {
  id: string;
  team: string;
  code: string;
  summary: string;
  steps: GuideStep[];
};

export const START_HERE: TeamGuide = {
  id: "start",
  team: "Start here",
  code: "START",
  summary:
    "Five short steps that apply to everyone. Do these once, then open your team's guide.",
  steps: [
    {
      title: "Sign in with your work email",
      detail:
        "Enter your work email on the sign-in page. GatherOS sends a one-time code to that inbox. Type the code to continue.",
      to: "/auth",
      action: "Open sign-in",
    },
    {
      title: "Wait for your role",
      detail:
        "A new account has no access. The first account becomes the super administrator. Everyone else sees a waiting screen until an administrator assigns a role. The screen updates on its own.",
      to: "/dashboard",
      action: "Open the workspace",
    },
    {
      title: "Check your name, title and department",
      detail:
        "Open the account menu at the top right, then My profile. Your name appears on approvals and audit entries, so keep it correct. Only an administrator can change your department.",
    },
    {
      title: "Learn the search bar",
      detail:
        "Press Command and K, or Control and K, to search records and pages from anywhere. Type a client, a project or a page name and press Enter.",
      action: "Tip only",
    },
    {
      title: "Connect the Knowledge Hub",
      detail:
        "An administrator does this once. Open Administration, then Settings, then Connections. Create the key, paste the Hub's address and key, and choose Connect and sync. People, documents and signatures then move between the two systems on their own. Use Sync now whenever a full send is needed.",
      to: "/admin?tab=settings",
      module: "admin",
      action: "Open connections",
    },
    {
      title: "Open your team's guide",
      detail:
        "Choose your team on the guides page. Each step links to the page where the work happens.",
      to: "/guides",
      action: "Choose a team",
    },
  ],
};

export const TEAM_GUIDES: TeamGuide[] = [
  {
    id: "exec",
    team: "Executive Office",
    code: "EXEC",
    summary:
      "Company picture, decisions, board reporting and cross-company accountability.",
    steps: [
      {
        title: "Read the company picture each morning",
        detail:
          "The overview shows delivery signals, money in and out, and alerts that need a decision.",
        to: "/dashboard",
        module: "overview",
        action: "Open overview",
      },
      {
        title: "Clear the approval queue",
        detail:
          "Invoices, expenses, purchase orders, proposals and contracts wait here. You cannot approve a request you raised yourself.",
        to: "/admin?tab=approvals",
        module: "approvals",
        action: "Open approvals",
      },
      {
        title: "Open the performance pack",
        detail:
          "Reports show pipeline, delivery, finance and workforce in one place. Export a CSV when the board asks for numbers.",
        to: "/reports",
        module: "reports",
        action: "Open reports",
      },
      {
        title: "Test a decision before you make it",
        detail:
          "Decision intelligence compares options against the records in the system, so a choice is tied to evidence.",
        to: "/intelligence",
        module: "reports",
        action: "Open decision intelligence",
      },
      {
        title: "Review who can do what",
        detail:
          "The control centre holds access scopes, delegations and the access review. Check it once a quarter.",
        to: "/controls",
        module: "admin",
        action: "Open control centre",
      },
    ],
  },
  {
    id: "ops",
    team: "Operations",
    code: "OPS",
    summary:
      "Operating rhythm, delivery health, event readiness and cross-team coordination.",
    steps: [
      {
        title: "Start with today's calendar",
        detail:
          "Your tasks, milestones, meetings, invoices and deadlines come from GatherOS and the Knowledge Hub together. Filter the source at the top.",
        to: "/calendar",
        module: "calendar",
        action: "Open calendar",
      },
      {
        title: "Check delivery health",
        detail:
          "Projects shows what is late, what is at risk and who leads each piece of work. Open a project to see its tasks and budget.",
        to: "/projects",
        module: "projects",
        action: "Open projects",
      },
      {
        title: "Prepare an event",
        detail:
          "Events holds the plan: venue, programme, suppliers, budget and readiness. Set the status to confirmed only when the plan is complete.",
        to: "/events",
        module: "events",
        action: "Open events",
      },
      {
        title: "Run the event day",
        detail:
          "Open the event and choose the live view. It carries check-in, incidents and announcements for the day.",
        to: "/events",
        module: "events",
        action: "Open the event list",
      },
      {
        title: "Log a risk before it grows",
        detail:
          "Add the risk with likelihood and impact, then name an owner. Risks with a high score appear on the overview.",
        to: "/risk",
        module: "risk",
        action: "Open risk register",
      },
    ],
  },
  {
    id: "prod",
    team: "Production",
    code: "PROD",
    summary:
      "Technical production, venues, suppliers, talent, assets and event records.",
    steps: [
      {
        title: "Open the event you are producing",
        detail:
          "The event record is the single file for the job. Read the brief, the venue and the programme before you order anything.",
        to: "/events",
        module: "events",
        action: "Open events",
      },
      {
        title: "Book the venue and the suppliers",
        detail:
          "Suppliers and venues holds contacts, rate cards, compliance documents and past work. Add a new supplier from here.",
        to: "/suppliers",
        module: "suppliers",
        action: "Open suppliers",
      },
      {
        title: "Confirm speakers and talent",
        detail:
          "Add each speaker with their session, travel needs and readiness. The talent record feeds the published programme.",
        to: "/talent",
        module: "talent",
        action: "Open talent",
      },
      {
        title: "Reserve the equipment",
        detail:
          "Assets shows what you own, what is out and what needs repair. Reserve items against the event so the dates do not clash.",
        to: "/assets",
        module: "assets",
        action: "Open assets",
      },
      {
        title: "Raise the spend through procurement",
        detail:
          "Send purchase requests here. They reach Finance for approval and become purchase orders. Do not pay a supplier directly.",
        to: "/procurement",
        module: "procurement",
        action: "Open procurement",
      },
    ],
  },
  {
    id: "comm",
    team: "Commercial & Partnerships",
    code: "COMM",
    summary:
      "Clients, business development, proposals, sponsorship and partnerships.",
    steps: [
      {
        title: "Add the client organisation",
        detail:
          "Create the organisation first, then its contacts. The account owner on the client record is who the team asks about the relationship.",
        to: "/crm?new=1",
        module: "crm",
        action: "Add a client",
      },
      {
        title: "Record the lead",
        detail:
          "Business development holds leads and opportunities by stage. Add the value and the expected close date, then keep the stage current.",
        to: "/business-development",
        module: "bd",
        action: "Open business development",
      },
      {
        title: "Send the proposal for approval",
        detail:
          "A proposal reaches its approved state only through the approvals queue. Raise it from the opportunity, then ask an approver to decide.",
        to: "/admin?tab=approvals",
        module: "approvals",
        action: "Open approvals",
      },
      {
        title: "Track sponsor benefits",
        detail:
          "Sponsors holds each package, what was promised and the evidence that it was delivered. Mark an item done only with proof.",
        to: "/sponsors",
        module: "sponsors",
        action: "Open sponsors",
      },
      {
        title: "Hand the win to delivery",
        detail:
          "When the opportunity is won, create the project and name the manager. The Knowledge Hub is told about the win at the same time.",
        to: "/projects?new=1",
        module: "projects",
        action: "Create a project",
      },
    ],
  },
  {
    id: "fin",
    team: "Finance",
    code: "FIN",
    summary:
      "Budgets, invoicing, payments, expenses, procurement and financial control.",
    steps: [
      {
        title: "Record an expense",
        detail:
          "Add the expense to the right project or event, attach the receipt, then submit it. It goes to an approver, never to you.",
        to: "/finance?new=expense",
        module: "finance",
        action: "Record an expense",
      },
      {
        title: "Raise an invoice",
        detail:
          "Invoice from the client or the sponsorship record so the money is tied to the sale. Issue it only after approval.",
        to: "/finance",
        module: "finance",
        action: "Open finance",
      },
      {
        title: "Approve purchase requests",
        detail:
          "Requests come from any team. Check the budget line before you approve, then the request becomes a purchase order.",
        to: "/procurement",
        module: "procurement",
        action: "Open procurement",
      },
      {
        title: "Pay suppliers and reconcile",
        detail:
          "Allocate each payment to its invoice, then run the reconciliation in the operations console. Unmatched items stay on the list.",
        to: "/operations",
        module: "admin",
        action: "Open operations console",
      },
      {
        title: "Close the month",
        detail:
          "Reports shows budget against actuals and ageing. Export the figures, then file the pack in Knowledge and documents.",
        to: "/reports",
        module: "reports",
        action: "Open reports",
      },
    ],
  },
  {
    id: "mkt",
    team: "Marketing & Communications",
    code: "MKT",
    summary: "Brand, campaigns, content, the public website and audiences.",
    steps: [
      {
        title: "Plan the campaign",
        detail:
          "Marketing holds the plan, the channels, the budget and the results. Tie each campaign to an event, a project or a client.",
        to: "/marketing",
        module: "marketing",
        action: "Open marketing",
      },
      {
        title: "Publish a page",
        detail:
          "CMS holds the public pages, their owner and their workflow. Move a page to published only after the owner reads it.",
        to: "/cms",
        module: "cms",
        action: "Open CMS",
      },
      {
        title: "Take approved brand assets",
        detail:
          "Logos, photography and templates live in Knowledge and documents. Use the current version only.",
        to: "/knowledge",
        module: "knowledge",
        action: "Open knowledge",
      },
      {
        title: "Check the public event listings",
        detail:
          "A confirmed event reaches our website on its own. Open the event and confirm the title, theme, dates and venue are right.",
        to: "/events",
        module: "events",
        action: "Open events",
      },
      {
        title: "Measure the result",
        detail:
          "Reports carries registrations, attendance and audience figures. Compare the campaign with its target and record the outcome.",
        to: "/reports",
        module: "reports",
        action: "Open reports",
      },
    ],
  },
  {
    id: "ppl",
    team: "People & Culture",
    code: "PPL",
    summary:
      "Team records, freelance workforce, capacity, onboarding and systems access.",
    steps: [
      {
        title: "Add the person",
        detail:
          "People holds staff, freelancers and contractors with their role, department and dates. Add them before their first day.",
        to: "/people",
        module: "people",
        action: "Open people",
      },
      {
        title: "Set the role and the department",
        detail:
          "Administration, then Users. The role decides the modules and the scope decides which records the person sees.",
        to: "/admin?tab=users",
        module: "admin",
        action: "Open users",
      },
      {
        title: "Send the starter pack",
        detail:
          "The Knowledge Hub sends the NDA and the starter pack. GatherOS records the person as onboarding until the documents are signed.",
        elsewhere: "Knowledge Hub",
      },
      {
        title: "Plan capacity",
        detail:
          "People shows weekly hours and project allocation, so you can see who is free before you commit them.",
        to: "/people",
        module: "people",
        action: "Open capacity",
      },
      {
        title: "Close out a contract",
        detail:
          "When a person leaves, set the end date. GatherOS tells the Hub, and their calendar and documents stop.",
        to: "/contracts",
        module: "contracts",
        action: "Open contracts",
      },
    ],
  },
  {
    id: "gov",
    team: "Risk & Governance",
    code: "GOV",
    summary:
      "Risk, compliance, contracts, incidents, evidence and the audit trail.",
    steps: [
      {
        title: "Log the risk",
        detail:
          "Record likelihood, impact, the control and one owner. Review the register each month and update the score.",
        to: "/risk",
        module: "risk",
        action: "Open risk register",
      },
      {
        title: "Register the contract",
        detail:
          "Contracts holds the term, the value, the signed copy and the renewal date. Send it for signature from the record.",
        to: "/contracts",
        module: "contracts",
        action: "Open contracts",
      },
      {
        title: "Watch the review dates",
        detail:
          "Renewals, reviews and acknowledgements appear on the calendar. Turn on the Knowledge Hub source to see policy reviews too.",
        to: "/calendar",
        module: "calendar",
        action: "Open calendar",
      },
      {
        title: "Prove the outcome",
        detail:
          "Monitoring and evaluation holds indicators and the evidence behind them. Attach the file, not a description of it.",
        to: "/mne",
        module: "mne",
        action: "Open monitoring and evaluation",
      },
      {
        title: "Read the audit trail",
        detail:
          "Every change is recorded with the person, the time and the before and after values. Open it from Administration, then Audit.",
        to: "/admin?tab=audit",
        module: "admin",
        action: "Open audit",
      },
    ],
  },
  {
    id: "tech",
    team: "Technology & Data",
    code: "TECH",
    summary:
      "Workspace settings, identity, other platforms, reporting and system health.",
    steps: [
      {
        title: "Set the workspace up",
        detail:
          "Administration, then Settings: company name, brand, currency and approval thresholds. These values flow into every record.",
        to: "/admin?tab=settings",
        module: "admin",
        action: "Open settings",
      },
      {
        title: "Give people the right access",
        detail:
          "Assign a role and an access scope to each account. A person with no role sees only the waiting screen.",
        to: "/admin?tab=users",
        module: "admin",
        action: "Open users",
      },
      {
        title: "Connect our other platforms",
        detail:
          "Administration, then Connections: copy our address and key into the Knowledge Hub or the website, or register another platform by name.",
        to: "/admin?tab=connections",
        module: "admin",
        action: "Open connections",
      },
      {
        title: "Watch the systems",
        detail:
          "The operations console shows failed messages, backups, retention and client errors. Retry a failed message from the connections tab.",
        to: "/operations",
        module: "admin",
        action: "Open operations console",
      },
      {
        title: "Check the controls",
        detail:
          "The control centre shows security policy, delegations and the access review. Run the review each quarter.",
        to: "/controls",
        module: "admin",
        action: "Open control centre",
      },
    ],
  },
];

export const ALL_GUIDES: TeamGuide[] = [START_HERE, ...TEAM_GUIDES];
