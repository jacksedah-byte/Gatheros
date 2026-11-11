# GatherOS

Internal operations system for The Gathering & Co. It keeps the commercial
pipeline, projects, events, money, suppliers, people and governance on one set
of linked records, with role-based access and an audit trail behind every
change.

## What is in it

| Area         | Modules                                                                                                                |
| ------------ | ---------------------------------------------------------------------------------------------------------------------- |
| Command      | Overview, Notifications, Calendar                                                                                      |
| Commercial   | Business Development, Clients & CRM, Sponsors & Partnerships                                                           |
| Delivery     | Projects, Events & Production (with a live event-day view), Event Properties, Speakers & Talent, Guests & Registration |
| Money        | Finance, Procurement, Suppliers & Venues                                                                               |
| Organisation | People & Workforce, Assets & Inventory, Marketing & Comms, CMS & Departments                                           |
| Governance   | Contracts & Legal, Risk & Compliance, Approvals, Control centre, Operations console, Administration                    |
| Insight      | Monitoring & Evaluation, Knowledge & Documents, Analytics & Reports, Decision intelligence, Assistant                  |
| External     | Stakeholder portals for clients and suppliers, document signing links                                                  |

## Stack

- React 19, React Router 7, Vite 7, TypeScript
- Tailwind CSS 4 with shadcn/ui components and Lucide icons
- Convex for the database, server functions, file storage and scheduled jobs
- Convex Auth with email one-time codes
- Resend for email, Twilio for SMS and WhatsApp
- Bun as the package manager and test runner

## Getting started

```bash
bun install
cp .env.example .env.local   # fill in the Convex values
bunx convex dev              # links a deployment and writes src/convex/_generated
bun run dev                  # http://localhost:5173
```

`src/convex/_generated` is produced by the Convex CLI and is not committed.
Typechecking needs it, so run `bunx convex dev` or `bunx convex codegen` once
before `bun run typecheck`.

### Scripts

| Command             | What it does                   |
| ------------------- | ------------------------------ |
| `bun run dev`       | Vite dev server                |
| `bun run build`     | Typecheck and production build |
| `bun run typecheck` | `tsc -b --noEmit`              |
| `bun run lint`      | ESLint over the project        |
| `bun test`          | Unit tests                     |
| `bun run format`    | Prettier                       |

### Environment

Client variables live in `.env.local`. Everything else is set on the Convex
deployment, never in the repository. `.env.example` lists both sets.

| Variable                                                                                | Where  | Purpose                                              |
| --------------------------------------------------------------------------------------- | ------ | ---------------------------------------------------- |
| `VITE_CONVEX_URL`, `CONVEX_DEPLOYMENT`                                                  | client | Convex deployment                                    |
| `CONVEX_SITE_URL`, `SITE_URL`                                                           | Convex | Auth issuer and the base URL used in emailed links   |
| `JWKS`, `JWT_PRIVATE_KEY`                                                               | Convex | Convex Auth signing keys                             |
| `VLY_INTEGRATION_KEY`                                                                   | Convex | Hosting platform gateway that delivers sign-in codes |
| `RESEND_API_KEY`, `COMM_FROM_EMAIL`                                                     | Convex | Outbound email                                       |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`, `WHATSAPP_FROM_NUMBER` | Convex | SMS and WhatsApp                                     |

Messaging providers are optional. Without them, messages stay queued and the
Operations console reports the channel as unconfigured.

## Layout

```
src/
  main.tsx              routes and providers
  pages/                public pages (landing, auth, portal, signing)
  pages/app/            one file per module
  components/app/       shell, navigation, shared tables and forms
  components/controls/  Control centre panels
  components/ui/        shadcn/ui primitives
  convex/               backend
    schema.ts           tables and indexes
    records.ts          generic create/update/list for the record types
    workflows.ts        invoices, payments, approvals, check-in, automations
    portals.ts          client and supplier portals (token access)
    documents.ts        templates, generated PDFs, signature requests
    controls.ts         access scopes, delegations, reviews, security policy
    operations.ts       backups, retention, reconciliation, error log
    lib/                access rules, record scoping, validation, audit helpers
docs/                   operations runbook, security model, integrations
scripts/                backup restore
```

`isolate/`, `main.ts`, `vly-toolbar-readonly.tsx` and `src/instrumentation.tsx`
belong to the hosting platform's build and preview tooling. Leave them as they
are.

## Access model in brief

- A new account has no access. The first verified email account becomes the
  super administrator; everyone after that waits on a "Waiting for access"
  screen until an administrator assigns a role.
- A role decides which modules can be read or written. An access scope
  (company-wide, department, assigned, own) decides which records inside those
  modules are visible.
- Invoices, expenses, purchase orders, proposals and contracts reach their
  approved states only through the approvals queue. Nobody approves their own
  request.
- Privileged actions can require an authenticator code.

The full description is in [docs/security.md](docs/security.md).

## Conventions

These keep the codebase consistent. Follow them when adding to it.

**Auth**

- Sign-in is already wired. `src/convex/auth.ts`, `src/convex/auth.config.ts`
  and `src/convex/auth/emailOtp.ts` are only touched when adding a provider.
- On the client, read the session through `useAuth()` from
  `@/hooks/use-auth`. It returns `isLoading`, `isAuthenticated`, `user`,
  `signIn` and `signOut`.
- Protected routes are wrapped in `RequireAuth`, which explains what was
  blocked and returns the visitor to the page they asked for after sign-in.
  Do not hand-roll redirects to `/auth`.
- Every query, mutation and action checks access on the server with
  `requireAccess`, `requireAdmin` or `requireViewer` from
  `src/convex/lib/access.ts`. Hiding a button is not access control.

**Frontend**

- Pages go in `src/pages`, shared pieces in `src/components`. Register new
  pages in `src/main.tsx`. Import router APIs from `react-router`.
- Build with the shadcn/ui primitives in `src/components/ui`. Colours come
  from the variables in `src/index.css` (oklch); avoid hard-coded colours.
- Everything must work on a phone. Keep page content in a centred container.
- No nested cards and no drop shadows. Clickable elements get
  `cursor-pointer`.
- Report results with Sonner toasts. Prefer a dialog over a new page, and make
  long dialogs scroll.
- Motion uses Framer Motion and stays subtle.

**Convex**

- The schema is `src/convex/schema.ts`. Do not declare `_id` or
  `_creationTime`, and do not index `_creationTime`.
- Anything that talks to an outside service is an action in a file that starts
  with `"use node"`. Queries and mutations cannot share that file.
- Use `Id<"table">` and `Doc<"table">` for types, and handle `null` and
  `undefined` query results on both sides.
- Import generated code through the alias: `@/convex/_generated/api`,
  `@/convex/_generated/server`.
- New record types go through `ENTITIES` in `records.ts` so they inherit
  scoping, validation, versioning and audit logging.

## Operations

Backups, restore, retention, the go-live sequence and the incident workflow are
in [docs/operations.md](docs/operations.md). A daily encrypted export runs from
`.github/workflows/backup.yml`; it needs the `CONVEX_DEPLOY_KEY` and
`BACKUP_PASSPHRASE` repository secrets.

## Licence

Proprietary. © The Gathering & Co. All rights reserved.
