/**
 * The systems that work with GatherOS. One entry per system, with what it sends and
 * what it receives over the connection in convex/tgc.ts.
 *
 * `PLATFORMS` are platforms we own. The Knowledge Hub and the website run the same
 * connection code as GatherOS and are wired already. Any other platform we own can join
 * with the same address and key: register it with the name it uses for itself, and
 * GatherOS will queue messages for that name.
 *
 * `APPS` are outside applications we would gain from. They are listed as options only:
 * each one needs an account and an API key before it can be switched on.
 */

export type Platform = {
  /** The name the platform uses for itself on the wire. */
  id: string;
  label: string;
  /** "ours" runs or joins the shared connection. "app" is an outside application. */
  kind: "ours" | "app";
  purpose: string;
  /** Runs the shared connection code, so the name is known to both sides. */
  wired: boolean;
  /** What GatherOS sends it. */
  sends: string[];
  /** What it sends GatherOS, and what it asks for. */
  receives: string[];
  /** Where its data shows inside GatherOS. */
  surfaces: { label: string; to: string }[];
  /** What must be set up before it can be switched on. Empty when it is ready. */
  needs?: string;
};

export const PLATFORMS: Platform[] = [
  {
    id: "hub",
    label: "Knowledge Hub",
    kind: "ours",
    purpose:
      "Our document platform: policies, procedures, templates, role packs and signatures for every team.",
    wired: true,
    sends: [
      "person.upserted — a person's record changed",
      "person.left — a person left",
      "person.accepted — an applicant became active",
      "deal.won — a commercial win",
      "project.created — a new project",
      "supplier.created — a new supplier",
      "peers.updated — the list of connected systems",
    ],
    receives: [
      "person.nda_signed — a starter pack NDA was signed",
      "person.onboarded — the onboarding documents are complete",
      "agreement.signed — a contract was signed",
      "document.published — a policy or document was published",
      "lead.created, registration.created, subscriber.created",
      "asks for a person's calendar and a department's documents",
    ],
    surfaces: [
      { label: "Department documents panel", to: "/cms" },
      { label: "Calendar, Knowledge Hub source", to: "/calendar" },
      { label: "People, onboarding status", to: "/people" },
    ],
  },
  {
    id: "website",
    label: "Website",
    kind: "ours",
    purpose:
      "Our public site: event listings, case studies and the enquiry forms that become leads.",
    wired: true,
    sends: [
      "event.upserted — a confirmed event, with dates and venue",
      "case-study.draft — a completed project",
      "peers.updated — the list of connected systems",
    ],
    receives: [
      "lead.created — an enquiry became a lead",
      "registration.created — someone registered for an event",
      "subscriber.created — someone joined the mailing list",
    ],
    surfaces: [
      { label: "Events, listing fields", to: "/events" },
      { label: "Marketing, audience figures", to: "/marketing" },
    ],
  },
  {
    id: "people",
    label: "People & Organisation",
    kind: "ours",
    purpose: "The people register on Cloudflare: profiles, departments, documents and leavers for the whole organisation.",
    wired: true,
    sends: ["peers.updated — the list of connected systems"],
    receives: [
      "person.upserted — a person's record changed",
      "person.left — a person left (Social Studio and the Vault suspend their access)",
    ],
    surfaces: [{ label: "People", to: "/people" }],
  },
  {
    id: "growth",
    label: "GATHER GROWTH",
    kind: "ours",
    purpose: "Business development, CRM and the commercial pipeline.",
    wired: true,
    sends: ["peers.updated — the list of connected systems"],
    receives: [
      "lead.created — a new lead in the pipeline",
      "client.upserted — a client or prospect record",
      "deal.won — a win; GatherOS adds the client and opens a planning project",
      "activity.logged — pipeline activity for the ecosystem feed",
    ],
    surfaces: [
      { label: "Business development", to: "/business-development" },
      { label: "Projects, new from wins", to: "/projects" },
    ],
    needs: "Runs once its code is on GitHub with the connector kit, hosted at an https address.",
  },
  {
    id: "social",
    label: "Social Studio",
    kind: "ours",
    purpose: "Social media management: campaigns, scheduling, publishing (directly or through Composio), inbox and reports.",
    wired: true,
    sends: [
      "event.created / event.updated / event.cancelled — every event, to plan coverage",
      "person.upserted / person.left — when the People system is not connected",
    ],
    receives: [
      "post.published — a post went live, with its link",
      "post.scheduled — a post was scheduled, per channel",
      "campaign.updated — a campaign was created or changed status",
      "activity.logged — publishing, campaigns, reports and channel problems",
    ],
    surfaces: [{ label: "Ecosystem activity (Administration › Connections)", to: "/admin?tab=connections" }],
  },
  {
    id: "vault",
    label: "IP & Systems Vault",
    kind: "ours",
    purpose: "Internal register of intellectual property, systems, policies, agreements, licences, risks and access.",
    wired: true,
    sends: ["person.upserted / person.left — when the People system is not connected"],
    receives: ["activity.logged — governance changes (assets, policies, agreements, licences, risks, incidents, access)"],
    surfaces: [{ label: "Ecosystem activity (Administration › Connections)", to: "/admin?tab=connections" }],
  },
  {
    id: "academy",
    label: "Academy",
    kind: "ours",
    purpose:
      "Our learning platform: courses, certificates and refresher training for the team and for partners.",
    wired: false,
    sends: [
      "person.upserted — who needs training, with their role",
      "person.left — remove a person from current courses",
      "peers.updated — the list of connected systems",
    ],
    receives: [
      "course.completed — a person finished a course",
      "certificate.issued — a certificate is ready for their record",
      "training.due — a refresher is overdue",
    ],
    surfaces: [
      { label: "People, training record", to: "/people" },
      { label: "Risk, compliance training", to: "/risk" },
    ],
    needs:
      "Attach it below with its name (academy) and its connection address, then add GatherOS to its own connection settings.",
  },
  {
    id: "portal",
    label: "Client portal",
    kind: "ours",
    purpose:
      "One place for clients and sponsors: briefs, approvals, invoices and shared files.",
    wired: false,
    sends: [
      "project.created — a new project for the client",
      "deal.won — the agreed scope and value",
      "agreement.signed — the signed agreement is ready to view",
    ],
    receives: [
      "brief.submitted — a client sent a new brief",
      "project.approved — a client approved a stage",
      "document.viewed — a client opened a shared file",
    ],
    surfaces: [
      { label: "Projects, client view", to: "/projects" },
      { label: "Contracts, signed copies", to: "/contracts" },
    ],
    needs:
      "Attach it with its own name and connection address once it runs the shared connection code.",
  },
];

export const APPS: Platform[] = [
  {
    id: "google-workspace",
    label: "Google Workspace",
    kind: "app",
    purpose:
      "Calendar, Drive and Gmail: two-way calendars and shared folders for signed documents.",
    wired: false,
    sends: [
      "calendar.event.created — team events land in Google Calendar",
      "document.published — the policy folder stays in step",
    ],
    receives: [
      "calendar.event.updated — a moved meeting updates the team view",
      "drive.file.shared — a file is linked to its record",
    ],
    surfaces: [{ label: "Calendar", to: "/calendar" }],
    needs: "A Google Cloud project with a service account, and the calendar and Drive scopes.",
  },
  {
    id: "sendpulse",
    label: "SendPulse",
    kind: "app",
    purpose:
      "Email and SMS campaigns, mailing lists and automated reminders from the same records.",
    wired: false,
    sends: [
      "lead.created — a new enquiry starts a welcome email",
      "registration.created — a ticket confirmation goes out",
      "invoice.overdue — a payment reminder is sent",
    ],
    receives: [
      "subscriber.created — a new mailing list contact",
      "campaign.sent — open and click figures come back",
    ],
    surfaces: [{ label: "Marketing", to: "/marketing" }],
    needs: "A SendPulse account with its API id and secret.",
  },
  {
    id: "mpesa",
    label: "M-Pesa (Daraja)",
    kind: "app",
    purpose:
      "Mobile money in Kenyan shillings: ticket payments, invoice collection and supplier payouts.",
    wired: false,
    sends: [
      "invoice.sent — a payment request with the invoice number",
      "refund.approved — a refund goes back to the payer",
    ],
    receives: [
      "payment.received — a payment marks its invoice paid",
      "payment.failed — a collection needs a retry",
    ],
    surfaces: [
      { label: "Finance, invoices", to: "/finance" },
      { label: "Guests, payments", to: "/guests" },
    ],
    needs: "A Safaricom Daraja account: consumer key, secret, short code and passkey.",
  },
  {
    id: "xero",
    label: "Xero",
    kind: "app",
    purpose:
      "Bookkeeping: invoices, bills, bank reconciliation and the figures the board asks for.",
    wired: false,
    sends: [
      "invoice.sent — the invoice is raised in the ledger",
      "expense.approved — the bill goes to the right account",
    ],
    receives: [
      "invoice.paid — the payment status comes back",
      "bank.balance — the cash position on the dashboard",
    ],
    surfaces: [{ label: "Finance, ledger", to: "/finance" }],
    needs: "A Xero organisation and an OAuth app, then one authorisation step.",
  },
];

export function platformLabel(id: string) {
  return (
    [...PLATFORMS, ...APPS].find((p) => p.id === id)?.label ?? id
  );
}

/** The address GatherOS expects: a deployment's HTTP actions, not its API. */
export const CONNECTION_URL = /^https:\/\/[a-z0-9-]+\.convex\.site$/;
export const PLATFORM_NAME = /^[a-z][a-z0-9_-]{1,31}$/;
