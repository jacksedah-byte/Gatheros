/**
 * How to switch on each service GatherOS needs. One entry per service, with the
 * exact steps, the exact variable names, and the page that gives out the key.
 *
 * The steps are read by Administration › Integrations. The panel shows a live
 * status next to each service, so an administrator can see what is set and what
 * is still missing without asking anyone.
 */

export type Integration = {
  id: string;
  label: string;
  /** What this service does inside GatherOS. */
  purpose: string;
  /** Who gives out the key, and where. */
  setup: { label: string; url: string };
  /** The variable names the Convex deployment must carry. Never the values. */
  vars: string[];
  /** Numbered steps, shortest path first. */
  steps: string[];
  /** What goes wrong when it is missing. */
  missing: string;
};

export const INTEGRATIONS: Integration[] = [
  {
    id: "convex",
    label: "Convex (database and sign-in)",
    purpose:
      "Holds every record and runs the server code. Without it the app has nothing to show.",
    setup: { label: "Open the Convex dashboard", url: "https://dashboard.convex.dev" },
    vars: ["VITE_CONVEX_URL", "CONVEX_DEPLOY_KEY"],
    steps: [
      "Open the Convex dashboard and pick the project for GatherOS.",
      "Open Settings, then the deployment URL. Copy the address that ends in .convex.cloud.",
      "Put that address in the build as VITE_CONVEX_URL, then build the site again.",
      "Open Settings, then Deploy keys. Make a key with deploy rights and copy it.",
      "In a terminal in the project folder, run: CONVEX_DEPLOY_KEY=\"the key\" npx convex deploy --yes",
      "The deploy uploads the server code and makes the generated types.",
    ],
    missing:
      "The site opens but no list loads, and the browser console shows a failed request to Convex.",
  },
  {
    id: "signin",
    label: "Sign-in and access gate",
    purpose:
      "Checks that the address is approved before a code goes out, and names the founder addresses that always hold the administrator role.",
    setup: { label: "Open the deployment settings", url: "https://dashboard.convex.dev" },
    vars: ["SITE_URL", "AUTH_ACCESS_KEY", "VLY_INTEGRATION_KEY"],
    steps: [
      "Open the deployment, then Settings, then Environment Variables.",
      "Add SITE_URL with the public address of the site, for example https://agile-gazelle-900.convex.site.",
      "The access check now reads the database directly, so it needs no key. AUTH_ACCESS_KEY is only used by the older HTTP check.",
      "The founder addresses live in src/convex/lib/admins.ts. Add or remove an address there, then deploy.",
      "Deploy again so the new values are read.",
    ],
    missing:
      "Sign-in is refused for every address, because no sender can deliver a code.",
  },
  {
    id: "resend",
    label: "Resend (email)",
    purpose:
      "Sends the sign-in code, plus the email that GatherOS writes: confirmations, reminders, invoices and documents.",
    setup: { label: "Open the Resend API keys page", url: "https://resend.com/api-keys" },
    vars: ["RESEND_API_KEY", "COMM_FROM_EMAIL"],
    steps: [
      "Sign in at resend.com.",
      "Open Domains and add the sending domain. Add the DNS records it shows at your domain host, then wait for the domain to read Verified.",
      "Open API Keys, create a key with sending rights, and copy it.",
      "In Convex, open Environment Variables and add RESEND_API_KEY with the copied value.",
      "Add COMM_FROM_EMAIL with the sender, for example The Gathering & Co. <hello@yourdomain.com>. The domain must match the one you verified.",
      "With those two values set, sign-in codes go out through Resend. VLY_INTEGRATION_KEY is then not needed.",
      "Deploy again, then send one message to yourself to prove it arrives.",
    ],
    missing:
      "Messages wait in the outbox with the status not configured, and no email leaves the system.",
  },
  {
    id: "twilio-sms",
    label: "Twilio (SMS)",
    purpose: "Sends short text messages: reminders, ticket details and urgent notices.",
    setup: { label: "Open the Twilio console", url: "https://console.twilio.com" },
    vars: ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM_NUMBER"],
    steps: [
      "Sign in at twilio.com and open the console.",
      "On the console home page, copy the Account SID and the Auth Token.",
      "Buy or verify a sender number. Write it in full form, with the country code, for example +254712345678.",
      "In Convex, open Environment Variables and add TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_FROM_NUMBER.",
      "Deploy again, then send one text to your own phone to prove it arrives.",
    ],
    missing: "Text messages stay in the outbox. Phone numbers on records are not used.",
  },
  {
    id: "whatsapp",
    label: "WhatsApp (through Twilio)",
    purpose: "Sends the same notices on WhatsApp, where most of the team already works.",
    setup: { label: "Open the Twilio WhatsApp senders", url: "https://console.twilio.com" },
    vars: ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "WHATSAPP_FROM_NUMBER"],
    steps: [
      "In Twilio, open Messaging, then Senders, then WhatsApp.",
      "Connect the business number and finish the sender approval. This can take a day.",
      "In Convex, open Environment Variables. The SID and the token are the same two values as for SMS.",
      "Add WHATSAPP_FROM_NUMBER with the approved sender, for example +14155238886.",
      "Deploy again, then send one message to your own phone to prove it arrives.",
    ],
    missing: "WhatsApp messages stay in the outbox and mark themselves not configured.",
  },
  {
    id: "hub",
    label: "Knowledge Hub (our own platform)",
    purpose:
      "Shares people, documents and signatures: policies, role packs, NDAs and department papers.",
    setup: { label: "Open the connection controls", url: "/admin?tab=connections" },
    vars: [],
    steps: [
      "On this deployment, open Connections and create the connection key. Copy it.",
      "Type the Hub's public address, https://hub.thegatheringandco.online, in the Knowledge Hub card, then press Connect and sync.",
      "In the Knowledge Hub, open its connection settings, paste the GatherOS address and the same key, then connect.",
      "Press Connect and sync again. The card shows the address and the last message.",
      "Check the documents panel on a department page. Its papers should now load from the Hub.",
    ],
    missing:
      "Department pages show only what the Hub has already announced, and no signatures come back.",
  },
  {
    id: "website",
    label: "The public website",
    purpose: "Sends events out and brings enquiries, registrations and subscribers in.",
    setup: { label: "Open the connection controls", url: "/admin?tab=connections" },
    vars: [],
    steps: [
      "On this deployment, open Connections and use the same key for the website.",
      "In the website settings, paste the GatherOS address and the key, then connect.",
      "Come back here and press Connect and sync on the Website card.",
      "Publish one event and check that it appears on the public site.",
    ],
    missing: "No enquiries become leads, and events are not published.",
  },
];
