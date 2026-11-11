# Operations runbook

How GatherOS is run in production: what the Operations console shows, what has
to be configured, and what to do for backups, restores and incidents. None of
this adds a business module; it makes the existing ones observable, recoverable
and supportable.

## What is in the product

Open **Governance → Operations console** (`/operations`). It contains five surfaces:

### 1. Readiness

- Live checks for email, SMS and WhatsApp provider configuration.
- Delivery queue health.
- Backup freshness and verification status.
- Open runtime errors.
- Active and expired portal links.
- Whether an explicit operations policy has been saved.
- Audit and reconciliation readiness.

The readiness result is derived from configuration and records, not a manual checklist.

### 2. Delivery queue

- Queued, sending, failed and unconfigured message counts.
- Recent outbox entries with provider errors.
- Manual “Send queued now”.
- Per-message retry.
- A five-minute cron processes the queue automatically.

Email uses Resend. SMS and WhatsApp use Twilio. Secret values are never returned to the browser; only presence is reported.

### 3. Backups and retention

- Create a server-generated logical JSON snapshot of every collection.
- Snapshots are stored in Convex file storage and can be downloaded.
- Verify a snapshot by re-reading the stored file and comparing table counts.
- Delete a snapshot and its stored file.
- Configure operational retention, backup reminders, portal lifetime and portal rate limits.
- Preview and run bounded retention cleanup.

Snapshots include up to 1,000 rows per collection. Truncated collections are explicitly named. Authentication credentials, active sessions and MFA secrets are excluded from logical snapshots. **Logical snapshots are an inspection/export layer**, not the disaster-recovery path. The daily full deployment export in `.github/workflows/backup.yml` is the application-level backup, and the Convex platform backup remains the recommended managed recovery layer.

### 4. Runtime errors

- The signed-in app captures render-boundary errors, `window.error` events and unhandled promise rejections.
- Errors are rate-limited per user and stored with route, source, user agent, severity and stack.
- Administrators can resolve or ignore entries after investigation.
- Error reports do not include business record contents.

### 5. Reconciliation

- Checks invoice recorded balances against confirmed inbound payment records.
- Flags paid invoices with an outstanding balance.
- Flags settled invoices still marked issued, partially paid or overdue.
- Flags overpayments, duplicate receipt references, non-positive payments, future-dated payments and unallocated payments.
- Exports the exception list as CSV.
- Exports an accounting pack of current-year sales invoices, confirmed client receipts, supplier payments and approved expenses as a single CSV handoff.

This is an internal consistency check and a CSV handoff, not a bank feed, live accounting OAuth connection or statutory reconciliation.

## Required configuration

Set these as environment variables on the Convex deployment. Do not commit them.

| Capability            | Variables                                                         | Behaviour without them                                                                             |
| --------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Email                 | `RESEND_API_KEY`, `COMM_FROM_EMAIL`                               | Messages remain queued or show `not_configured`; in-app notifications and portal links still work. |
| SMS                   | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`   | SMS delivery is reported as unconfigured.                                                          |
| WhatsApp              | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `WHATSAPP_FROM_NUMBER` | WhatsApp delivery is reported as unconfigured.                                                     |
| Portal links in email | `SITE_URL`                                                        | The email uses a relative portal path; copy the link from the portal register instead.             |

## Go-live sequence

1. **Configure email first.** Send one controlled test from Control Centre → Communications, then confirm the provider accepted it.
2. **Configure SMS/WhatsApp only when needed.** Keep the sender identities verified in Twilio before enabling event-day messaging.
3. **Create and verify a logical snapshot.** Do this before importing real data and again before the pilot.
4. **Enable both backup layers.** Turn on Convex platform backups in the dashboard and add the repository secrets for the daily encrypted full export. Record the owners outside this repository.
5. **Save the operations policy.** Agree the retention window with finance and governance. Audit history is never deleted by retention.
6. **Run the reconciliation check.** Clear exceptions before the first reporting close.
7. **Run one supervised pilot.** One project, one event, one named on-call owner. Use the Operations console during the pilot.
8. **Review the error log and delivery queue.** Resolve or accept each item before expanding access.

## Data migration and onboarding

1. Export the source list to CSV with a header row.
2. Import through **Control Centre → Data controls**. Required fields are validated server-side and every row is versioned.
3. Run the duplicate scan after each import batch and resolve or archive duplicates in their source module.
4. Compare imported counts with the source file before importing the next entity.
5. Assign roles in **Administration → Users & roles**; set access scope deliberately for project and event staff.
6. Run an access review from the Control Centre and remove any account that is not needed for the pilot.
7. Reconcile invoices and payments before the first reporting close.

## Backup and restore runbook

### Logical snapshot

1. Operations console → Backups & retention → Create snapshot.
2. Click Verify. A verified snapshot means the stored file matches the recorded table counts.
3. Download the JSON for off-platform retention if required.
4. Snapshots are not automatically restored. They are an inspection and export layer.

### Full deployment backup

`.github/workflows/backup.yml` runs daily at 02:17 UTC. It exports every table plus file storage with `convex export --include-file-storage`, encrypts the ZIP with AES-256, and keeps the encrypted artifact for 90 days.

Required repository secrets:

- `CONVEX_DEPLOY_KEY`: production deploy key with data read and file-storage read access.
- `BACKUP_PASSPHRASE`: strong passphrase stored in the team password manager.

Run the workflow manually once after setting the secrets and confirm the artifact downloads and decrypts. For retention beyond 90 days, copy the encrypted artifact to the organisation's S3/R2 archive; GitHub artifacts are not a permanent archive.

### Full restore

1. Prefer the Convex dashboard backup/restore for a one-click platform restore.
2. The CLI path is available when the dashboard backup is unavailable:
   - Download the encrypted artifact from the successful backup run.
   - Run `CONVEX_DEPLOY_KEY=... BACKUP_PASSPHRASE=... CONFIRM_RESTORE=replace-all ./scripts/restore-convex-backup.sh backup.zip.gpg`.
   - The script decrypts the ZIP and runs `convex import --replace-all --yes`.
3. Test the restore against a disposable development deployment first. `--replace-all` deletes tables that are absent from the backup and replaces all imported tables.
4. Before restoring production, take a fresh logical snapshot and record the incident start time.
5. Verify authentication, role assignments, record counts, file storage and the Operations readiness checks.
6. Record the restore in the incident log and notify the workspace owner.

### Rollback

- Code rollback is a normal deployment rollback.
- Data restore is destructive and must be approved by the workspace owner.
- Do not attempt a full restore by replaying a logical snapshot into production; use the full ZIP export instead.
- Restore into a separate deployment first whenever time permits.

## Retention matrix

| Data                                    | Default    | Deletable by retention cleanup |
| --------------------------------------- | ---------- | ------------------------------ |
| Sent outbox messages                    | 90 days    | Yes                            |
| Portal access logs                      | 90 days    | Yes                            |
| Resolved runtime errors                 | 30 days    | Yes                            |
| Automation execution history            | 90 days    | Yes                            |
| Rate-limit windows                      | 2 days     | Yes                            |
| Delivery send log                       | 90 days    | Yes                            |
| Audit history                           | Indefinite | No                             |
| Record versions                         | Indefinite | No                             |
| Signed documents and signature evidence | Indefinite | No                             |
| Recycle-bin snapshots                   | Indefinite | No                             |

## Incident workflow

1. A user reports a failed screen or action.
2. The error appears in Operations → Runtime errors with route and component trace.
3. Check the delivery queue for provider failures and the reconciliation tab for financial inconsistencies.
4. Resolve the entry only after the underlying issue is understood.
5. If the issue is data loss or corruption, follow the full restore runbook.

## Known boundaries

- Logical snapshots are an inspection/export layer and do not include binary storage files. The daily full export is the app-level backup; Convex platform backups remain the recommended managed recovery layer.
- There is no bank feed, payment gateway settlement feed or accounting-platform OAuth connection yet. The accounting pack is a CSV handoff, not a live ledger sync.
- Internal signature evidence is a simple electronic signature record, not a qualified external e-signature service. Use the existing flow only where its evidence standard is acceptable.
- The error log is application-level monitoring. Uptime and infrastructure alerting remain platform responsibilities.
- The Convex cron schedule processes the outbox every five minutes. Provider outages can still leave retries pending.
