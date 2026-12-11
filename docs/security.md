# Security model

How access is decided in GatherOS, and where each rule lives in the code.
Every rule below is enforced in Convex functions. The interface hides what a
person cannot use, but nothing depends on that.

## Accounts

Sign-in uses a six-digit code sent to an email address
(`src/convex/auth/emailOtp.ts`). Signing in proves control of that address and
nothing more, so a new account starts with the `pending` role, which opens no
module and no shared data.

- The addresses named in `src/convex/lib/admins.ts` always sign in as super
  administrators, and no access request is needed for them
  (`access.checkEmail`, `workflows.ensureProfile`). Today these are
  `admin@thegatheringandco.online` and `jack@thegatheringandco.online`.
- The first verified email account on an empty workspace becomes the super
  administrator (`workflows.ensureProfile`).
- Every later account lands on the "Waiting for access" screen. Super
  administrators get a notification and assign a role under
  Administration → Users & roles.
- Guest sessions are never given access.
- Disabling an account (Control centre → Access) blocks it on the next
  request. The last active super administrator cannot be disabled.

Server functions use one of four guards from `src/convex/lib/access.ts`:

| Guard                         | Lets through                                                                                             |
| ----------------------------- | -------------------------------------------------------------------------------------------------------- |
| `requireAccount`              | Any signed-in, enabled account, including pending ones. Used only by the calls the waiting screen needs. |
| `requireViewer`               | Accounts that hold a role.                                                                               |
| `requireAccess(module, mode)` | Accounts whose role can read or write that module.                                                       |
| `requireAdmin`                | Super administrators.                                                                                    |

## Roles and scopes

A role (`ROLE_ACCESS`) lists the modules it can read and write. Only
`super_admin` has administrator rights. `reviewer` is read-only.

A scope narrows which records inside a module a person sees
(`src/convex/lib/scope.ts`):

| Scope        | Sees                                                                                           |
| ------------ | ---------------------------------------------------------------------------------------------- |
| `all`        | Every record in the modules the role allows                                                    |
| `department` | Records of their department, and work under its projects and events                            |
| `assigned`   | Records they created, own, manage or are assigned to, and work under their projects and events |
| `own`        | The same rule as assigned; used as the narrowest default                                       |

Scoping applies to delivery, finance, legal and workforce tables
(`SCOPED_TABLES`). Shared catalogues such as clients, suppliers, venues and
speakers stay visible to any role that can read the module.

Two further rules follow from scope:

- New records can only be attached to a project or event the person can
  already see, and existing records cannot be moved to one they cannot.
- Financial fields are removed from reads and ignored on writes for roles
  without finance access. Pay rates are limited to executive, finance and HR
  roles.

Temporary grants and delegations (Control centre → Access) widen access for a
named person and a fixed period without changing their role.

## Record writes

All module pages write through `records.create`, `records.update` and
`records.importRows`. Each write is:

1. Reduced to the fields listed for that record type in `ENTITIES`.
2. Checked against the table definition in `schema.ts`
   (`src/convex/lib/validate.ts`). Wrong types, non-finite numbers and
   references to the wrong table are rejected with the field named.
3. Stripped of fields that only a workflow may set, such as `amountPaid`,
   `approvedBy` and `checkInAt`.
4. Versioned in `recordVersions` and written to the audit log.

Deleting moves a record to the recycle bin. Binned records drop out of lists,
search, dashboards, reports and portals; only an administrator can restore
them.

## Approvals

Invoices, expenses, purchase orders, proposals and contracts have an approval
path. Their approved states cannot be set by editing the record; they are
reached through the approvals queue or the dedicated mutation
(`workflows.issueInvoice`, `workflows.recordPayment`).

- The amount that selects the approval policy is read from the record, not
  supplied by the requester.
- A request can only be raised from the states that make sense for it, so an
  issued invoice cannot be pushed back into the queue.
- Nobody decides their own request, and a rejection needs a reason.
- Each step is decided by the named approver, the approver role, or a delegate
  with an active delegation.
- Overdue steps are escalated hourly (`crons.ts`).

## Two-factor

Authenticator codes (TOTP) are enrolled under Notifications → Account
security. When the security policy enforces two-factor, privileged roles must
have verified a code in their current sign-in session within the last 30
minutes before sensitive actions: role changes, settings, approval decisions,
signature requests, portal links.

- Attempts are limited to five per five minutes per account.
- A code is accepted once.
- Verification is tied to the session it was done in.
- Enforcement can only be switched on by an administrator who has enrolled.
- An administrator can reset another person's authenticator; nobody resets
  their own.

## External links

Client and supplier portals and document signing use unguessable tokens in the
URL (`src/convex/lib/tokens.ts`), not accounts.

- Portal links expire, can be revoked, and are rate limited per link.
- A client portal shows only issued invoices, never drafts or invoices still
  in approval. A supplier portal shows only issued purchase orders for that
  supplier.
- A signing link stops serving the file once it has expired or been declined.
- A signature stores a SHA-256 evidence hash over the request, the stored
  file's own hash, the typed name, the statement and the time, so a signature
  cannot be reattached to a different file. This is a simple electronic
  signature, not a qualified one.

## Audit and retention

Record changes, role and scope changes, approvals, portal activity, sign-ins
awaiting access, settings and security changes are written to `auditLogs`.
Retention cleanup never deletes audit history, record versions, signature
evidence or recycle-bin snapshots. See [operations.md](operations.md).

## Known limits

- The schema runs with `schemaValidation: false`. Writes through the generic
  record mutations are validated; tables written only by dedicated mutations
  rely on those mutations' argument validators.
- List and search queries read whole tables and filter in memory. This is fine
  at the current size and will need indexes and pagination as tables grow past
  a few thousand rows.
- Reference numbers are generated from a row count and are not guaranteed
  unique under concurrent writes.
- Authenticator secrets are stored as plain values in the database and are
  excluded from logical snapshots.
